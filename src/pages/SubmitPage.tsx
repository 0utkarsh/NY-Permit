import { useState, type SyntheticEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { messageOf } from '../api/client.ts'
import type { Application, RuleFailure } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { ActionBar } from '../components/ActionBar.tsx'
import { Alert } from '../components/Alert.tsx'
import { Card } from '../components/Card.tsx'
import { ErrorSummary } from '../components/ErrorSummary.tsx'
import { CheckboxField, TextField } from '../components/fields.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { useApplication } from '../components/useApplication.ts'
import type { FieldError } from '../domain/form.ts'
import { readableMessage } from '../domain/serverRules.ts'

// Pilot draft wording: the API defines three consents but supplies no text for them.
const DECLARATIONS = {
  acceptUndertaking:
    'Undertaking: I declare that the details and photos in this application are true and complete, and I undertake that the group will follow the conditions of the permit.',
  ownerCertified:
    "Vehicle owner's self-certification: the vehicle owner certifies that the vehicle details and documents given here are correct and that the vehicle is fit for this journey.",
  dataConsent:
    'Data consent: I consent to the personal details and photos in this application being used to process this permit, including review by officials and checks on the road.',
} as const

type Declaration = keyof typeof DECLARATIONS

const DECLARATION_PROBLEMS: Record<Declaration, string> = {
  acceptUndertaking: 'Tick the undertaking.',
  ownerCertified: "Tick the vehicle owner's self-certification.",
  dataConsent: 'Tick the data consent.',
}
const DECLARATION_NAMES = Object.keys(DECLARATIONS) as Declaration[]

function RuleFailures({ failures }: { failures: RuleFailure[] }) {
  return (
    <Alert tone="error">
      <h2 className="font-semibold">This application cannot be submitted yet</h2>
      <p>No OTP was sent. Fix each of these, then check again:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {failures.map((failure) => (
          <li key={`${failure.code} ${failure.message}`}>
            {readableMessage(failure)}
            {failure.clause !== 'FORM' && <span className="text-sm"> (SOP {failure.clause})</span>}
          </li>
        ))}
      </ul>
    </Alert>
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
  const [errors, setErrors] = useState<FieldError[]>([])
  const [attempt, setAttempt] = useState(0)
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const { applicationId } = application
  const ownerEnding = application.details.picnic?.vehicle.ownerMobileNumber.slice(-4)
  const errorFor = (field: string) => errors.find((error) => error.field === field)?.message
  const clearError = (field: string) => {
    setErrors((current) => current.filter((error) => error.field !== field))
  }

  async function requestOtps() {
    setBusy(true)
    setServerError(null)
    setErrors([])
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
    const problems: FieldError[] = [
      ...DECLARATION_NAMES.filter((name) => !accepted[name]).map((name) => ({
        field: name,
        message: DECLARATION_PROBLEMS[name],
      })),
      ...(applicantOtp.trim() === '' ? [{ field: 'applicantOtp', message: 'Enter your OTP.' }] : []),
      ...(ownerOtp.trim() === '' ? [{ field: 'ownerOtp', message: "Enter the vehicle owner's OTP." }] : []),
    ]
    setErrors(problems)
    setServerError(null)
    if (problems.length > 0) {
      setAttempt((count) => count + 1)
      return
    }

    setBusy(true)
    try {
      await api.submitApplication(applicationId, {
        ...accepted,
        applicantOtp: applicantOtp.trim(),
        ownerOtp: ownerOtp.trim(),
      })
      await navigate(`/applications/${applicationId}`, { replace: true, state: { submitted: true } })
    } catch (error) {
      setServerError(messageOf(error))
      setBusy(false)
    }
  }

  const backToDraft = (
    <Link className="btn btn-secondary" to={`/applications/${applicationId}/edit`}>
      Back<span className="sr-only"> to the application</span>
    </Link>
  )

  if (!otpSent) {
    return (
      <>
        <Card title="How submitting works">
          <p>
            The application is checked first. If it passes, one OTP goes to your mobile and another
            to the vehicle owner's mobile
            {ownerEnding === undefined ? '' : ` ending ${ownerEnding}`}. Have the owner ready to
            share theirs.
          </p>
        </Card>
        {failures.length > 0 && <RuleFailures failures={failures} />}
        {serverError !== null && <Alert tone="error">{serverError}</Alert>}
        <ActionBar>
          {backToDraft}
          <button type="button" className="btn btn-primary action-main" disabled={busy} onClick={() => void requestOtps()}>
            {failures.length > 0 ? 'Check again and send OTPs' : 'Check application and send OTPs'}
          </button>
        </ActionBar>
      </>
    )
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <Alert key={sendCount} tone="success">
        {sendCount > 1 ? 'New OTPs were sent. Earlier ones no longer work.' : 'Two OTPs were sent.'}{' '}
        They expire after 5 minutes. If you edit the application or replace a photo, request new ones.
      </Alert>
      <ErrorSummary errors={errors} attempt={attempt} />
      <div className="space-y-4">
        <Card title="Declarations">
          {DECLARATION_NAMES.map((name) => (
            <CheckboxField
              key={name}
              name={name}
              label={DECLARATIONS[name]}
              checked={accepted[name]}
              error={errorFor(name)}
              onChange={(checked) => {
                setAccepted((current) => ({ ...current, [name]: checked }))
                clearError(name)
              }}
            />
          ))}
        </Card>
        <Card title="One-time passwords">
          <TextField
            name="applicantOtp"
            label="Your OTP"
            hint="Sent to the mobile number you signed in with."
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={applicantOtp}
            error={errorFor('applicantOtp')}
            onChange={(value) => {
              setApplicantOtp(value)
              clearError('applicantOtp')
            }}
          />
          <TextField
            name="ownerOtp"
            label="Vehicle owner's OTP"
            hint={`Sent to the vehicle owner's mobile${ownerEnding === undefined ? '' : ` ending ${ownerEnding}`}.`}
            inputMode="numeric"
            maxLength={8}
            value={ownerOtp}
            error={errorFor('ownerOtp')}
            onChange={(value) => {
              setOwnerOtp(value)
              clearError('ownerOtp')
            }}
          />
          <button type="button" className="link" disabled={busy} onClick={() => void requestOtps()}>
            Send new OTPs
          </button>
        </Card>
      </div>
      {serverError !== null && <Alert tone="error">{serverError}</Alert>}
      <ActionBar>
        {backToDraft}
        <button type="submit" className="btn btn-primary action-main" disabled={busy}>
          Submit application
        </button>
      </ActionBar>
    </form>
  )
}

export function SubmitPage() {
  const { resource, reload } = useApplication()
  return (
    <>
      <PageHeading title="Submit application" />
      <ResourceView resource={resource} onRetry={reload}>
        {(application) =>
          application.status === 'DRAFT' ? (
            <SubmitForm application={application} />
          ) : (
            <Navigate to={`/applications/${application.applicationId}`} replace />
          )
        }
      </ResourceView>
    </>
  )
}
