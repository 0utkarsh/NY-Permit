import { useState, type SyntheticEvent } from 'react'
import { Navigate } from 'react-router'
import { messageOf } from '../api/client.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { focusField } from '../components/fieldId.ts'
import { TextField } from '../components/fields.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { config } from '../config.ts'
import { MOBILE_PATTERN } from '../domain/form.ts'

export function SignInPage() {
  const { api, signedIn, signIn, notice } = useSession()
  const [step, setStep] = useState<'mobile' | 'otp'>('mobile')
  const [mobileNumber, setMobileNumber] = useState('')
  const [otp, setOtp] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [serverError, setServerError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (signedIn) return <Navigate to="/" replace />

  const identity = {
    merchantShortId: config.merchantShortId,
    city: config.city,
    mobileNumber: mobileNumber.trim(),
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

  const sendOtp = (sentMessage: string) =>
    run(async () => {
      await api.requestSignInOtp(identity)
      setOtp('')
      setStep('otp')
      setMessage(sentMessage)
    })

  function reject(field: string, problem: string) {
    setFieldError(problem)
    focusField(field)
  }

  function onSubmit(event: SyntheticEvent) {
    event.preventDefault()
    setFieldError(undefined)
    if (step === 'mobile') {
      if (!MOBILE_PATTERN.test(identity.mobileNumber)) {
        reject('mobileNumber', 'Enter your 10-digit mobile number, digits only.')
        return
      }
      void sendOtp('We sent an OTP to your mobile.')
      return
    }
    if (otp.trim() === '') {
      reject('otp', 'Enter the OTP.')
      return
    }
    void run(async () => {
      const { token } = await api.verifySignInOtp(identity, otp.trim())
      signIn(token)
    })
  }

  return (
    <>
      <PageHeading title="Sign in" />
      <p className="mb-4">
        Apply for a permit for a group picnic trip by road in {config.city}. Sign in with your mobile
        number.
      </p>
      {notice !== null && <Alert tone="info">{notice}</Alert>}
      {message !== null && <Alert tone="success">{message}</Alert>}
      <form noValidate onSubmit={onSubmit} className="card">
        {step === 'mobile' ? (
          <TextField
            key="mobileNumber"
            name="mobileNumber"
            label="Mobile number"
            hint="10 digits, without +91."
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            value={mobileNumber}
            error={fieldError}
            onChange={setMobileNumber}
          />
        ) : (
          <TextField
            key="otp"
            name="otp"
            label={`OTP sent to +91 ${identity.mobileNumber}`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={otp}
            error={fieldError}
            onChange={setOtp}
          />
        )}
        {serverError !== null && <Alert tone="error">{serverError}</Alert>}
        <div className="actions">
          <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={busy}>
            {step === 'mobile' ? 'Send OTP' : 'Sign in'}
          </button>
          {step === 'otp' && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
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
                  setFieldError(undefined)
                  setServerError(null)
                  setMessage(null)
                }}
              >
                Change number
              </button>
            </>
          )}
        </div>
      </form>
    </>
  )
}
