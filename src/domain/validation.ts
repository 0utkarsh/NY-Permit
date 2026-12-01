// What each answer may contain. The server's form check applies the same rules, limits and
// messages, so a change here has to be made there too.

export const FIELD_LIMITS = {
  /** For each of the first and the last name. */
  personName: { min: 1, max: 80 },
  ownerName: { min: 1, max: 80 },
  age: { min: 0, max: 120 },
  licenceClass: { min: 2, max: 40 },
  place: { min: 3, max: 200 },
  district: { min: 3, max: 80 },
  route: { min: 5, max: 600 },
  seatingCapacity: { min: 1, max: 100 },
  challans: { min: 0, max: 999 },
  unpaidAmount: { min: 0, max: 1_000_000 },
  /** Registration and licence numbers as typed, before separators are removed. */
  typedNumber: 24,
  /** A mobile number as typed, such as "+91 98765 43210". */
  typedMobile: 16,
  otp: 4,
  validityYearsAhead: 30,
  firstLicenceYear: 1950,
} as const

export const PERSON_NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u
export const OWNER_NAME_PATTERN = /^[\p{L}\p{M}\p{Nd} .'&()/,-]+$/u
export const LICENCE_CLASS_PATTERN = /^[\p{L}\p{M}\p{Nd} ()/-]+$/u
export const DISTRICT_PATTERN = /^[\p{L}\p{M} .-]+$/u
export const LETTER_PATTERN = /\p{L}/u
export const MOBILE_PATTERN = /^[6-9]\d{9}$/
export const STATE_REGISTRATION_PATTERN = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/
export const BH_REGISTRATION_PATTERN = /^\d{2}BH\d{4}[A-Z]{1,2}$/
export const LICENCE_PATTERN = /^[A-Z]{2}[0-9A-Z]{8,18}$/
export const MODERN_LICENCE_PATTERN = /^[A-Z]{2}\d{13}$/
export const WHOLE_NUMBER_PATTERN = /^\d+$/
export const CLOCK_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
export const DAY_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/
export const OTP_PATTERN = /^\d{4}$/

/** Format characters (zero-width, bidi marks, soft hyphen), and control characters other than whitespace. */
export const INVISIBLE_CHARACTERS = /\p{Cf}|(?!\s)\p{Cc}/gu
const CURLY_APOSTROPHES = /[\u2018\u2019\u02BC]/gu
const NUMBER_SEPARATORS = /[ ./-]/g
const MOBILE_SEPARATORS = /[ -]/g

export const MESSAGES = {
  firstName: 'Enter the first name using letters only, like Ananya.',
  lastName: 'Enter the last name using letters only, like Das.',
  age: 'Enter the age in whole years, from 0 to 120.',
  nameTooLong: 'Name must be 80 characters or fewer.',
  ownerName: "Enter the owner's name as on the RC.",
  mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.',
  registration: 'Enter the registration number as on the RC, like AS01BC1234.',
  licence: 'Enter the licence number as on the licence, like AS0120150012345.',
  licenceYear: 'Check the year in the licence number.',
  licenceClass: 'Type the licence class as written on the licence.',
  seatingCapacity: 'Enter the registered seating capacity, from 1 to 100.',
  challans: 'Enter a number from 0 to 999.',
  unpaidOverRecord: 'Unpaid challans cannot be more than challans on record.',
  unpaidAmount: 'Enter the amount in whole rupees, with no commas.',
  amountWithoutUnpaid: 'The unpaid amount must be 0 when there are no unpaid challans.',
  amountForUnpaid: 'Enter the total amount of the unpaid challans.',
  travelDate: 'Choose the travel date.',
  clock: 'Enter a time like 07:30, on the 24-hour clock.',
  returnBeforeDeparture: 'The return time must be later than the departure time.',
  place: 'Enter the place name, like Ganeshguri, Guwahati.',
  district: 'Enter the district name, like Kamrup Metropolitan.',
  route: 'Describe the route, like Guwahati - Boko - Chandubi.',
  duplicatePassengers: 'Two passengers have the same name. Check this is not a mistake.',
  validityTooFar: 'Check the year: the date is too far ahead.',
  otp: 'Enter the 4-digit code from the SMS.',
} as const

export const leaderMissingMessage = (leader: string) =>
  `List the group leader, ${leader}, as a passenger, or change the leader's name.`

export const travelDateTooFarMessage = (months: number) =>
  `Choose a travel date within the next ${months} ${months === 1 ? 'month' : 'months'}.`

export const tooManyPassengersMessage = (extra: number, most: number) =>
  `Remove ${extra} ${extra === 1 ? 'name' : 'names'}: you can list up to ${most} passengers.`

type Problem = string | null
type Range = { readonly min: number; readonly max: number }

/** A message that would read the same on several fields of one page, after the field's name. */
export const named = (name: string, problem: Problem): Problem => (problem === null ? null : `${name}: ${problem}`)

export function normaliseText(value: string): string {
  return value.replace(INVISIBLE_CHARACTERS, '').replace(CURLY_APOSTROPHES, "'").replace(/\s+/gu, ' ').trim()
}

export function normaliseRegistration(value: string): string {
  return normaliseText(value).toUpperCase().replace(NUMBER_SEPARATORS, '')
}

export const normaliseLicence = normaliseRegistration

/** Ten digits, without a leading +91, 91 or 0. */
export function normaliseMobile(value: string): string {
  const number = normaliseText(value).replace(MOBILE_SEPARATORS, '')
  if (/^\+?91\d{10}$/.test(number)) return number.slice(-10)
  return /^0\d{10}$/.test(number) ? number.slice(1) : number
}

/** The longest a typed whole number up to `max` can be. */
export const digitsIn = (max: number) => String(max).length

/** Counted in characters, not in UTF-16 units, as the server counts them. */
const lengthOf = (text: string) => Array.from(text).length
const within = (text: string, { min, max }: Range) => lengthOf(text) >= min && lengthOf(text) <= max

function wholeNumber(value: string, { min, max }: Range): number | null {
  const text = normaliseText(value)
  if (!WHOLE_NUMBER_PATTERN.test(text)) return null
  const number = Number(text)
  return number >= min && number <= max ? number : null
}

const personNamePart =
  (message: string) =>
  (value: string): Problem => {
    const name = normaliseText(value)
    if (lengthOf(name) > FIELD_LIMITS.personName.max) return MESSAGES.nameTooLong
    return within(name, FIELD_LIMITS.personName) && PERSON_NAME_PATTERN.test(name) && LETTER_PATTERN.test(name)
      ? null
      : message
  }

export const firstNameProblem = personNamePart(MESSAGES.firstName)

export const lastNameProblem = personNamePart(MESSAGES.lastName)

/** A firm's name is split over the two boxes, so only the first has to hold a letter. */
export function ownerFirstNameProblem(value: string): Problem {
  return LETTER_PATTERN.test(normaliseText(value)) ? ownerLastNameProblem(value) : MESSAGES.ownerName
}

export function ownerLastNameProblem(value: string): Problem {
  const name = normaliseText(value)
  return within(name, FIELD_LIMITS.ownerName) && OWNER_NAME_PATTERN.test(name) ? null : MESSAGES.ownerName
}

export function ageProblem(value: string): Problem {
  return wholeNumber(value, FIELD_LIMITS.age) === null ? MESSAGES.age : null
}

export function mobileProblem(value: string): Problem {
  return MOBILE_PATTERN.test(normaliseMobile(value)) ? null : MESSAGES.mobile
}

export function registrationProblem(value: string): Problem {
  const number = normaliseRegistration(value)
  return STATE_REGISTRATION_PATTERN.test(number) || BH_REGISTRATION_PATTERN.test(number)
    ? null
    : MESSAGES.registration
}

/** `today` is "YYYY-MM-DD": a licence of the modern form cannot be from a later year. */
export function licenceNumberProblem(value: string, today: string): Problem {
  const number = normaliseLicence(value)
  if (!LICENCE_PATTERN.test(number)) return MESSAGES.licence
  if (!MODERN_LICENCE_PATTERN.test(number)) return null
  const year = Number(number.slice(4, 8))
  return year >= FIELD_LIMITS.firstLicenceYear && year <= Number(today.slice(0, 4)) ? null : MESSAGES.licenceYear
}

export function licenceClassProblem(value: string): Problem {
  const text = normaliseText(value)
  return within(text, FIELD_LIMITS.licenceClass) && LICENCE_CLASS_PATTERN.test(text) ? null : MESSAGES.licenceClass
}

export function seatingCapacityProblem(value: string): Problem {
  return wholeNumber(value, FIELD_LIMITS.seatingCapacity) === null ? MESSAGES.seatingCapacity : null
}

export function challanCountProblem(value: string): Problem {
  return wholeNumber(value, FIELD_LIMITS.challans) === null ? MESSAGES.challans : null
}

export function unpaidChallansProblem(unpaid: string, onRecord: string): Problem {
  const count = wholeNumber(unpaid, FIELD_LIMITS.challans)
  if (count === null) return MESSAGES.challans
  const recorded = wholeNumber(onRecord, FIELD_LIMITS.challans)
  return recorded !== null && count > recorded ? MESSAGES.unpaidOverRecord : null
}

export function unpaidAmountProblem(amount: string, unpaid: string): Problem {
  const rupees = wholeNumber(amount, FIELD_LIMITS.unpaidAmount)
  if (rupees === null) return MESSAGES.unpaidAmount
  const count = wholeNumber(unpaid, FIELD_LIMITS.challans)
  if (count === 0 && rupees > 0) return MESSAGES.amountWithoutUnpaid
  return count !== null && count > 0 && rupees === 0 ? MESSAGES.amountForUnpaid : null
}

/** A real "YYYY-MM-DD" day, so not 2026-02-30. */
export function isCalendarDate(day: string): boolean {
  if (!DAY_PATTERN.test(day)) return false
  const [year = 0, month = 0, date = 0] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10) === day
}

