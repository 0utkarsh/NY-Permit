// Taking a submitted application back to change it, which the server allows until an
// official first opens it, while the trip is still far enough away.
import type { Application } from '../api/types.ts'

export const CHANGE_WARNING =
  'This takes your application out of the review queue. You will need to submit it again, with new OTPs.'

export const LOCKED_MESSAGE =
  'An official has started reviewing your application, so it can no longer be changed. You can still withdraw it.'

export const TOO_CLOSE_MESSAGE =
  'Your trip is too close to change this application now. You can still withdraw it.'

/** "open" can be changed, "locked" can no longer be changed, null says nothing (or an older server). */
export type ChangeState = 'open' | 'locked' | null

export function changeState(application: Pick<Application, 'status' | 'editable' | 'details'>): ChangeState {
  if (application.status !== 'SUBMITTED') return null
  if (application.editable === false) return 'locked'
  return application.editable === true && application.details.picnic !== null ? 'open' : null
}

/** Why a submitted application can no longer be changed: the notice period has started, or an official opened it. */
export function lockedMessage(travelDate: string | null, earliestTravelDate: string): string {
  return travelDate !== null && travelDate < earliestTravelDate ? TOO_CLOSE_MESSAGE : LOCKED_MESSAGE
}
