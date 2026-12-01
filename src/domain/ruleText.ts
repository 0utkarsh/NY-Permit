// Words for a district rule that stopped an application. The server sends the rule's code and
// conditions, not a message: an "and" of comparisons, each between a fact and a value or
// another fact. Every number shown is read from the conditions, and districts can add rules,
// so anything not understood here still gets a plain sentence.
import type { RuleFailure } from '../api/types.ts'
import type { DetailStep } from './form.ts'
import { CATEGORY_IN_WORDS, CATEGORY_LABELS, USAGE_LABELS } from './labels.ts'
import { travelDateTooFarMessage } from './validation.ts'

type Operator = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | '!in'

interface Comparison {
  fact: string
  operator: Operator
  value: unknown
  /** The fact compared with, when it is not a value. */
  other: string | null
}

interface Fact {
  step: DetailStep
  /** What the fact is, in the middle of a sentence. */
  label: string
  format?: (value: unknown) => string
  /** For a yes/no fact, what each answer says. */
  yes?: string
  no?: string
  /** What the rule asks for, given the lowest or the highest value it allows. */
  atLeast?: (lowest: number) => string
  atMost?: (highest: number) => string
}

const plural = (count: number, one: string, many = `${one}s`) => `${String(count)} ${count === 1 ? one : many}`
const minutesText = (value: unknown) => (typeof value === 'number' ? plural(value, 'minute') : String(value))