/** The same day `months` calendar months on, or the last day of that month when it is shorter. */
export function addMonths(day: string, months: number): string {
  const [year = 0, month = 0, date = 0] = day.split('-').map(Number)
  const target = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(date, lastDay))
  return target.toISOString().slice(0, 10)
}

export function addDays(day: string, days: number): string {
  const [year = 0, month = 0, date = 0] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10)
}

const IST_OFFSET_MS = 330 * 60_000

export function indianToday(now: number = Date.now()): string {
  return new Date(now + IST_OFFSET_MS).toISOString().slice(0, 10)
}

/** Today in India, and the last travel date that can be applied for. */
export interface TravelWindow {
  today: string
  latestTravelDate: string
  maxAdvanceMonths: number
}

export function travelDateProblem(day: string, window: TravelWindow): Problem {
  if (!isCalendarDate(day)) return MESSAGES.travelDate
  return day > window.latestTravelDate ? travelDateTooFarMessage(window.maxAdvanceMonths) : null
}

export function clockProblem(value: string): Problem {
  return CLOCK_PATTERN.test(value) ? null : MESSAGES.clock
}

export function returnTimeProblem(returnTime: string, departureTime: string): Problem {
  const problem = clockProblem(returnTime)
  if (problem !== null) return problem
  return CLOCK_PATTERN.test(departureTime) && returnTime <= departureTime ? MESSAGES.returnBeforeDeparture : null
}

