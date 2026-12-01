import type { FieldError } from './form.ts'
import { named, normaliseText, otpProblem } from './validation.ts'

export type OtpField = 'applicantOtp' | 'ownerOtp'

const OTPS: Record<OtpField, { name: string; missing: string }> = {
  applicantOtp: { name: 'Your OTP', missing: 'Enter your OTP.' },
  ownerOtp: { name: "Vehicle owner's OTP", missing: "Enter the vehicle owner's OTP." },
}

export function otpProblems(codes: Record<OtpField, string>): FieldError[] {
  return (Object.keys(OTPS) as OtpField[]).flatMap((field) => {
    const { name, missing } = OTPS[field]
    const message = normaliseText(codes[field]) === '' ? missing : named(name, otpProblem(codes[field]))
    return message === null ? [] : [{ field, message }]
  })
}
