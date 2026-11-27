import type { Limits } from '../../components/useLimits.ts'
import type { FormState } from '../../domain/form.ts'

export interface StepProps {
  form: FormState
  errorFor: (field: string) => string | undefined
  onChange: (next: (form: FormState) => FormState) => void
  /** The server's limits, for hints and choices. */
  limits: Limits
  /** The driving time in the saved draft, which stays among the choices. */
  savedDriveMinutes: string
}
