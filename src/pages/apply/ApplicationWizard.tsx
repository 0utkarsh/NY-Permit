import { useCallback, useEffect, useRef, useState, type JSX, type SyntheticEvent } from 'react'
import { useBlocker, useNavigate, type BlockerFunction } from 'react-router'
import { messageOf } from '../../api/client.ts'
import type { Application, PermitDocumentType, PicnicDetails } from '../../api/types.ts'
import { useSession } from '../../auth/sessionContext.ts'
import { Alert } from '../../components/Alert.tsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { ErrorSummary } from '../../components/ErrorSummary.tsx'
import { PageHeading } from '../../components/PageHeading.tsx'
import {
  DETAIL_STEPS,
  emptyForm,
  formFromDetails,
  toDetails,
  validateStep,
  type DetailStep,
  type FieldError,
  type FormState,
} from '../../domain/form.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { DriverStep } from './DriverStep.tsx'
import { PassengersStep } from './PassengersStep.tsx'
import { PhotosStep } from './PhotosStep.tsx'
import { ReviewStep } from './ReviewStep.tsx'
import { RulesNotice } from './RulesNotice.tsx'
import type { StepProps } from './stepProps.ts'
import { STEP_TITLES, WIZARD_STEPS, type WizardStep } from './steps.ts'
import { TripStep } from './TripStep.tsx'
import { VehicleStep } from './VehicleStep.tsx'

const DETAIL_COMPONENTS: Record<DetailStep, (props: StepProps) => JSX.Element> = {
  trip: TripStep,
  vehicle: VehicleStep,
  driver: DriverStep,
  passengers: PassengersStep,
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
}

export function ApplicationWizard({ draft, initialStep }: WizardProps) {
  const { api } = useSession()
  const navigate = useNavigate()
  const [application, setApplication] = useState(draft)
  const [form, setForm] = useState(() => savedForm(draft?.details.picnic ?? null))
  const [step, setStep] = useState(initialStep)
  const [errors, setErrors] = useState<FieldError[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [removedPhotos, setRemovedPhotos] = useState<PermitDocumentType[]>([])
  const [saving, setSaving] = useState(false)

  const details = application?.details.picnic ?? null
  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm(details))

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

  function goTo(next: WizardStep) {
    setErrors([])
    setServerError(null)
    if (next !== 'photos') setRemovedPhotos([])
    setStep(next)
  }

  const onChange: StepProps['onChange'] = (field, next) => {
    setForm(next)
    setErrors((current) =>
      current.filter((error) => error.field !== field && !error.field.startsWith(`${field}.`)),
    )
  }

  async function reload(applicationId: string): Promise<void> {
    setApplication(await api.getApplication(applicationId))
  }

  async function save() {
    for (const detailStep of DETAIL_STEPS) {
      const problems = validateStep(detailStep, form)
      if (problems.length > 0) {
        setStep(detailStep)
        setErrors(problems)
        return
      }
    }
    const next = toDetails(form)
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
    const problems = validateStep(detailStep, form)
    setErrors(problems)
    if (problems.length > 0) return
    if (detailStep === 'passengers') {
      void save()
      return
    }
    const following = DETAIL_STEPS[DETAIL_STEPS.indexOf(detailStep) + 1] ?? 'passengers'
    if (following === 'passengers') setForm(withLeaderListed)
    goTo(following)
  }

  const position = WIZARD_STEPS.indexOf(step) + 1
  const eyebrow = `${application === null ? 'New application' : 'Draft application'}: step ${String(position)} of ${String(WIZARD_STEPS.length)}`
  const errorFor = (field: string) => errors.find((error) => error.field === field)?.message

  function detailForm(detailStep: DetailStep) {
    const Fields = DETAIL_COMPONENTS[detailStep]
    const previous = DETAIL_STEPS[DETAIL_STEPS.indexOf(detailStep) - 1]
    const saveLabel =
      application === null
        ? 'Save draft and continue to photos'
        : dirty
          ? 'Save changes and continue'
          : 'Continue to photos'
    return (
      <form
        noValidate
        onSubmit={(event: SyntheticEvent) => {
          event.preventDefault()
          next(detailStep)
        }}
      >
        <ErrorSummary errors={errors} />
        <Fields form={form} errorFor={errorFor} onChange={onChange} />
        <p className="hint mt-4">
          {application === null
            ? 'Nothing is saved until you finish the passengers step. Reloading or closing this page loses what you typed.'
            : 'Changes are saved when you finish the passengers step.'}
        </p>
        {serverError !== null && <Alert tone="error">{serverError}</Alert>}
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {detailStep === 'passengers' ? saveLabel : 'Next'}
          </button>
          {previous !== undefined && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                goTo(previous)
              }}
            >
              Back
            </button>
          )}
        </div>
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
          onBack={() => {
            goTo('passengers')
          }}
          onContinue={() => {
            goTo('review')
          }}
        />
      </>
    ) : (
      <ReviewStep application={application} details={details} onEdit={goTo} onBack={goTo} />
    )
  }

  return (
    <>
      <PageHeading key={step} title={STEP_TITLES[step]} eyebrow={eyebrow} />
      {application === null && step === 'trip' && <RulesNotice />}
      {body()}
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
    </>
  )
}
