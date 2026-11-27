// Early warnings shown next to a field as soon as it is filled in. Every threshold comes
// from the server's limits; when they are not known, that check is left to the server.
// The server decides: it checks everything again when the application is submitted.
import type { PicnicLimits } from '../api/types.ts'
import { OVER_MAXIMUM } from './driveTime.ts'
import { formatDay, isCompleteDay, istDayAndTime, istInstant } from './format.ts'
import type { DetailStep, FieldError, FormState } from './form.ts'
import { CATEGORY_LABELS } from './labels.ts'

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

function travelDateProblem(form: FormState, limits: PicnicLimits | null): string | null {
  if (limits === null || !isCompleteDay(form.travelDate)) return null
  if (form.travelDate < limits.earliestTravelDate) {
    return `Too soon. The earliest travel date you can apply for now is ${formatDay(limits.earliestTravelDate)}.`
  }
  const tooLate = unusableNoticeTime(form.travelDate, limits)
  return tooLate === null
    ? null
    : `No trip on this date gives enough notice. You could not leave before ${tooLate} IST (later still if you submit later), and the group must be home by ${limits.latestReturnTime ?? ''}. Choose a later date.`
}

function departureProblem(form: FormState, limits: PicnicLimits | null): string | null {
  const { departureTime, travelDate } = form
  if (limits === null || !CLOCK.test(departureTime)) return null
  const floor = limits.earliestDepartureTime

  // The notice period applies to the exact moment, which matters on the earliest date.
  // A date that is too early altogether is reported on the date itself.
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const shortNotice =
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

function shortTripProblem(form: FormState): string | null {
  const drive = countOf(form.driveMinutes)
  if (drive === null || !CLOCK.test(form.departureTime) || !CLOCK.test(form.returnTime)) return null
  const soonest = toMinutes(form.departureTime) + 2 * drive
  if (toMinutes(form.returnTime) >= soonest) return null
  const requirement = `with ${String(drive)} minutes of driving each way`
  return soonest < 24 * 60
    ? `Too soon: ${requirement}, the return must be ${toClock(soonest)} or later.`
    : `Leaving at ${form.departureTime}, there is no time to get back ${requirement}.`
}

function driveProblem(form: FormState, limits: PicnicLimits | null): string | null {
  if (limits === null) return null
  const drive = countOf(form.driveMinutes)
  const tooLong =
    form.driveMinutes === OVER_MAXIMUM || (drive !== null && drive > limits.maxDriveMinutes)
  return tooLong
    ? `Journeys with more than ${String(limits.maxDriveMinutes)} minutes of driving each way are not permitted.`
    : null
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
      unpaid !== null && onRecord !== null && unpaid > onRecord
        ? 'Unpaid challans cannot be more than the challans on record.'
        : null,
      unpaid !== null && unpaid > 0 ? 'Every unpaid challan must be paid before you can apply.' : null,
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
  const passengers = form.passengerNames.length
  const driver = crewTakesSeats ? 1 : 0
  const handyman = crewTakesSeats && form.handymanName.trim() !== '' ? 1 : 0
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
  if (limits === null) return []
  const seats = seatCount(form, limits.crewTakesSeats)
  return [
    finding('seats', [
      seats.capacity !== null && seats.total > seats.capacity
        ? `Too many people for this vehicle: ${describeSeats(seats)} need ${String(seats.total)} seats, and it has ${String(seats.capacity)}.`
        : null,
    ]),
  ]
}

const FINDINGS: Record<DetailStep, (form: FormState, limits: PicnicLimits | null) => Findings> = {
  trip: (form, limits) => [
    finding('travelDate', [travelDateProblem(form, limits)]),
    finding('departureTime', [departureProblem(form, limits)]),
    finding('returnTime', [lateReturnProblem(form, limits), shortTripProblem(form)]),
    finding('driveMinutes', [driveProblem(form, limits)]),
  ],
  vehicle: vehicleFindings,
  driver: ({ driver }) =>
    DISQUALIFYING.map(([key, answer, message]) =>
      finding(`driver.${key}`, [driver[key] === answer ? message : null]),
    ),
  passengers: passengerFindings,
}

export function ruleWarnings(
  step: DetailStep,
  form: FormState,
  limits: PicnicLimits | null,
): FieldError[] {
  return FINDINGS[step](form, limits).filter((item) => item !== null)
}

/** The message for a validity date that runs out before the trip. */
export function validityProblem(validUntil: string, travelDate: string): string | null {
  return isCompleteDay(validUntil) && validUntil < travelDate
    ? `This runs out before the travel date, ${formatDay(travelDate)}. The document must still be valid that day.`
    : null
}
