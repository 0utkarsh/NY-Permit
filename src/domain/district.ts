// The district's own permit settings, sent with the limits. Older servers leave them out,
// and then the pilot district's rules apply.
import type { EmergencyContact, PicnicLimits } from '../api/types.ts'
import { addDays, addMonths, indianToday, isCalendarDate, type TravelWindow } from './validation.ts'

export const DEFAULT_MAX_PASSENGERS = 80
export const DEFAULT_LEAD_TIME_DAYS = 7
export const DEFAULT_MAX_ADVANCE_MONTHS = 6

export const DEFAULT_EMERGENCY_CONTACTS: readonly EmergencyContact[] = [
  { label: 'Police', number: '112' },
  { label: 'Ambulance', number: '108' },
]

/** Completes "Apply ... the trip", such as "at least 7 days before". */
export function noticeNeeded(limits: PicnicLimits): string {
  const days = limits.leadTimeDays ?? DEFAULT_LEAD_TIME_DAYS
  if (days <= 0) return 'any time before'
  return `at least ${String(days)} ${days === 1 ? 'day' : 'days'} before`
}

/** The server's earliest travel date, or today plus the default notice when the limits could not be loaded. */
export const earliestTravelDate = (limits: PicnicLimits | null, today = indianToday()): string =>
  limits?.earliestTravelDate ?? addDays(today, DEFAULT_LEAD_TIME_DAYS)

export const maxAdvanceMonths = (limits: PicnicLimits | null): number =>
  limits?.maxAdvanceMonths ?? DEFAULT_MAX_ADVANCE_MONTHS

/** Such as "6 months". */
export function monthsAhead(limits: PicnicLimits | null): string {
  const months = maxAdvanceMonths(limits)
  return `${String(months)} ${months === 1 ? 'month' : 'months'}`
}

/** Such as "Between 7 days and 6 months ahead." */
export function travelWindowPhrase(limits: PicnicLimits): string {
  const days = limits.leadTimeDays ?? DEFAULT_LEAD_TIME_DAYS
  return days <= 0
    ? `Up to ${monthsAhead(limits)} ahead.`
    : `Between ${String(days)} ${days === 1 ? 'day' : 'days'} and ${monthsAhead(limits)} ahead.`
}

/** The server's latest travel date, or today plus the months allowed when it does not send one. */
export function travelWindow(limits: PicnicLimits | null, today = indianToday()): TravelWindow {
  const months = maxAdvanceMonths(limits)
  const latest = limits?.latestTravelDate
  return {
    today,
    maxAdvanceMonths: months,
    latestTravelDate: latest !== undefined && isCalendarDate(latest) ? latest : addMonths(today, months),
  }
}

export interface ReturnRule {
  /** "HH:MM" in IST. */
  time: string
  /** True when sunset is the deadline on days it comes before `time`. */
  bySunset: boolean
}

export function returnRule(limits: PicnicLimits): ReturnRule {
  return { time: limits.returnByTime ?? '18:00', bySunset: limits.returnBySunset === true }
}

/** Completes "Be home ...", such as "by 18:00 IST". */
export function homeByPhrase(limits: PicnicLimits): string {
  const { time, bySunset } = returnRule(limits)
  return bySunset ? `by sunset or ${time} IST, whichever is earlier` : `by ${time} IST`
}

/** True only when the district sends longer drives to the District Commissioner. */
export const dcDecides = (limits: Pick<PicnicLimits, 'dcApprovalRequired'> | null): boolean =>
  limits?.dcApprovalRequired === true

export const maxPassengers = (limits: PicnicLimits | null): number =>
  limits?.maxPassengers ?? DEFAULT_MAX_PASSENGERS

export const unpaidChallansBlock = (limits: PicnicLimits | null): boolean =>
  limits?.requireZeroUnpaidChallans !== false

export function emergencyContacts(limits: PicnicLimits | null): readonly EmergencyContact[] {
  const listed = (limits?.emergencyContacts ?? []).filter((contact) => /\d/.test(contact.number))
  return listed.length === 0 ? DEFAULT_EMERGENCY_CONTACTS : listed
}

/** A number as written, such as "0361 254 0000", as a link that dials it. */
export const telHref = (number: string): string => `tel:${number.replace(/[^\d+]/g, '')}`
