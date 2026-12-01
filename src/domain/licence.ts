// The licence classes offered as choices: the district's list, narrowed to the classes that
// cover the chosen type of vehicle, with a readable label for the classes known here. The
// stored value is the class code, or the text typed under "Other". For a district class the
// district's mapping says whether it covers the vehicle; for any other class, or a type of
// vehicle with no mapping, the applicant declares it.
import type { LicenceClassesByCategory, PicnicLimits, VehicleCategory } from '../api/types.ts'
import { CATEGORY_IN_WORDS } from './labels.ts'
import { normaliseText } from './validation.ts'

const LICENCE_CLASSES = {
  LMV: 'light motor vehicle',
  'LMV-NT': 'light motor vehicle, non-transport',
  'LMV-TR': 'light motor vehicle, transport',
  TRANS: 'transport vehicle',
  MPV: 'medium passenger vehicle',
  HPMV: 'heavy passenger motor vehicle',
  HMV: 'heavy motor vehicle',
  MCWG: 'motorcycle with gear',
  MCWOG: 'motorcycle without gear',
  MGV: 'medium goods vehicle',
  HGMV: 'heavy goods motor vehicle',
  HTV: 'heavy transport vehicle',
  'PSV BUS': 'public service vehicle, bus',
} as const

type LicenceCode = keyof typeof LICENCE_CLASSES

/** Offered when the server does not send the district's list. */
const DEFAULT_LICENCE_CLASSES: readonly string[] = ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', 'MPV', 'HPMV', 'HMV', 'PSV BUS']

/** Used when the server does not send the district's mapping. */
export const DEFAULT_LICENCE_CLASSES_BY_CATEGORY: Readonly<LicenceClassesByCategory> = {
  CAR: ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS'],
  SUV_VAN: ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS'],
  TRAVELLER: ['LMV-TR', 'TRANS', 'MPV', 'PSV BUS'],
  BUS: ['TRANS', 'HPMV', 'HMV', 'PSV BUS'],
}

export const OTHER_LICENCE = 'OTHER'

export const LICENCE_MISMATCH = 'This licence class does not cover the vehicle you chose. Choose another class.'

export interface LicenceChoice {
  value: string
  label: string
}

export interface LicenceRules {
  /** The district's classes, in its order. */
  classes: readonly string[]
  /** The classes that cover each type of vehicle. A type left out has no mapping. */
  byCategory: Readonly<LicenceClassesByCategory>
}

function isLicenceCode(value: string): value is LicenceCode {
  return Object.hasOwn(LICENCE_CLASSES, value)
}

const distinctClasses = (codes: readonly string[]) =>
  [...new Set(codes.map(normaliseText))].filter((code) => code !== '' && code !== OTHER_LICENCE)

/** The district's classes and mapping, or the defaults for what the server does not send. */
export function licenceRules(
  limits: Pick<PicnicLimits, 'licenceClasses' | 'licenceClassesByCategory'> | null,
): LicenceRules {
  const listed = distinctClasses(limits?.licenceClasses ?? [])
  return {
    classes: listed.length === 0 ? DEFAULT_LICENCE_CLASSES : listed,
    byCategory: limits?.licenceClassesByCategory ?? DEFAULT_LICENCE_CLASSES_BY_CATEGORY,
  }
}

export function licenceLabel(code: string): string {
  return isLicenceCode(code) ? `${code} - ${LICENCE_CLASSES[code]}` : code
}

/** The district's classes that cover the type of vehicle, in the district's order, or null when it has no mapping. */
export function coveringClasses(rules: LicenceRules, category: VehicleCategory | ''): readonly string[] | null {
  const mapped = category === '' ? undefined : rules.byCategory[category]
  if (mapped === undefined) return null
  const covering = new Set(mapped.map(normaliseText))
  return rules.classes.filter((code) => covering.has(code))
}

/**
 * The classes that cover the vehicle, or all the district's classes while that is not known,
 * then the chosen class if they leave it out, then "Other".
 */
export function licenceChoices(rules: LicenceRules, category: VehicleCategory | '', chosen = ''): LicenceChoice[] {
  const listed = coveringClasses(rules, category) ?? rules.classes
  const kept = chosen === '' || chosen === OTHER_LICENCE || listed.includes(chosen) ? [] : [chosen]
  return [
    ...[...listed, ...kept].map((code) => ({ value: code, label: licenceLabel(code) })),
    { value: OTHER_LICENCE, label: 'Other (type it as on the licence)' },
  ]
}

/** The hint for the class list, which says when it is narrowed to the type of vehicle. */
export function licenceClassHint(rules: LicenceRules, category: VehicleCategory | ''): string {
  return category === '' || coveringClasses(rules, category) === null
    ? 'As printed on the licence.'
    : `As printed on the licence. Only the classes that cover ${CATEGORY_IN_WORDS[category]} are listed.`
}

/** How a stored licence class is shown in the form. */
export function licenceFields(stored: string): { licenceClass: string; licenceClassOther: string } {
  if (stored === '' || isLicenceCode(stored)) return { licenceClass: stored, licenceClassOther: '' }
  return { licenceClass: OTHER_LICENCE, licenceClassOther: stored }
}

/** The value to store for what the form holds. */
export function licenceValue(licenceClass: string, licenceClassOther: string): string {
  return licenceClass === OTHER_LICENCE ? normaliseText(licenceClassOther) : licenceClass
}

/** A class typed under "Other" that the district does list is shown as that class. */
export function shownLicenceClass(rules: LicenceRules, licenceClass: string, licenceClassOther: string): string {
  if (licenceClass !== OTHER_LICENCE) return licenceClass
  const typed = normaliseText(licenceClassOther)
  return typed !== '' && rules.classes.includes(typed) ? typed : licenceClass
}

/**
 * Whether a stored class covers the vehicle by the district's mapping, or null when the
 * applicant's answer decides: a class the district does not list, or a type with no mapping.
 */
export function mappedCover(rules: LicenceRules, category: VehicleCategory | '', stored: string): boolean | null {
  const covering = coveringClasses(rules, category)
  const code = normaliseText(stored)
  if (covering === null || !rules.classes.includes(code)) return null
  return covering.includes(code)
}

/** True when the applicant is asked whether the licence class covers the vehicle. */
export function asksCover(
  rules: LicenceRules,
  category: VehicleCategory | '',
  licenceClass: string,
  licenceClassOther: string,
): boolean {
  return licenceClass !== '' && mappedCover(rules, category, licenceValue(licenceClass, licenceClassOther)) === null
}