/** Minutes of the day as a time: 420 is 07:00. */
function clockText(value: unknown): string {
  if (typeof value !== 'number') return String(value)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${pad(Math.floor(value / 60))}:${pad(value % 60)} IST`
}

const labelFrom = (labels: Readonly<Record<string, string>>) => (value: unknown) => {
  const key = String(value)
  return (Object.hasOwn(labels, key) ? labels[key] : undefined) ?? key
}

const FACTS: Readonly<Record<string, Fact>> = {
  'trip.daysAhead': {
    step: 'trip',
    label: 'the number of days until the trip',
    atLeast: (days) => `Apply at least ${plural(days, 'day')} before the trip.`,
    atMost: (days) => `Choose a travel date within the next ${plural(days, 'day')}.`,
  },
  'trip.monthsAhead': {
    step: 'trip',
    label: 'the number of months until the trip',
    atMost: travelDateTooFarMessage,
  },
  'trip.departureMinutes': {
    step: 'trip',
    label: 'the departure time',
    format: clockText,
    atLeast: (time) => `Departure cannot be before ${clockText(time)}.`,
    atMost: (time) => `Departure cannot be after ${clockText(time)}.`,
  },
  'trip.returnMinutes': {
    step: 'trip',
    label: 'the return time',
    format: clockText,
    atLeast: (time) => `The return cannot be before ${clockText(time)}.`,
    atMost: (time) => `The group must be home by ${clockText(time)}.`,
  },
  'trip.driveMinutes': { step: 'trip', label: 'the driving time one way', format: minutesText },
  'trip.minutesAtSpot': {
    step: 'trip',
    label: 'the time left at the spot after driving both ways',
    format: minutesText,
    atLeast: (minutes) =>
      minutes <= 0
        ? 'The return is too soon for the drive there and back.'
        : `The return is too soon: allow at least ${plural(minutes, 'minute')} at the spot, besides the drive there and back.`,
  },
  'trip.minutesToDeparture': {
    step: 'trip',
    label: 'the time left before departure',
    format: minutesText,
    atLeast: (minutes) =>
      minutes <= 1
        ? 'The departure time has already passed.'
        : `Submit at least ${plural(minutes, 'minute')} before departure.`,
  },
  'trip.destinationDistrict': { step: 'trip', label: 'the destination district' },
  'group.passengers': { step: 'passengers', label: 'the number of passengers' },
  'group.crew': { step: 'passengers', label: 'the number of crew' },
  'group.peopleOnBoard': { step: 'passengers', label: 'the number of people on board' },
  'vehicle.category': { step: 'vehicle', label: 'the type of vehicle', format: labelFrom(CATEGORY_LABELS) },
  'vehicle.usage': { step: 'vehicle', label: 'the use of the vehicle', format: labelFrom(USAGE_LABELS) },
  'vehicle.seatingCapacity': { step: 'vehicle', label: 'the seating capacity' },
  'vehicle.fitnessRequired': {
    step: 'vehicle',
    label: 'the answer about the fitness certificate',
    yes: 'the vehicle needs a fitness certificate',
    no: 'the vehicle does not need a fitness certificate',
  },
  'vehicle.permitRequired': {
    step: 'vehicle',
    label: 'the answer about the vehicle permit',
    yes: 'the vehicle needs a vehicle permit',
    no: 'the vehicle does not need a vehicle permit',
  },
  'vehicle.speedLimiterRequired': {
    step: 'vehicle',
    label: 'the answer about the speed limiter',
    yes: 'the vehicle needs a speed limiter',
    no: 'the vehicle does not need a speed limiter',
  },
  'driver.licenceClass': { step: 'driver', label: 'the licence class' },
  'driver.licenceClassKnown': {
    step: 'driver',
    label: 'the licence class',
    yes: 'the licence class is a listed one',
    no: 'the licence class is not a listed one',
  },
  'driver.licenceClassCovers': {
    step: 'driver',
    label: 'the answer about what the licence covers',
    yes: "the driver's licence covers this vehicle",
    no: "the driver's licence does not cover this vehicle",
  },
  'driver.suspended': {
    step: 'driver',
    label: 'the answer about suspension',
    yes: "the driver's licence is suspended",
    no: "the driver's licence is not suspended",
  },
  'driver.recentConviction': {
    step: 'driver',
    label: 'the answer about convictions',
    yes: 'the driver has a recent conviction',
    no: 'the driver has no recent conviction',
  },
  'driver.medicallyFit': {
    step: 'driver',
    label: 'the answer about fitness to drive',
    yes: 'the driver is fit to drive',
    no: 'the driver is not fit to drive',
  },
  'driver.knowsRoute': {
    step: 'driver',
    label: 'the answer about the route',
    yes: 'the driver knows the route',
    no: 'the driver does not know the route',
  },
  'challans.onRecord': {
    step: 'vehicle',
    label: 'the number of challans on record',
    atMost: (most) => `There can be at most ${plural(most, 'challan')} on record, even if they are paid.`,
  },
  'challans.unpaid': {
    step: 'vehicle',
    label: 'the number of unpaid challans',
    atMost: (most) =>
      most <= 0 ? 'Every unpaid challan must be paid.' : `There can be at most ${plural(most, 'unpaid challan')}.`,
  },
  'challans.unpaidAmount': {
    step: 'vehicle',
    label: 'the unpaid challan amount',
    format: (value) => `₹${String(value)}`,
  },
}

/** Rules whose conditions hold no number worth showing. */
const FIXED_TEXT: Readonly<Record<string, string>> = {
  LICENCE_NOT_COVERED: "The driver's licence must cover this vehicle.",
  LICENCE_SUSPENDED: 'A driver whose licence is suspended is not allowed.',
  DRIVER_CONVICTION: 'A driver with a recent conviction is not allowed.',
  DRIVER_UNFIT: 'The driver must be physically and mentally fit.',
  ROUTE_UNFAMILIAR: 'The driver must know the route.',
  OVER_CAPACITY: 'There are too many people for the seats in this vehicle.',
}

/** For known rules, when the conditions cannot be put into words. */
const PLAIN_TEXT: Readonly<Record<string, string>> = {
  LEAD_TIME: 'The travel date does not give enough notice.',
  TOO_FAR_AHEAD: 'The travel date is too far ahead.',
  EARLY_DEPARTURE: 'The departure time is too early.',
  LATE_RETURN: 'The return time is too late.',
  RETURN_TOO_SOON: 'The return is too soon for the drive there and back.',
  TOO_MANY_PASSENGERS: 'There are too many passengers.',
  EXCLUDED_VEHICLE: 'This type of vehicle is not allowed to carry picnic passengers.',
  UNPAID_CHALLAN: 'There are unpaid challans on this vehicle.',
  CHALLAN_COUNT: 'There are too many challans on record for this vehicle.',
  LICENCE_CLASS: "The driver's licence class does not cover this vehicle.",
  LICENCE_CLASS_CAR: "The driver's licence class does not cover a car.",
  LICENCE_CLASS_SUV_VAN: "The driver's licence class does not cover an SUV or van.",
  LICENCE_CLASS_TRAVELLER: "The driver's licence class does not cover a traveller.",
  LICENCE_CLASS_BUS: "The driver's licence class does not cover a bus.",
  DEPARTURE_PASSED: 'The departure time has already passed.',
}

const own = <T>(table: Readonly<Record<string, T>>, key: string): T | null =>
  Object.hasOwn(table, key) ? (table[key] ?? null) : null

/** The operator and what it applies to, from an object with one key. */
function operation(value: unknown): [operator: string, operand: unknown] | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const entries: [string, unknown][] = Object.entries(value)
  const [only] = entries
  return entries.length === 1 && only !== undefined ? only : null
}

function factName(value: unknown): string | null {
  const found = operation(value)
  return found !== null && found[0] === 'var' && typeof found[1] === 'string' ? found[1] : null
}

function isComparisonOperator(value: string): value is Operator {
  return ['==', '!=', '<', '<=', '>', '>=', 'in'].includes(value)
}

function parsePart(value: unknown): Comparison | null {
  const found = operation(value)
  if (found === null) return null
  const [operator, operand] = found
  if (operator === '!') {
    const wrapped: unknown[] = Array.isArray(operand) ? operand : [operand]
    const inner = wrapped.length === 1 ? parsePart(wrapped[0]) : null
    return inner?.operator === 'in' ? { ...inner, operator: '!in' } : null
  }
  if (!isComparisonOperator(operator) || !Array.isArray(operand) || operand.length !== 2) return null
  const [left, right] = operand as [unknown, unknown]
  const fact = factName(left)
  if (fact === null || (operator === 'in' && !Array.isArray(right))) return null
  return { fact, operator, value: right, other: factName(right) }
}

/** The comparisons that all hold, or null when any part is not understood. */
function parse(conditions: unknown): Comparison[] | null {
  const found = operation(conditions)
  if (found !== null && found[0] === 'and') {
    if (!Array.isArray(found[1]) || found[1].length === 0) return null
    const parts = found[1].map(parse)
    return parts.some((part) => part === null) ? null : parts.flatMap((part) => part ?? [])
  }
  const part = parsePart(conditions)
  return part === null ? null : [part]
}

const sentence = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`

/** The lowest or highest whole number a rule allows, given the comparison that it blocks. */
function allowed({ operator, value }: Comparison): { atLeast: number } | { atMost: number } | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  switch (operator) {
    case '<':
      return { atLeast: Math.ceil(value) }
    case '<=':
      return { atLeast: Math.floor(value) + 1 }
    case '>':
      return { atMost: Math.floor(value) }
    case '>=':
      return { atMost: Math.ceil(value) - 1 }
    default:
      return null
  }
}

