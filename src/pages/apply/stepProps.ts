import type { FormState } from '../../domain/form.ts'

export interface StepProps {
  form: FormState
  errorFor: (field: string) => string | undefined
  /** `field` names what changed, so its error can be cleared. */
  onChange: (field: string, next: (form: FormState) => FormState) => void
}
