import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { messageOf } from '../api/client.ts'
import type { Application, RuleFailure } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { ActionBar } from '../components/ActionBar.tsx'
import { Alert } from '../components/Alert.tsx'
import { Card } from '../components/Card.tsx'
import { ErrorSummary } from '../components/ErrorSummary.tsx'
import { TextField } from '../components/fields.tsx'
import { NumberedSteps } from '../components/NumberedSteps.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { SubmitDeclaration } from '../components/SubmitDeclaration.tsx'
import { SubmitProgress } from '../components/SubmitProgress.tsx'
import { SubmitSummary } from '../components/SubmitSummary.tsx'
import { useApplication } from '../components/useApplication.ts'
import { attemptsMessage, canSubmit } from '../domain/changes.ts'
import type { FieldError } from '../domain/form.ts'
import { displayName } from '../domain/names.ts'
import { otpProblems, type OtpField } from '../domain/otps.ts'
import { clauseOf, failureKey, readableMessage, stepsFor } from '../domain/serverRules.ts'
import { FIELD_LIMITS, normaliseText } from '../domain/validation.ts'
import { Icon } from './apply/Icon.tsx'
import { STEP_TITLES } from './apply/steps.ts'

// Pilot draft wording: the API defines three consents but supplies no text for them.
const DECLARATIONS = {
  acceptUndertaking: {
    title: 'Undertaking',
    text: 'I declare that the details and photos in this application are true and complete, and I undertake that the group will follow the conditions of the permit.',
  },
  ownerCertified: {
    title: "Vehicle owner's self-certification",
    text: 'The vehicle owner certifies that the vehicle details and documents given here are correct and that the vehicle is fit for this journey.',
  },
  dataConsent: {
    title: 'Data consent',
    text: 'I consent to the personal details and photos in this application being used to process this permit, including review by officials and checks on the road.',
  },
} as const

type Declaration = keyof typeof DECLARATIONS

const DECLARATION_PROBLEMS: Record<Declaration, string> = {
  acceptUndertaking: 'Tick the undertaking.',
  ownerCertified: "Tick the vehicle owner's self-certification.",
  dataConsent: 'Tick the data consent.',
}
const DECLARATION_NAMES = Object.keys(DECLARATIONS) as Declaration[]

