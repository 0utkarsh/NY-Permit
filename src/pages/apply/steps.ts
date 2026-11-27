import { DETAIL_STEPS, type DetailStep } from '../../domain/form.ts'

export type WizardStep = DetailStep | 'photos' | 'review'

export const WIZARD_STEPS: readonly WizardStep[] = [...DETAIL_STEPS, 'photos', 'review']

export const STEP_TITLES: Record<WizardStep, string> = {
  trip: 'Trip',
  vehicle: 'Vehicle and challans',
  driver: 'Driver',
  passengers: 'Passengers',
  photos: 'Document photos',
  review: 'Review',
}
