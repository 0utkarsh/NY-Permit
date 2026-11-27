// Form state for a picnic application, and the checks for "is it filled in and
// readable". Early warnings about the permit rules are in checks.ts.
import type { PicnicDetails, VehicleCategory, VehicleUsage } from '../api/types.ts'
import { licenceFields, licenceValue, OTHER_LICENCE } from './licence.ts'

export type YesNo = boolean | null

export interface FormState {
  leaderName: string
  travelDate: string
  departureTime: string
  returnTime: string
  startPoint: string
  destinationDistrict: string
  spot: string
  routeOut: string
  routeBack: string
  driveMinutes: string
  vehicle: {
    registrationNo: string
    category: VehicleCategory | ''
    usage: VehicleUsage | ''
    seatingCapacity: string
    ownerName: string
    ownerMobileNumber: string
    fitnessRequired: YesNo
    permitRequired: YesNo
    speedLimiterRequired: YesNo
  }
  challans: { onRecord: string; unpaid: string; unpaidAmount: string }
  driver: {
    name: string
    mobileNumber: string
    licenceNo: string
    /** A class code, "OTHER", or empty while nothing is chosen. */
    licenceClass: string
    /** The typed class when "OTHER" is chosen. */
    licenceClassOther: string
    licenceClassCovers: YesNo
    suspended: YesNo
    recentConviction: YesNo
    medicallyFit: YesNo
    knowsRoute: YesNo
  }
  handymanName: string
  passengerNames: string[]
}

export type DetailStep = 'trip' | 'vehicle' | 'driver' | 'passengers'

export const DETAIL_STEPS: readonly DetailStep[] = ['trip', 'vehicle', 'driver', 'passengers']

export interface FieldError {
  field: string
  message: string
}

export const MOBILE_PATTERN = /^\d{10}$/
const WHOLE_NUMBER_PATTERN = /^\d{1,9}$/
const CLOCK_PATTERN = /^\d{2}:\d{2}$/
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function emptyForm(): FormState {
  return {
    leaderName: '',
    travelDate: '',
    departureTime: '',
    returnTime: '',
    startPoint: '',
    destinationDistrict: '',
    spot: '',
    routeOut: '',
    routeBack: '',
    driveMinutes: '',
    vehicle: {
      registrationNo: '',
      category: '',
      usage: '',
      seatingCapacity: '',
      ownerName: '',
      ownerMobileNumber: '',
      fitnessRequired: null,
      permitRequired: null,
      speedLimiterRequired: null,
    },
    challans: { onRecord: '', unpaid: '', unpaidAmount: '' },
    driver: {
      name: '',
      mobileNumber: '',
      licenceNo: '',
      licenceClass: '',
      licenceClassOther: '',
      licenceClassCovers: null,
      suspended: null,
      recentConviction: null,
      medicallyFit: null,
      knowsRoute: null,
    },
    handymanName: '',
    passengerNames: [''],
  }
}

export function formFromDetails(details: PicnicDetails): FormState {
  const { vehicle, challans, driver } = details
  return {
    leaderName: details.leaderName,
    travelDate: details.travelDate,
    departureTime: details.departureTime,
    returnTime: details.returnTime,
    startPoint: details.startPoint,
    destinationDistrict: details.destinationDistrict,
    spot: details.spot,
    routeOut: details.routeOut,
    routeBack: details.routeBack,
    driveMinutes: String(details.driveMinutes),
    vehicle: {
      registrationNo: vehicle.registrationNo,
      category: vehicle.category,
      usage: vehicle.usage,
      seatingCapacity: String(vehicle.seatingCapacity),
      ownerName: vehicle.ownerName,
      ownerMobileNumber: vehicle.ownerMobileNumber,
      fitnessRequired: vehicle.fitnessRequired,
      permitRequired: vehicle.permitRequired,
      speedLimiterRequired: vehicle.speedLimiterRequired,
    },
    challans: {
      onRecord: String(challans.onRecord),
      unpaid: String(challans.unpaid),
      unpaidAmount: String(challans.unpaidAmount),
    },
    driver: {
      name: driver.name,
      mobileNumber: driver.mobileNumber,
      licenceNo: driver.licenceNo,
      ...licenceFields(driver.licenceClass),
      licenceClassCovers: driver.licenceClassCovers,
      suspended: driver.suspended,
      recentConviction: driver.recentConviction,
      medicallyFit: driver.medicallyFit,
      knowsRoute: driver.knowsRoute,
    },
    handymanName: details.handymanName ?? '',
    passengerNames: [...details.passengerNames],
  }
}

