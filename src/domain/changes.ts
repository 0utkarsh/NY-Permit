// Taking a submitted application back to change it, which the server allows until an
// official first opens it, while the trip is still far enough away. And changing a rejected
// application to submit it again, for as long as the server says it is editable.
import type { Application, Rejection } from '../api/types.ts'

export const CHANGE_WARNING =
  'This takes your application out of the review queue. You will need to submit it again, with new OTPs.'

export const LOCKED_MESSAGE =
  'An official has started reviewing your application, so it can no longer be changed. You can still withdraw it.'

export const TOO_CLOSE_MESSAGE =
  'Your trip is too close to change this application now. You can still withdraw it.'

export const RESUBMITTED_MESSAGE =
  'You submitted this application again after it was rejected, so it can no longer be changed. You can still withdraw it.'

/**
 * A submitted application is "open" while it can be taken back, "locked" when it no longer can,
 * and "resubmitted" when it never can because it was rejected before. A rejected one is "reapply"
 * while it can be submitted again. Null says nothing (or an older server).
 */
export type ChangeState = 'open' | 'locked' | 'resubmitted' | 'reapply' | null

export function changeState(
  application: Pick<Application, 'status' | 'editable' | 'details' | 'rejections'>,
): ChangeState {
  if (application.status === 'REJECTED') return application.editable === true ? 'reapply' : null
  if (application.status !== 'SUBMITTED') return null
  if ((application.rejections ?? []).length > 0) return 'resubmitted'
  if (application.editable === false) return 'locked'
  return application.editable === true && application.details.picnic !== null ? 'open' : null
}

/** Why a submitted application can no longer be changed: the notice period has started, or an official opened it. */
export function lockedMessage(travelDate: string | null, earliestTravelDate: string): string {
  return travelDate !== null && travelDate < earliestTravelDate ? TOO_CLOSE_MESSAGE : LOCKED_MESSAGE
}

/** True when the applicant can edit and submit: a draft, or a rejected application that may be submitted again. */
export function canSubmit(application: Pick<Application, 'status' | 'editable' | 'details' | 'rejections'>): boolean {
  return application.status === 'DRAFT' || changeState(application) === 'reapply'
}

/** Every rejection, oldest first. An older server sends only the current decision. */
export function rejectionsOf(
  application: Pick<Application, 'status' | 'rejections' | 'decisionReason' | 'decidedAt'>,
): { reason: string; rejectedAt: string | null }[] {
  const listed: Rejection[] = application.rejections ?? []
  if (listed.length > 0 || application.status !== 'REJECTED') return listed
  const { decisionReason = null, decidedAt = null } = application
  return decisionReason === null ? [] : [{ reason: decisionReason, rejectedAt: decidedAt }]
}

/**
 * The last saved travel date of a rejected application. It can stay the same or move later,
 * never earlier, and the notice period no longer applies. Null for any other application.
 */
export function lastTravelDate(application: Pick<Application, 'status' | 'details'> | null): string | null {
  return application?.status === 'REJECTED' ? (application.details.picnic?.travelDate ?? null) : null
}

/** What submitting again costs, such as "Submitting uses one of your 2 remaining attempts." */
export function attemptsMessage(left: number | undefined): string | null {
  if (left === undefined || left <= 0) return null
  return left === 1
    ? 'Saving changes does not use an attempt, but submitting does. This is your last attempt.'
    : `Saving changes does not use an attempt, but submitting does. You have ${String(left)} attempts left.`
}
