// Words for a district rule's finding, which comes with its code and conditions but no message.
import type { RuleFailure, VehicleCategory } from '../api/types.ts'
import { CATEGORY_LABELS } from './labels.ts'

interface Comparison {
  operator: string
  fact: string
  value: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The comparisons in a rule's conditions: one comparison, an "and" of them, or "!" around "in". */
export function comparisonsOf(conditions: unknown): Comparison[] {
  if (!isRecord(conditions)) return []
  const entry = Object.entries(conditions)[0]
  if (entry === undefined || !Array.isArray(entry[1])) return []
  const [operator, args] = entry as [string, unknown[]]
  if (operator === 'and') return args.flatMap(comparisonsOf)
  if (operator === '!') return comparisonsOf(args[0]).map((found) => ({ ...found, operator: `!${found.operator}` }))
  const left = args[0]
  return isRecord(left) && typeof left.var === 'string' ? [{ operator, fact: left.var, value: args[1] }] : []
}

export function numberFor(conditions: unknown, fact: string, operators?: string[]): number | null {
  const found = comparisonsOf(conditions).find(
    (item) =>
      item.fact === fact && typeof item.value === 'number' && (operators === undefined || operators.includes(item.operator)),
  )
  return found === undefined ? null : (found.value as number)
}

export function listFor(conditions: unknown, fact: string): string[] | null {
  const found = comparisonsOf(conditions).find((item) => item.fact === fact && Array.isArray(item.value))
  return found === undefined ? null : (found.value as unknown[]).map(String)
}

function textFor(conditions: unknown, fact: string): string | null {
  const found = comparisonsOf(conditions).find((item) => item.fact === fact && typeof item.value === 'string')
  return found === undefined ? null : (found.value as string)
}

export const clockOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

const categoryName = (code: string): string =>
  Object.hasOwn(CATEGORY_LABELS, code) ? CATEGORY_LABELS[code as VehicleCategory] : code

function joined(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

type Wording = (conditions: unknown) => string

const WORDS: Record<string, Wording> = {
  LEAD_TIME: (c) => {
    const days = numberFor(c, 'trip.daysAhead')
    return days === null ? 'The travel date is too soon.' : `Apply at least ${String(days)} days before the travel date.`
  },
  TOO_FAR_AHEAD: (c) => {
    const months = numberFor(c, 'trip.monthsAhead')
    return months === null
      ? 'The travel date is too far ahead.'
      : `The travel date can be at most ${String(months)} months ahead.`
  },
  EARLY_DEPARTURE: (c) => {
    const earliest = numberFor(c, 'trip.departureMinutes')
    return earliest === null ? 'The departure time is too early.' : `Leave at ${clockOf(earliest)} or later.`
  },
  LATE_RETURN: (c) => {
    const latest = numberFor(c, 'trip.returnMinutes')
    return latest === null ? 'The return time is too late.' : `The group must be home by ${clockOf(latest)}.`
  },
  RETURN_TOO_SOON: () => 'The return time leaves no time at the picnic spot after driving there and back.',
  TOO_MANY_PASSENGERS: (c) => {
    const most = numberFor(c, 'group.passengers')
    return most === null ? 'Too many passengers for one permit.' : `At most ${String(most)} passengers can travel on one permit.`
  },
  EXCLUDED_VEHICLE: (c) => {
    const excluded = listFor(c, 'vehicle.category')
    return excluded === null
      ? 'This type of vehicle cannot carry picnic passengers.'
      : `${capitalised(joined(excluded.map((code) => categoryName(code).toLowerCase())))} cannot carry picnic passengers.`
  },
  OVER_CAPACITY: () => 'The passengers, the driver and any handyman are more than the registered seats.',
  UNPAID_CHALLAN: () => 'All unpaid challans must be paid first.',
  CHALLAN_COUNT: (c) => {
    const most = numberFor(c, 'challans.onRecord')
    return most === null
      ? 'The vehicle has too many challans on record.'
      : `The vehicle has ${String(most)} or more challans on record, paid or unpaid.`
  },
  LICENCE_NOT_COVERED: () => "The driver's licence does not cover this vehicle.",
  LICENCE_SUSPENDED: () => 'The driving licence is suspended.',
  DRIVER_CONVICTION: () => 'The driver has a drink-driving or dangerous-driving conviction in the last three years.',
  DRIVER_UNFIT: () => 'The driver must be physically and mentally fit to drive.',
  ROUTE_UNFAMILIAR: () => 'The driver must know the route.',
  DEPARTURE_PASSED: () => 'The departure time has passed.',
}

function licenceClassWords(conditions: unknown): string {
  const accepted = listFor(conditions, 'driver.licenceClass')
  const category = textFor(conditions, 'vehicle.category')
  const vehicle = category === null ? 'this vehicle' : `a ${categoryName(category).toLowerCase()}`
  return accepted === null
    ? `The licence class does not cover ${vehicle}.`
    : `The licence class does not cover ${vehicle}. Accepted classes: ${accepted.join(', ')}.`
}

/** What a finding means, in words: its own message when it has one, else words for its code. */
export function findingWords(failure: RuleFailure): string {
  if (typeof failure.message === 'string' && failure.message.trim() !== '') return failure.message
  if (failure.code.startsWith('LICENCE_CLASS')) return licenceClassWords(failure.conditions)
  const words = WORDS[failure.code]
  return words === undefined
    ? `This trip does not meet a district rule (${failure.code.toLowerCase().replaceAll('_', ' ')}).`
    : words(failure.conditions)
}