type Check = [field: string, problem: string | null]

const text = (value: string, message: string) => (value.trim() === '' ? message : null)
const pattern = (value: string, expected: RegExp, message: string) =>
  expected.test(value.trim()) ? null : message
const choice = (value: YesNo) => (value === null ? 'Choose yes or no.' : null)
const mobile = (value: string) =>
  pattern(value, MOBILE_PATTERN, 'Enter a 10-digit mobile number, digits only.')
const wholeNumber = (value: string, message: string) =>
  pattern(value, WHOLE_NUMBER_PATTERN, message)

const CHECKS: Record<DetailStep, (form: FormState) => Check[]> = {
  trip: (form) => [
    ['leaderName', text(form.leaderName, "Enter the group leader's name.")],
    ['travelDate', pattern(form.travelDate, DAY_PATTERN, 'Choose the travel date.')],
    ['departureTime', pattern(form.departureTime, CLOCK_PATTERN, 'Enter the departure time.')],
    ['returnTime', pattern(form.returnTime, CLOCK_PATTERN, 'Enter the return time.')],
    ['driveMinutes', wholeNumber(form.driveMinutes, 'Give the one-way driving time.')],
    ['startPoint', text(form.startPoint, 'Enter the starting point.')],
    ['destinationDistrict', text(form.destinationDistrict, 'Enter the destination district.')],
    ['spot', text(form.spot, 'Enter the picnic spot.')],
    ['routeOut', text(form.routeOut, 'Describe the route to the spot.')],
    ['routeBack', text(form.routeBack, 'Describe the return route.')],
  ],
  vehicle: ({ vehicle, challans }) => [
    ['vehicle.registrationNo', text(vehicle.registrationNo, 'Enter the registration number.')],
    ['vehicle.category', text(vehicle.category, 'Choose the type of vehicle.')],
    ['vehicle.usage', text(vehicle.usage, 'Choose how the vehicle is used.')],
    [
      'vehicle.seatingCapacity',
      wholeNumber(vehicle.seatingCapacity, 'Enter the number of seats, in digits.'),
    ],
    ['vehicle.ownerName', text(vehicle.ownerName, "Enter the owner's name.")],
    ['vehicle.ownerMobileNumber', mobile(vehicle.ownerMobileNumber)],
    ['vehicle.fitnessRequired', choice(vehicle.fitnessRequired)],
    ['vehicle.permitRequired', choice(vehicle.permitRequired)],
    ['vehicle.speedLimiterRequired', choice(vehicle.speedLimiterRequired)],
    ['challans.onRecord', wholeNumber(challans.onRecord, 'Enter the challans on record (0 if none).')],
    ['challans.unpaid', wholeNumber(challans.unpaid, 'Enter the unpaid challans (0 if none).')],
    [
      'challans.unpaidAmount',
      wholeNumber(challans.unpaidAmount, 'Enter the unpaid amount in whole rupees (0 if none).'),
    ],
  ],
  driver: ({ driver }) => [
    ['driver.name', text(driver.name, "Enter the driver's name.")],
    ['driver.mobileNumber', mobile(driver.mobileNumber)],
    ['driver.licenceNo', text(driver.licenceNo, 'Enter the driving licence number.')],
    ['driver.licenceClass', text(driver.licenceClass, 'Choose the licence class.')],
    [
      'driver.licenceClassOther',
      driver.licenceClass === OTHER_LICENCE
        ? text(driver.licenceClassOther, 'Type the licence class as written on the licence.')
        : null,
    ],
    ['driver.licenceClassCovers', choice(driver.licenceClassCovers)],
    ['driver.suspended', choice(driver.suspended)],
    ['driver.recentConviction', choice(driver.recentConviction)],
    ['driver.medicallyFit', choice(driver.medicallyFit)],
    ['driver.knowsRoute', choice(driver.knowsRoute)],
  ],
  passengers: (form) =>
    form.passengerNames.length === 0
      ? [['addPassenger', 'Add at least one passenger.']]
      : form.passengerNames.map((name, index) => [
          `passengerNames.${String(index)}`,
          text(name, `Enter a name for passenger ${String(index + 1)}, or remove the row.`),
        ]),
}