function RuleFailures({ applicationId, failures }: { applicationId: string; failures: RuleFailure[] }) {
  return (
    <Alert tone="error">
      <h2 className="font-semibold">This application cannot be submitted yet</h2>
      <p>No OTP was sent. Fix each problem, then come back and check again.</p>
      <ul className="mt-3 space-y-2">
        {failures.map((failure) => (
          <li key={failureKey(failure)} className="rounded-lg bg-white px-4 py-3 ring-1 ring-red-200">
            <p className="font-medium">
              {readableMessage(failure)}
              {clauseOf(failure) !== null && <span className="text-sm font-normal"> (SOP {clauseOf(failure)})</span>}
            </p>
            {stepsFor(failure).length > 0 && (
              <span className="flex flex-wrap gap-x-4">
                {stepsFor(failure).map((step) => (
                  <Link key={step} className="link" to={`/applications/${applicationId}/edit`} state={{ step }}>
                    Change {STEP_TITLES[step].toLowerCase()}
                  </Link>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Alert>
  )
}

interface OtpGroupProps {
  person: string
  subtitle: string
  children: ReactNode
}

/**
 * One person's OTP, under who they are, so that each code goes in the right box. The box
 * sits at the bottom, so the two boxes line up side by side.
 */
function OtpGroup({ person, subtitle, children }: OtpGroupProps) {
  return (
    <div className="otp-group flex flex-col rounded-xl border border-slate-200 p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden="true" className="icon-tile icon-tile-brand">
          <Icon name="phone" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-900">{person}</h3>
          <p className="text-sm break-words text-slate-600">{subtitle}</p>
        </div>
      </div>
      <div className="mt-auto">{children}</div>
    </div>
  )
}

function SubmitForm({ application }: { application: Application }) {
  const { api } = useSession()
  const navigate = useNavigate()
  const [failures, setFailures] = useState<RuleFailure[]>([])
  const [otpSent, setOtpSent] = useState(false)
  const [sendCount, setSendCount] = useState(0)
  const [accepted, setAccepted] = useState<Record<Declaration, boolean>>({
    acceptUndertaking: false,
    ownerCertified: false,
    dataConsent: false,
  })
  const [applicantOtp, setApplicantOtp] = useState('')
  const [ownerOtp, setOwnerOtp] = useState('')
  const [attempt, setAttempt] = useState<{ fields: string[]; count: number }>({ fields: [], count: 0 })
  const [left, setLeft] = useState<string[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const sentNotice = useRef<HTMLDivElement>(null)

  // The button that sent the OTPs is gone, so focus goes to the message that they were sent.
  useEffect(() => {
    if (sendCount > 0) sentNotice.current?.focus()
  }, [sendCount])

  const { applicationId } = application
  const resubmitting = application.status === 'REJECTED'
  const attempts = resubmitting ? attemptsMessage(application.resubmissionsLeft) : null
  const toUpload = application.requiredDocuments.filter(
    (type) => !application.documents.some((document) => document.documentType === type),
  ).length
  const owner = application.details.picnic?.vehicle
  const ownerEnding = owner?.ownerMobileNumber.slice(-4)
  const ownerMobile = `the vehicle owner's mobile${ownerEnding === undefined ? '' : ` ending ${ownerEnding}`}`
  const problems: FieldError[] = [
    ...DECLARATION_NAMES.filter((name) => !accepted[name]).map((name) => ({
      field: name,
      message: DECLARATION_PROBLEMS[name],
    })),
    ...otpProblems({ applicantOtp, ownerOtp }),
  ]
  const held = problems.filter((problem) => attempt.fields.includes(problem.field))
  const errorFor = (field: string) =>
    problems.find((problem) => problem.field === field && (attempt.fields.includes(field) || left.includes(field)))
      ?.message
  const leave = (field: OtpField, value: string) => {
    if (value.trim() !== '' && !left.includes(field)) setLeft([...left, field])
  }

  async function requestOtps() {
    setBusy(true)
    setServerError(null)
    setAttempt((current) => ({ fields: [], count: current.count }))
    setLeft([])
    setFailures([])
    try {
      const result = await api.requestUndertakingOtps(applicationId)
      setFailures(result.ruleFailures)
      setOtpSent(result.otpSent)
      if (result.otpSent) {
        setApplicantOtp('')
        setOwnerOtp('')
        setSendCount((count) => count + 1)
      }
    } catch (error) {
      setServerError(messageOf(error))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setServerError(null)
    if (problems.length > 0) {
      setAttempt((current) => ({ fields: problems.map((problem) => problem.field), count: current.count + 1 }))
      return
    }

    setBusy(true)
    try {
      await api.submitApplication(applicationId, {
        ...accepted,
        applicantOtp: normaliseText(applicantOtp),
        ownerOtp: normaliseText(ownerOtp),
      })
      await navigate(`/applications/${applicationId}`, { replace: true, state: { submitted: true } })
    } catch (error) {
      setServerError(messageOf(error))
      setBusy(false)
    }
  }

  const backToDraft = (
    <Link className="btn btn-secondary" to={`/applications/${applicationId}/edit`} state={{ step: 'review' }}>
      <Icon name="chevronLeft" />
      Back<span className="sr-only"> to the application</span>
    </Link>
  )

  if (!otpSent) {
    return (
      <>
        <SubmitProgress stage={1} />
        {failures.length > 0 && <RuleFailures applicationId={applicationId} failures={failures} />}
        <div className="space-y-4">
          <SubmitSummary application={application} />
          {toUpload > 0 && (
            <div className="callout callout-warn flex items-start gap-3">
              <Icon name="alert" className="mt-0.5 text-amber-700" />
              <div className="min-w-0">
                <p>
                  <strong>
                    {`${String(toUpload)} document ${toUpload === 1 ? 'photo is' : 'photos are'} still to upload.`}
                  </strong>{' '}
                  The application cannot be submitted until every photo is uploaded.
                </p>
                <Link className="link" to={`/applications/${applicationId}/edit`} state={{ step: 'photos' }}>
                  Upload the photos
                </Link>
              </div>
            </div>
          )}
          <Card title="How submitting works">
            <NumberedSteps
              steps={[
                {
                  title: 'Your application is checked',
                  body: 'Against the permit rules first. If anything needs fixing, you see what, and no OTP is sent.',
                },
                {
                  title: 'Two OTPs are sent',
                  body: `If it passes, one goes by SMS to your mobile and another to ${ownerMobile}.`,
                },
                {
                  title: 'You declare and submit',
                  body: 'Read and tick three declarations, enter both OTPs and submit.',
                },
              ]}
            />
            <p className="callout mt-5 mb-0">
              <strong>Have the vehicle owner ready.</strong> They will need to tell you their OTP, and
              both OTPs expire after 5 minutes.
            </p>
          </Card>
        </div>
        {serverError !== null && <Alert tone="error">{serverError}</Alert>}
        <ActionBar>
          {backToDraft}
          <button type="button" className="btn btn-primary action-main" disabled={busy} onClick={() => void requestOtps()}>
            {busy && <span aria-hidden="true" className="spinner spinner-inverse size-4" />}
            {busy ? 'Checking...' : failures.length > 0 ? 'Check again' : 'Send OTPs'}
          </button>
        </ActionBar>
      </>
    )
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <SubmitProgress stage={2} />
      <div ref={sentNotice} tabIndex={-1} className="rounded-lg">
        <Alert key={sendCount} tone="success">
          {sendCount > 1 ? 'New OTPs were sent. Earlier ones no longer work.' : 'Two OTPs were sent.'}{' '}
          They expire after 5 minutes. If you edit the application or replace a photo, request new ones.
        </Alert>
      </div>
      <ErrorSummary errors={held} attempt={attempt.count} />
      <div className="space-y-4">
        <SubmitSummary application={application} />
        <Card title="Declarations">
          <p className="mb-4 text-slate-600">Read each statement, then tick it to confirm that it is true.</p>
          {DECLARATION_NAMES.map((name) => (
            <SubmitDeclaration
              key={name}
              name={name}
              title={DECLARATIONS[name].title}
              text={DECLARATIONS[name].text}
              checked={accepted[name]}
              error={errorFor(name)}
              onChange={(checked) => {
                setAccepted((current) => ({ ...current, [name]: checked }))
              }}
            />
          ))}
        </Card>
        <p className="callout callout-warn flex items-start gap-3">
          <Icon name="alert" className="mt-0.5 text-amber-700" />
          <span>
            Officials review your application and the decision appears on its status page.{' '}
            <strong>
              {resubmitting
                ? 'Once you submit it again, it can no longer be changed, only withdrawn.'
                : 'Once an official starts reviewing it, it can no longer be changed.'}
            </strong>
            {attempts !== null && ` ${attempts}`}
          </span>
        </p>
        <Card title="One-time passwords">
          <div className="grid gap-4 sm:grid-cols-2">
            <OtpGroup person="You" subtitle="Applicant">
              <TextField
                name="applicantOtp"
                label="Your OTP"
                hint="The 4-digit code sent to the mobile you signed in with."
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={FIELD_LIMITS.otp}
                value={applicantOtp}
                error={errorFor('applicantOtp')}
                onChange={setApplicantOtp}
                onBlur={(event) => {
                  leave('applicantOtp', event.target.value)
                }}
              />
            </OtpGroup>
            <OtpGroup person="Vehicle owner" subtitle={
                owner === undefined ? 'Owner of the vehicle' : displayName(owner.ownerFirstName, owner.ownerLastName)
              }>
              {/* Not one-time-code: the phone would offer the applicant's own code here. */}
              <TextField
                name="ownerOtp"
                label="Vehicle owner's OTP"
                hint={
                  ownerEnding === undefined
                    ? "The 4-digit code sent to the owner's mobile."
                    : `The 4-digit code sent to their mobile ending ${ownerEnding}.`
                }
                inputMode="numeric"
                autoComplete="off"
                maxLength={FIELD_LIMITS.otp}
                value={ownerOtp}
                error={errorFor('ownerOtp')}
                onChange={setOwnerOtp}
                onBlur={(event) => {
                  leave('ownerOtp', event.target.value)
                }}
              />
            </OtpGroup>
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-slate-600">
            Not received, or more than 5 minutes old?
            <button type="button" className="link" disabled={busy} onClick={() => void requestOtps()}>
              Send new OTPs
            </button>
          </p>
        </Card>
      </div>
      {serverError !== null && <Alert tone="error">{serverError}</Alert>}
      <ActionBar>
        {backToDraft}
        <button type="submit" className="btn btn-primary action-main" disabled={busy}>
          {resubmitting ? 'Submit again' : 'Submit application'}
        </button>
      </ActionBar>
    </form>
  )
}

export function SubmitPage() {
  const { resource, reload } = useApplication()
  return (
    <>
      <PageHeading
        eyebrow="Final step"
        title="Submit application"
        description="Confirm the declarations and enter the two OTPs to send your application for review."
      />
      <ResourceView resource={resource} onRetry={reload}>
        {(application) =>
          canSubmit(application) ? (
            <SubmitForm application={application} />
          ) : (
            <Navigate to={`/applications/${application.applicationId}`} replace />
          )
        }
      </ResourceView>
    </>
  )
}
