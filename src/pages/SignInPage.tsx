import { useEffect, useState, type SyntheticEvent } from 'react'
import { Navigate } from 'react-router'
import { messageOf } from '../api/client.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { focusField } from '../components/fieldId.ts'
import { TextField } from '../components/fields.tsx'
import { NumberedSteps } from '../components/NumberedSteps.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { config } from '../config.ts'
import { FIELD_LIMITS, MESSAGES, mobileProblem, normaliseMobile, normaliseText, otpProblem } from '../domain/validation.ts'

const otpCheck = (value: string) => (normaliseText(value) === '' ? MESSAGES.otp : otpProblem(value))

export function SignInPage() {
  const { api, signedIn, signIn, notice } = useSession()
  const [step, setStep] = useState<'mobile' | 'otp'>('mobile')
  const [mobileNumber, setMobileNumber] = useState('')
  const [otp, setOtp] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [shown, setShown] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(0)

  // Each OTP sent clears the box and puts the cursor in it, ready for the code.
  useEffect(() => {
    if (sent > 0) focusField('otp')
  }, [sent])

  if (signedIn) return <Navigate to="/" replace />

  const identity = {
    merchantShortId: config.merchantShortId,
    city: config.city,
    mobileNumber: normaliseMobile(mobileNumber),
  }
  const problemFor = step === 'mobile' ? mobileProblem : otpCheck

  function show(problem: string | null) {
    setFieldError(problem ?? undefined)
    if (problem !== null) setShown(true)
  }

  function startField() {
    setFieldError(undefined)
    setShown(false)
  }

  function edit(value: string, set: (value: string) => void) {
    set(value)
    if (shown) setFieldError(problemFor(value) ?? undefined)
  }

  function leave(value: string) {
    if (value.trim() !== '') show(problemFor(value))
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setServerError(null)
    setMessage(null)
    try {
      await action()
    } catch (error) {
      setServerError(messageOf(error))
    } finally {
      setBusy(false)
    }
  }

  const sendOtp = (sentMessage: string | null) =>
    run(async () => {
      await api.requestSignInOtp(identity)
      setOtp('')
      startField()
      setStep('otp')
      setMessage(sentMessage)
      setSent((count) => count + 1)
    })

  function reject(field: string, problem: string) {
    show(problem)
    focusField(field)
  }

  function onSubmit(event: SyntheticEvent) {
    event.preventDefault()
    setFieldError(undefined)
    const field = step === 'mobile' ? 'mobileNumber' : 'otp'
    const problem = problemFor(step === 'mobile' ? mobileNumber : otp)
    if (problem !== null) {
      reject(field, problem)
      return
    }
    if (step === 'mobile') {
      void sendOtp(null)
      return
    }
    void run(async () => {
      const { token } = await api.verifySignInOtp(identity, normaliseText(otp))
      signIn(token)
    })
  }

  const steps = [
    { title: 'Fill in the trip', body: 'Date, spot, vehicle, driver and passengers, with photos of the vehicle documents.' },
    { title: 'Review', body: 'District officials check the documents and approve, or tell you what to fix.' },
    { title: 'Print the pass', body: 'Paste the pass with its QR code inside the windscreen. Checkpoints scan it.' },
  ]
  const needs = [
    'Vehicle registration number and photos of the vehicle documents, such as RC, insurance and PUC',
    "Driver's name, mobile number and driving licence",
    "Your masked Aadhaar (the person applying) and the driver's masked Aadhaar, where only the last 4 digits show",
    'Names of everyone travelling',
    'Apply well before your trip. The notice needed is shown after you sign in.',
  ]

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeading
        eyebrow={`Picnic season · ${config.city}`}
        title="Apply for a picnic trip permit"
        description="Every group picnic trip by road needs a permit. Apply online, track the decision and print your pass."
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start">
        <div className="order-last space-y-6 lg:order-first">
          <section aria-labelledby="how-it-works" className="card">
            <h2 id="how-it-works" className="card-title mb-4">
              How it works
            </h2>
            <NumberedSteps steps={steps} />
          </section>
          <section aria-labelledby="you-will-need" className="card">
            <h2 id="you-will-need" className="card-title mb-3">
              What you will need
            </h2>
            <ul className="space-y-2.5">
              {needs.map((item) => (
                <li key={item} className="flex gap-3 text-slate-700">
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-green-600" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="lg:sticky lg:top-32">
          {notice !== null && <Alert tone="info">{notice}</Alert>}
          {message !== null && <Alert tone="success">{message}</Alert>}
          <form noValidate onSubmit={onSubmit} className="card">
            {step === 'mobile' ? (
              <>
                <h2 className="card-title mb-1">Sign in</h2>
                <p className="hint mb-5">We will send a one-time password (OTP) to your mobile.</p>
              </>
            ) : (
              <h2 className="card-title mb-4">Check your phone</h2>
            )}
            {step === 'mobile' ? (
              <TextField
                key="mobileNumber"
                name="mobileNumber"
                label="Mobile number"
                hint="10 digits, like 9876543210."
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={FIELD_LIMITS.typedMobile}
                value={mobileNumber}
                error={fieldError}
                onChange={(value) => {
                  edit(value, setMobileNumber)
                }}
                onBlur={(event) => {
                  leave(event.target.value)
                }}
              />
            ) : (
              <TextField
                key="otp"
                name="otp"
                label="Enter the OTP"
                hint={`The 4-digit code we sent by SMS to +91 ${identity.mobileNumber}.`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={FIELD_LIMITS.otp}
                value={otp}
                error={fieldError}
                onChange={(value) => {
                  edit(value, setOtp)
                }}
                onBlur={(event) => {
                  leave(event.target.value)
                }}
              />
            )}
            {serverError !== null && <Alert tone="error">{serverError}</Alert>}
            <button type="submit" className="btn btn-primary mt-2 w-full" disabled={busy}>
              {step === 'mobile' ? 'Send OTP' : 'Sign in'}
            </button>
            {step === 'otp' && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="link"
                  disabled={busy}
                  onClick={() => void sendOtp('We sent a new OTP to your mobile.')}
                >
                  Send OTP again
                </button>
                <button
                  type="button"
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    setStep('mobile')
                    startField()
                    setServerError(null)
                    setMessage(null)
                  }}
                >
                  Change number
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}