export function validateStep(step: DetailStep, form: FormState): FieldError[] {
  return CHECKS[step](form).flatMap(([field, message]) =>
    message === null ? [] : [{ field, message }],
  )
}

/**
 * Everything that keeps the step from being left, in the order of the page: what is not
 * filled in, and the early rule warnings. A warning replaces the plainer message.
 */
export function stepProblems(step: DetailStep, form: FormState, warnings: FieldError[]): FieldError[] {
  const byField = new Map(warnings.map((warning) => [warning.field, warning.message]))
  const listed = CHECKS[step](form).flatMap(([field, missing]) => {
    const message = byField.get(field) ?? missing
    byField.delete(field)
    return message === null ? [] : [{ field, message }]
  })
  return [...listed, ...Array.from(byField, ([field, message]) => ({ field, message }))]
}

/** The API request details, or null while any step is incomplete. */
export function toDetails(form: FormState): PicnicDetails | null {
  if (DETAIL_STEPS.some((step) => validateStep(step, form).length > 0)) return null

  const { vehicle, challans, driver } = form
  if (vehicle.category === '' || vehicle.usage === '') return null
  if (
    vehicle.fitnessRequired === null ||
    vehicle.permitRequired === null ||
    vehicle.speedLimiterRequired === null ||
    driver.licenceClassCovers === null ||
    driver.suspended === null ||
    driver.recentConviction === null ||
    driver.medicallyFit === null ||
    driver.knowsRoute === null
  ) {
    return null
  }

  const handyman = form.handymanName.trim()
  return {
    leaderName: form.leaderName.trim(),
    travelDate: form.travelDate,
    departureTime: form.departureTime,
    returnTime: form.returnTime,
    startPoint: form.startPoint.trim(),
    destinationDistrict: form.destinationDistrict.trim(),
    spot: form.spot.trim(),
    routeOut: form.routeOut.trim(),
    routeBack: form.routeBack.trim(),
    driveMinutes: Number(form.driveMinutes.trim()),
    vehicle: {
      registrationNo: vehicle.registrationNo.trim(),
      category: vehicle.category,
      usage: vehicle.usage,
      seatingCapacity: Number(vehicle.seatingCapacity.trim()),
      ownerName: vehicle.ownerName.trim(),
      ownerMobileNumber: vehicle.ownerMobileNumber.trim(),
      fitnessRequired: vehicle.fitnessRequired,
      permitRequired: vehicle.permitRequired,
      speedLimiterRequired: vehicle.speedLimiterRequired,
    },
    challans: {
      onRecord: Number(challans.onRecord.trim()),
      unpaid: Number(challans.unpaid.trim()),
      unpaidAmount: Number(challans.unpaidAmount.trim()),
    },
    driver: {
      name: driver.name.trim(),
      mobileNumber: driver.mobileNumber.trim(),
      licenceNo: driver.licenceNo.trim(),
      licenceClass: licenceValue(driver.licenceClass, driver.licenceClassOther),
      licenceClassCovers: driver.licenceClassCovers,
      suspended: driver.suspended,
      recentConviction: driver.recentConviction,
      medicallyFit: driver.medicallyFit,
      knowsRoute: driver.knowsRoute,
    },
    handymanName: handyman === '' ? null : handyman,
    passengerNames: form.passengerNames.map((name) => name.trim()),
  }
}
