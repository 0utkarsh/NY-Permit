import { useCallback, useEffect, useRef, useState, type JSX, type SyntheticEvent } from 'react'
import { useBlocker, useNavigate, type BlockerFunction } from 'react-router'
import { messageOf } from '../../api/client.ts'
import type { Application, PermitDocumentType, PicnicDetails } from '../../api/types.ts'
import { useSession } from '../../auth/sessionContext.ts'
import { ActionBar } from '../../components/ActionBar.tsx'
import { Alert } from '../../components/Alert.tsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { ErrorSummary } from '../../components/ErrorSummary.tsx'
import { FieldLeave } from '../../components/fields.tsx'
import { LimitsNotice } from '../../components/LimitsNotice.tsx'
import { PageHeading } from '../../components/PageHeading.tsx'
import { SavedProblems } from '../../components/SavedProblems.tsx'
import { useLimits } from '../../components/useLimits.ts'
import { ruleWarnings } from '../../domain/checks.ts'
import { travelWindow } from '../../domain/district.ts'
import {
  DETAIL_STEPS,
  emptyForm,
  formFromDetails,
  stepProblems,
  toDetails,
  validateStep,
  withoutRowsFrom,
  type DetailStep,
  type FormState,
} from '../../domain/form.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { licenceRules } from '../../domain/licence.ts'
import { failuresFor } from '../../domain/serverRules.ts'
import { DraftBadge, SAVE_STEP, type DraftState } from './DraftBadge.tsx'
import { DriverStep } from './DriverStep.tsx'
import { Icon } from './Icon.tsx'
import { PassengersStep } from './PassengersStep.tsx'
import { PhotosStep } from './PhotosStep.tsx'
import { ReviewStep } from './ReviewStep.tsx'
import { RulesNotice } from './RulesNotice.tsx'
import type { StepProps } from './stepProps.ts'
import { STEP_HEADINGS, STEP_LEDES } from './stepHeadings.ts'
import { Stepper } from './Stepper.tsx'
import type { WizardStep } from './steps.ts'
import { TripAside } from './TripAside.tsx'
import { TripStep } from './TripStep.tsx'
import { VehicleStep } from './VehicleStep.tsx'

const DETAIL_COMPONENTS: Record<DetailStep, (props: StepProps) => JSX.Element> = {
  trip: TripStep,
  vehicle: VehicleStep,
  driver: DriverStep,
  passengers: PassengersStep,
}

/** Fields held back on the last try to move on, and how many tries there have been. */
interface Attempt {
  fields: string[]
  count: number
}

const savedForm = (details: PicnicDetails | null) =>
  details === null ? emptyForm() : formFromDetails(details)

/** A new application starts with the leader as the first passenger, which can be changed. */
function withLeaderListed(form: FormState): FormState {
  const untouched = form.passengerNames.length === 1 && form.passengerNames[0] === ''
  return untouched ? { ...form, passengerNames: [form.leaderName.trim()] } : form
}

interface WizardProps {
  draft: Application | null
  initialStep: WizardStep
  /** True when a submitted application has just been taken back to change. */
  reopened?: boolean
}