const IS: Record<Operator, string> = {
  '==': 'is',
  '!=': 'is not',
  '<': 'is less than',
  '<=': 'is at most',
  '>': 'is more than',
  '>=': 'is at least',
  in: 'is one of',
  '!in': 'is not one of',
}

/** What a comparison says about the application, as in "the type of vehicle is Bus". */
function stateOf({ fact, operator, value, other }: Comparison): string | null {
  const known = own(FACTS, fact)
  if (known === null) return null
  if (other !== null) {
    const otherFact = own(FACTS, other)
    return otherFact === null ? null : `${known.label} ${IS[operator]} ${otherFact.label}`
  }
  if (known.yes !== undefined && known.no !== undefined) {
    if (typeof value !== 'boolean' || (operator !== '==' && operator !== '!=')) return null
    return value === (operator === '==') ? known.yes : known.no
  }
  const format = known.format ?? String
  const list: unknown[] = Array.isArray(value) ? value : [value]
  if (!list.every((item) => typeof item === 'string' || typeof item === 'number')) return null
  return `${known.label} ${IS[operator]} ${list.map((item) => format(item)).join(', ')}`
}

/** What a rule with one comparison asks for. */
function requirementOf(comparison: Comparison): string | null {
  const fact = own(FACTS, comparison.fact)
  const bound = allowed(comparison)
  if (fact === null || bound === null) return null
  const format = fact.format ?? String
  return 'atLeast' in bound
    ? (fact.atLeast?.(bound.atLeast) ?? sentence(`${fact.label} must be at least ${format(bound.atLeast)}`))
    : (fact.atMost?.(bound.atMost) ?? sentence(`${fact.label} must be at most ${format(bound.atMost)}`))
}