function describedProblem(value: string, range: Range, message: string): Problem {
  const text = normaliseText(value)
  return within(text, range) && LETTER_PATTERN.test(text) ? null : message
}

export function placeProblem(value: string): Problem {
  return describedProblem(value, FIELD_LIMITS.place, MESSAGES.place)
}

export function routeProblem(value: string): Problem {
  return describedProblem(value, FIELD_LIMITS.route, MESSAGES.route)
}

export function districtProblem(value: string): Problem {
  const text = normaliseText(value)
  return within(text, FIELD_LIMITS.district) && DISTRICT_PATTERN.test(text) ? null : MESSAGES.district
}

const nameKey = (name: string) => normaliseText(name).toLowerCase()

export function leaderListedProblem(leaderName: string, passengerNames: readonly string[]): Problem {
  const leader = normaliseText(leaderName)
  if (leader === '') return null
  return passengerNames.some((name) => nameKey(name) === nameKey(leader)) ? null : leaderMissingMessage(leader)
}

/** Only a note: two people can share a name. */
export function hasDuplicateNames(names: readonly string[]): boolean {
  const keys = names.map(nameKey).filter((key) => key !== '')
  return new Set(keys).size < keys.length
}

/** The upper bound on a document's validity. Running out before the trip is checked elsewhere. */
export function validityLimitProblem(validUntil: string, travelDate: string): Problem {
  if (!isCalendarDate(validUntil) || !isCalendarDate(travelDate)) return null
  const latest = `${Number(travelDate.slice(0, 4)) + FIELD_LIMITS.validityYearsAhead}${travelDate.slice(4)}`
  return validUntil > latest ? MESSAGES.validityTooFar : null
}

export function otpProblem(value: string): Problem {
  return OTP_PATTERN.test(normaliseText(value)) ? null : MESSAGES.otp
}

/** The value to show as saved: only a valid one that differs from what was typed. */
export function savedAs(typed: string, saved: string, problem: Problem): string | null {
  return problem === null && saved !== typed ? saved : null
}