export function ApplicationWizard({ draft, initialStep, reopened = false }: WizardProps) {
  const { api } = useSession()
  const navigate = useNavigate()
  const [application, setApplication] = useState(draft)
  const [form, setForm] = useState(() => savedForm(draft?.details.picnic ?? null))
  const [step, setStep] = useState(initialStep)
  const [attempt, setAttempt] = useState<Attempt>({ fields: [], count: 0 })
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set())
  const [uploading, setUploading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [removedPhotos, setRemovedPhotos] = useState<PermitDocumentType[]>([])
  const [saving, setSaving] = useState(false)
  const [showReopened, setShowReopened] = useState(reopened)

  const details = application?.details.picnic ?? null
  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm(details))
  const limits = useLimits(form.travelDate, step)
  const dates = travelWindow(limits.limits)
  const licence = licenceRules(limits.limits)
  const warningsFor = (detailStep: DetailStep) => ruleWarnings(detailStep, form, limits.limits)
  const problemsFor = (detailStep: DetailStep) =>
    stepProblems(detailStep, form, warningsFor(detailStep), dates, licence)

  // What is typed exists only in memory, so leaving has to be deliberate.
  const unsaved = useRef(dirty)
  useEffect(() => {
    unsaved.current = dirty
  }, [dirty])
  const blocker = useBlocker(
    useCallback<BlockerFunction>(
      ({ currentLocation, nextLocation }) =>
        unsaved.current && currentLocation.pathname !== nextLocation.pathname,
      [],
    ),
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty])

  const leave = useCallback((field: string, value: string) => {
    if (value.trim() === '') return
    setLeft((current) => (current.has(field) ? current : new Set(current).add(field)))
  }, [])

  const forgetRowsFrom = useCallback((from: number) => {
    setLeft((current) => new Set(withoutRowsFrom(current, from)))
    setAttempt((current) => ({ ...current, fields: withoutRowsFrom(current.fields, from) }))
  }, [])

  function holdBack(fields: string[]) {
    setAttempt((previous) => ({ fields, count: previous.count + 1 }))
  }

  function goTo(next: WizardStep) {
    setAttempt({ fields: [], count: 0 })
    setServerError(null)
    setShowReopened(false)
    if (next !== 'photos') setRemovedPhotos([])
    setStep(next)
  }

  async function reload(applicationId: string): Promise<void> {
    setApplication(await api.getApplication(applicationId))
  }

  async function save() {
    for (const detailStep of DETAIL_STEPS) {
      const problems = problemsFor(detailStep)
      if (problems.length > 0) {
        setStep(detailStep)
        holdBack(problems.map((problem) => problem.field))
        return
      }
    }
    const next = toDetails(form, dates, licence)
    if (next === null) return
    setServerError(null)
    setSaving(true)
    try {
      if (application === null) {
        const created = await api.createApplication(next)
        unsaved.current = false
        await navigate(`/applications/${created.applicationId}/edit`, {
          replace: true,
          state: { step: 'photos' },
        })
        return
      }
      if (dirty) {
        await api.updateApplication(application.applicationId, next)
        const fresh = await api.getApplication(application.applicationId)
        const stored = fresh.details.picnic
        // The server removes photos that belonged to a replaced vehicle or driver.
        const kept = new Set(fresh.documents.map((document) => document.documentType))
        setRemovedPhotos(
          application.documents
            .map((document) => document.documentType)
            .filter((documentType) => !kept.has(documentType)),
        )
        setApplication(fresh)
        setForm(savedForm(stored))
      }
      goTo('photos')
    } catch (error) {
      setServerError(messageOf(error))
    } finally {
      setSaving(false)
    }
  }

  function next(detailStep: DetailStep) {
    const problems = problemsFor(detailStep)
    if (problems.length > 0) {
      holdBack(problems.map((problem) => problem.field))
      return
    }
    if (detailStep === 'passengers') {
      void save()
      return
    }
    const following = DETAIL_STEPS[DETAIL_STEPS.indexOf(detailStep) + 1] ?? 'passengers'
    if (following === 'passengers') setForm(withLeaderListed)
    goTo(following)
  }

  const eyebrow = application === null ? 'New application' : 'Draft application'
  const draftState: DraftState = saving ? 'saving' : application === null ? 'new' : dirty ? 'unsaved' : 'saved'
  const photos =
    application === null
      ? null
      : {
          uploaded: application.requiredDocuments.filter((type) =>
            application.documents.some((document) => document.documentType === type),
          ).length,
          required: application.requiredDocuments.length,
        }

  function detailForm(detailStep: DetailStep) {
    const Fields = DETAIL_COMPONENTS[detailStep]
    const previous = DETAIL_STEPS[DETAIL_STEPS.indexOf(detailStep) - 1]
    // A field's own problem shows once it is left with something in it, or after a try to move
    // on, and then follows each change. A warning shows as soon as the answer is otherwise well formed.
    const own = validateStep(detailStep, form, dates, licence)
    const warnings = warningsFor(detailStep).filter((warning) => !own.some((item) => item.field === warning.field))
    const problems = problemsFor(detailStep)
    const held = problems.filter((problem) => attempt.fields.includes(problem.field))
    const errorFor = (field: string) => {
      const problem = own.find((item) => item.field === field)
      if (problem === undefined) return warnings.find((item) => item.field === field)?.message
      return left.has(field) || attempt.fields.includes(field) ? problem.message : undefined
    }
    const checking = detailStep === 'trip' && limits.loading
    const saveLabel =
      application === null
        ? 'Save draft and continue'
        : dirty
          ? 'Save changes and continue'
          : 'Continue to photos'
    const note =
      warnings.length > 0
        ? `Fix the ${warnings.length === 1 ? 'problem' : `${String(warnings.length)} problems`} marked above to continue.`
        : null
    const saveCopy =
      detailStep === 'passengers'
        ? application === null
          ? 'When you continue, we save your application as a draft. Then you upload the document photos.'
          : 'When you continue, we save your changes.'
        : application === null
          ? `We save your answers as a draft when you finish ${SAVE_STEP}. Until then, reloading or closing this page loses what you typed.`
          : `Your changes are saved when you finish ${SAVE_STEP}.`
    const busy = saving || checking

    return (
      <form
        noValidate
        onSubmit={(event: SyntheticEvent) => {
          event.preventDefault()
          next(detailStep)
        }}
      >
        <LimitsNotice failure={limits.failure} onRetry={limits.retry} />
        {application !== null && (
          <SavedProblems
            title="We found problems in your saved draft"
            {...(dirty ? { note: 'We check again when you save your changes.' } : {})}
            failures={failuresFor(detailStep, application.ruleFailures)}
          />
        )}
        <ErrorSummary errors={held} attempt={attempt.count} />
        <div className="space-y-4 sm:space-y-6">
          <FieldLeave value={leave}>
            <Fields form={form} errorFor={errorFor} onChange={setForm} onRowsMoved={forgetRowsFrom} limits={limits} />
          </FieldLeave>
        </div>
        <p className={`mt-6 flex items-start gap-2 text-sm text-slate-600 ${detailStep === 'passengers' ? '' : 'lg:hidden'}`}>
          <Icon name="info" size="size-4" className="mt-0.5 text-slate-500" />
          {saveCopy}
        </p>
        {serverError !== null && (
          <Alert tone="error">
            <p className="font-semibold">Your answers could not be saved</p>
            <p>{serverError}</p>
            <p className="mt-1 text-sm">Your answers are still on this page. Try again.</p>
          </Alert>
        )}
        <ActionBar note={note}>
          {previous !== undefined && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                goTo(previous)
              }}
            >
              <Icon name="chevronLeft" />
              Back
            </button>
          )}
          <button type="submit" className="btn btn-primary action-main" disabled={busy}>
            {busy && <span aria-hidden="true" className="spinner spinner-inverse size-4" />}
            {saving
              ? 'Saving...'
              : checking
                ? 'Checking the date...'
                : detailStep === 'passengers'
                  ? saveLabel
                  : 'Continue'}
            {!busy && detailStep !== 'passengers' && <Icon name="chevronRight" />}
          </button>
        </ActionBar>
      </form>
    )
  }

  function body() {
    if (step !== 'photos' && step !== 'review') return detailForm(step)
    // Photos and review work on the saved draft.
    if (application === null || details === null) return detailForm('trip')
    return step === 'photos' ? (
      <>
        {removedPhotos.length > 0 && (
          <Alert tone="info">
            You changed the vehicle or the driver, so these photos were removed. Upload them again:{' '}
            {removedPhotos.map((documentType) => DOCUMENT_LABELS[documentType]).join(', ')}.
          </Alert>
        )}
        <PhotosStep
          application={application}
          travelDate={details.travelDate}
          onUploaded={() => reload(application.applicationId)}
          onEdit={goTo}
          busy={uploading}
          onBusyChange={setUploading}
          onBack={() => {
            goTo('passengers')
          }}
          onContinue={() => {
            goTo('review')
          }}
        />
      </>
    ) : (
      <ReviewStep
        application={application}
        details={details}
        limits={limits.limits}
        onEdit={goTo}
        onBack={() => {
          goTo('photos')
        }}
      />
    )
  }

  return (
    <div className="w-full max-w-3xl lg:max-w-none">
      <Stepper current={step} disabled={saving || uploading} onJump={goTo} photos={photos} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="min-w-0">
          <PageHeading
            key={step}
            title={STEP_HEADINGS[step]}
            eyebrow={eyebrow}
            description={STEP_LEDES[step]}
            action={draftState === 'new' ? undefined : <DraftBadge state={draftState} className="lg:hidden" />}
          />
          {showReopened && (
            <Alert tone="info">
              Your application is a draft again. Change what you need, then submit it again: you and the vehicle owner
              will get new OTPs.
            </Alert>
          )}
          {application === null && step === 'trip' && <RulesNotice form={form} limits={limits} />}
          {body()}
        </div>
        <TripAside
          form={form}
          limits={limits}
          step={step}
          draft={draftState}
          referenceNo={application?.referenceNo ?? null}
          photos={photos}
        />
      </div>
      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title="Leave without saving?"
          confirmLabel="Leave and discard"
          cancelLabel="Stay on this page"
          onConfirm={() => {
            blocker.proceed()
          }}
          onCancel={() => {
            blocker.reset()
          }}
        >
          <p>What you typed has not been saved and will be lost.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
