import type { Limits } from '../../components/useLimits.ts'
import type { FormState } from '../../domain/form.ts'

export interface StepProps {
  form: FormState
  errorFor: (field: string) => string | undefined
  onChange: (next: (form: FormState) => FormState) => void
  /** Told when a passenger row is added or removed, with the first row whose position changed. */
  onRowsMoved: (from: number) => void
  /** The server's limits, for hints and choices. */
  limits: Limits
  /** The last saved travel date of a rejected application, which can only move later. Null otherwise. */
  lastDate: string | null
}
