// Early warnings shown next to a field as soon as it is filled in. Every threshold comes
// from the server's limits; when they are not known, a check uses the pilot district's default
// or is left to the server.
// The server decides: it checks everything again when the application is submitted.
import type { PicnicLimits } from '../api/types.ts'
import { maxPassengers, unpaidChallansBlock } from './district.ts'
import { DEFAULT_DRIVE_BOUNDARIES, driveAllowance } from './driveTime.ts'
import { formatDay, isCompleteDay, istDayAndTime, istInstant } from './format.ts'
import { handymanGiven, type DetailStep, type FieldError, type FormState } from './form.ts'
import { CATEGORY_LABELS } from './labels.ts'
import { asksCover, licenceRules } from './licence.ts'
import { tooManyPassengersMessage, validityLimitProblem } from './validation.ts'

type Findings = (FieldError | null)[]

const CLOCK = /^\d{2}:\d{2}$/
const COUNT = /^\d{1,9}$/

const finding = (field: string, messages: (string | null)[]): FieldError | null => {
  const present = messages.filter((message) => message !== null)
  return present.length === 0 ? null : { field, message: present.join(' ') }
}

const toMinutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const countOf = (value: string) => (COUNT.test(value.trim()) ? Number(value.trim()) : null)

/**
 * The time the notice period ends on the chosen date, if that is too late for any trip:
 * the server's earliest travel date can be such a date.
 */
export function unusableNoticeTime(travelDate: string, limits: PicnicLimits): string | null {
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const latest = limits.latestReturnTime
  return notice !== null &&
    notice.day === travelDate &&
    latest !== null &&
    latest !== undefined &&
    notice.time >= latest
    ? notice.time
    : null
}

/** A travel date chosen after a rejection. The latest date is checked with the answer itself, in validation.ts. */
function laterDateProblem(travelDate: string, lastDate: string, limits: PicnicLimits | null): string | null {
  if (!isCompleteDay(travelDate)) return null
  if (travelDate < lastDate) {
    return `After a rejection, the travel date can only stay the same or move later. Choose ${formatDay(lastDate)} or a later date.`
  }
  // A date saved too far ahead could not be moved back, so it is not guessed at.
  return travelDate > lastDate && limits === null
    ? `The latest date you can choose could not be checked. Try again, or keep ${formatDay(lastDate)}.`
    : null
}

/** Saving a departure that has passed would close a rejected application for good. */
function passedDepartureProblem({ travelDate, departureTime }: FormState, now: number): string | null {
  if (!isCompleteDay(travelDate) || !CLOCK.test(departureTime)) return null
  return istInstant(travelDate, departureTime) <= now
    ? 'This departure time has already passed. Choose a later time or a later travel date.'
    : null
}

function travelDateProblem(form: FormState, limits: PicnicLimits | null, lastDate: string | null): string | null {
  if (lastDate !== null) return laterDateProblem(form.travelDate, lastDate, limits)
  if (limits === null || !isCompleteDay(form.travelDate)) return null
  if (form.travelDate < limits.earliestTravelDate) {
    return `Too soon. The earliest travel date you can apply for now is ${formatDay(limits.earliestTravelDate)}.`
  }
  const tooLate = unusableNoticeTime(form.travelDate, limits)
  return tooLate === null
    ? null
    : `No trip on this date gives enough notice. You could not leave before ${tooLate} IST (later still if you submit later), and the group must be home by ${limits.latestReturnTime ?? ''}. Choose a later date.`
}

function departureProblem(
  form: FormState,
  limits: PicnicLimits | null,
  lastDate: string | null,
  now: number,
): string | null {
  const { departureTime, travelDate } = form
  const passed = lastDate === null ? null : passedDepartureProblem(form, now)
  if (passed !== null) return passed
  if (limits === null || !CLOCK.test(departureTime)) return null
  const floor = limits.earliestDepartureTime

  // The notice period applies to the exact moment, which matters on the earliest date.
  // A date that is too early altogether is reported on the date itself.
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const shortNotice =
    lastDate === null &&
    notice !== null &&
    isCompleteDay(travelDate) &&
    travelDate >= limits.earliestTravelDate &&
    istInstant(travelDate, departureTime) < Date.parse(limits.earliestDepartureAt)

  if (shortNotice && unusableNoticeTime(travelDate, limits) !== null) {
    // The travel date carries the explanation.
    return 'Too little notice on this date. Choose a later travel date.'
  }
  if (shortNotice && (notice.day > travelDate || notice.time > floor)) {
    const latest = limits.latestReturnTime
    const drive = countOf(form.driveMinutes) ?? 0
    const noRoom =
      notice.day > travelDate ||
      (latest !== null && latest !== undefined && toMinutes(notice.time) + 2 * drive >= toMinutes(latest))
    return [
      `Too little notice. The earliest you can leave is ${notice.time} IST on ${formatDay(notice.day)}.`,
      'If you submit later, this time moves later too.',
      noRoom ? 'That is too late for a trip on your date, so choose a later travel date.' : null,
    ]
      .filter((part) => part !== null)
      .join(' ')
  }
  return departureTime < floor ? `Departure cannot be before ${floor}.` : null
}

function lateReturnProblem(form: FormState, limits: PicnicLimits | null): string | null {
  const latest = limits?.latestReturnTime
  if (latest === null || latest === undefined || !CLOCK.test(form.returnTime)) return null
  return form.returnTime > latest
    ? `Too late. On this date the group must be home by ${latest} IST.`
    : null
}