/** The classes a rule asks for on one type of vehicle, such as "For a car, ...". */
function licenceClassText(parts: Comparison[]): string | null {
  const category = parts.find((part) => part.fact === 'vehicle.category' && part.operator === '==')?.value
  const classes = parts.find((part) => part.fact === 'driver.licenceClass' && part.operator === '!in')?.value
  const others = parts.filter(
    (part) => !['vehicle.category', 'driver.licenceClass', 'driver.licenceClassKnown'].includes(part.fact),
  )
  if (typeof category !== 'string' || !Array.isArray(classes) || others.length > 0) return null
  const vehicle = own<string>(CATEGORY_IN_WORDS, category)
  return vehicle === null ? null : `For ${vehicle}, the driver's licence class must be one of: ${classes.join(', ')}.`
}

function conditionsText(parts: Comparison[]): string | null {
  const [only] = parts
  if (parts.length === 1 && only !== undefined) {
    const requirement = requirementOf(only)
    if (requirement !== null) return requirement
    if (only.fact === 'vehicle.category' && only.operator === 'in') {
      const list = stateOf(only)
      if (list !== null) return `These types of vehicle are not allowed: ${list.slice(list.indexOf('one of ') + 7).toLowerCase()}.`
    }
    const state = stateOf(only)
    return state === null ? null : `Not allowed: ${state}.`
  }
  const states = parts.map(stateOf)
  return states.some((state) => state === null) ? null : `Not allowed together: ${states.join('; and ')}.`
}

/** The sentence for a failure that came without a message. */
export function districtRuleText({ code, outcome, conditions }: RuleFailure): string {
  const fallback = `Your application does not meet a district rule (${code}).`
  // Only a rule that blocks says what is not allowed; the server reports no other kind today.
  if (outcome !== 'BLOCK' && outcome !== 'WARN') return `A district rule applies to your application (${code}).`
  const fixed = own(FIXED_TEXT, code)
  if (fixed !== null) return fixed
  const parts = parse(conditions)
  const words = parts === null ? null : (licenceClassText(parts) ?? conditionsText(parts))
  return words ?? own(PLAIN_TEXT, code) ?? fallback
}

/** The steps that hold the facts a rule tests, in the order they appear in it. */
export function stepsInConditions(conditions: unknown): DetailStep[] {
  const steps = new Set<DetailStep>()
  for (const { fact, other } of parse(conditions) ?? []) {
    for (const name of [fact, other]) {
      const step = name === null ? undefined : own(FACTS, name)?.step
      if (step !== undefined) steps.add(step)
    }
  }
  return [...steps]
}
