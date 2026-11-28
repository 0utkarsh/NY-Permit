import type { WizardStep } from './steps.ts'

/** Each step's page heading. The shorter STEP_TITLES name the steps elsewhere. */
export const STEP_HEADINGS: Record<WizardStep, string> = {
  trip: 'Trip details',
  vehicle: 'Vehicle and challans',
  driver: 'Driver details',
  passengers: 'Who is travelling',
  photos: 'Upload document photos',
  review: 'Check your answers',
}

export const STEP_LEDES: Record<WizardStep, string> = {
  trip: 'Who leads the group, when you travel and where you are going.',
  vehicle:
    'The vehicle, its owner, the certificates it needs and any challans. Keep the registration certificate (RC) with you.',
  driver: 'Who will drive on the day, their licence, and five questions about them.',
  passengers: 'Everyone travelling in the vehicle, including the group leader.',
  photos: 'A clear photo of each document. Your draft is saved, so you can finish this later.',
  review: 'Check everything before you submit. Use Change to correct a section.',
}