function shortTripProblem(form: FormState, limits: PicnicLimits | null): string | null {
  const drive = countOf(form.driveMinutes)
  if (drive === null || !CLOCK.test(form.departureTime) || !CLOCK.test(form.returnTime)) return null
  const soonest = toMinutes(form.departureTime) + 2 * drive
  if (toMinutes(form.returnTime) >= soonest) return null
  const allowance = driveAllowance(form.driveMinutes, limits ?? DEFAULT_DRIVE_BOUNDARIES) ?? `${String(drive)} minutes`
  const requirement = `allowing ${allowance} of driving each way`
  return soonest < 24 * 60
    ? `Too soon: ${requirement}, the return must be ${toClock(soonest)} or later.`
    : `Leaving at ${form.departureTime}, there is no time to get back ${requirement}.`
}

function vehicleFindings({ vehicle, challans }: FormState, limits: PicnicLimits | null): Findings {
  const onRecord = countOf(challans.onRecord)
  const unpaid = countOf(challans.unpaid)
  const category = vehicle.category
  return [
    finding('vehicle.category', [
      limits !== null && category !== '' && limits.excludedVehicleCategories.includes(category)
        ? `${CATEGORY_LABELS[category]}: this type of vehicle is not allowed to carry picnic passengers.`
        : null,
    ]),
    finding('challans.onRecord', [
      limits !== null && onRecord !== null && onRecord >= limits.blockingChallanCount
        ? `${String(limits.blockingChallanCount)} or more challans on record block the permit, even if they are paid.`
        : null,
    ]),
    finding('challans.unpaid', [
      unpaid !== null && unpaid > 0 && unpaidChallansBlock(limits)
        ? 'Every unpaid challan must be paid before you can apply.'
        : null,
    ]),
  ]
}

/** The answer to each driver declaration that stops a permit. */
const DISQUALIFYING = [
  ['licenceClassCovers', false, "The driver's licence must cover this vehicle."],
  ['suspended', true, 'A driver whose licence is suspended is not allowed.'],
  ['recentConviction', true, 'A driver with this conviction is not allowed.'],
  ['medicallyFit', false, 'The driver must be physically and mentally fit.'],
  ['knowsRoute', false, 'The driver must know the route.'],
] as const

export interface SeatCount {
  passengers: number
  driver: number
  handyman: number
  total: number
  capacity: number | null
}

/** Who takes a seat. The driver and handyman count only when the server says so. */
export function seatCount(form: FormState, crewTakesSeats: boolean): SeatCount {
  const passengers = form.passengers.length
  const driver = crewTakesSeats ? 1 : 0
  const handyman = crewTakesSeats && handymanGiven(form.handyman) ? 1 : 0
  return {
    passengers,
    driver,
    handyman,
    total: passengers + driver + handyman,
    capacity: countOf(form.vehicle.seatingCapacity),
  }
}

export function describeSeats(seats: SeatCount): string {
  return [
    `${String(seats.passengers)} ${seats.passengers === 1 ? 'passenger' : 'passengers'}`,
    seats.driver > 0 ? 'the driver' : null,
    seats.handyman > 0 ? 'the handyman' : null,
  ]
    .filter((part) => part !== null)
    .join(' + ')
}

function passengerFindings(form: FormState, limits: PicnicLimits | null): Findings {
  const most = maxPassengers(limits)
  const extra = form.passengers.length - most
  const seats = limits === null ? null : seatCount(form, limits.crewTakesSeats)
  return [
    finding('addPassenger', [extra > 0 ? tooManyPassengersMessage(extra, most) : null]),
    finding('seats', [
      seats !== null && seats.capacity !== null && seats.total > seats.capacity
        ? `Too many people for this vehicle: ${describeSeats(seats)} need ${String(seats.total)} seats, and it has ${String(seats.capacity)}.`
        : null,
    ]),
  ]
}

type FindingsFor = (
  form: FormState,
  limits: PicnicLimits | null,
  lastDate: string | null,
  now: number,
) => Findings

const FINDINGS: Record<DetailStep, FindingsFor> = {
  trip: (form, limits, lastDate, now) => [
    finding('travelDate', [travelDateProblem(form, limits, lastDate)]),
    finding('departureTime', [departureProblem(form, limits, lastDate, now)]),
    finding('returnTime', [lateReturnProblem(form, limits), shortTripProblem(form, limits)]),
  ],
  vehicle: vehicleFindings,
  driver: ({ driver, vehicle }, limits) => {
    const coverAsked = asksCover(licenceRules(limits), vehicle.category, driver.licenceClass, driver.licenceClassOther)
    return DISQUALIFYING.map(([key, answer, message]) =>
      finding(`driver.${key}`, [driver[key] === answer && (coverAsked || key !== 'licenceClassCovers') ? message : null]),
    )
  },
  passengers: passengerFindings,
}

/** `lastDate` is the last saved travel date of a rejected application, and null for any other. */
export function ruleWarnings(
  step: DetailStep,
  form: FormState,
  limits: PicnicLimits | null,
  lastDate: string | null = null,
  now: number = Date.now(),
): FieldError[] {
  return FINDINGS[step](form, limits, lastDate, now).filter((item) => item !== null)
}

/** The message for a validity date that runs out before the trip, or is too far ahead. */
export function validityProblem(validUntil: string, travelDate: string): string | null {
  if (!isCompleteDay(validUntil)) return null
  return validUntil < travelDate
    ? `This runs out before the travel date, ${formatDay(travelDate)}. The document must still be valid that day.`
    : validityLimitProblem(validUntil, travelDate)
}

/** What the photos step asks for a saved photo that has to be replaced. */
export function replacementMessage(label: string, validUntil: string | null | undefined, travelDate: string): string {
  return validityLimitProblem(validUntil ?? '', travelDate) === null
    ? `${label}: upload a photo of one that is valid on the travel date.`
    : `${label}: check the year in the valid-until date, then upload the photo again.`
}
