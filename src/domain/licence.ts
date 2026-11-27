// The licence classes offered as choices. The stored value is the class code, or the
// text typed under "Other". Whether a class covers the vehicle is not worked out here:
// the applicant declares it.

const LICENCE_CLASSES = {
  LMV: 'light motor vehicle',
  'LMV-NT': 'light motor vehicle, non-transport',
  'LMV-TR': 'light motor vehicle, transport',
  TRANS: 'transport vehicle',
  MPV: 'medium passenger vehicle',
  HPMV: 'heavy passenger motor vehicle',
  HMV: 'heavy motor vehicle',
} as const

type LicenceCode = keyof typeof LICENCE_CLASSES

export const OTHER_LICENCE = 'OTHER'

export const LICENCE_CHOICES: { value: string; label: string }[] = [
  ...Object.entries(LICENCE_CLASSES).map(([code, description]) => ({
    value: code,
    label: `${code} - ${description}`,
  })),
  { value: OTHER_LICENCE, label: 'Other (type it as on the licence)' },
]

function isLicenceCode(value: string): value is LicenceCode {
  return Object.hasOwn(LICENCE_CLASSES, value)
}

/** How a stored licence class is shown in the form. */
export function licenceFields(stored: string): { licenceClass: string; licenceClassOther: string } {
  if (stored === '' || isLicenceCode(stored)) return { licenceClass: stored, licenceClassOther: '' }
  return { licenceClass: OTHER_LICENCE, licenceClassOther: stored }
}

/** The value to store for what the form holds. */
export function licenceValue(licenceClass: string, licenceClassOther: string): string {
  return licenceClass === OTHER_LICENCE ? licenceClassOther.trim() : licenceClass
}
