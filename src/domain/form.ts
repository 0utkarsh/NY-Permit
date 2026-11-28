// Form state for a picnic application, and the checks that hold a step back: what is still
// missing, and answers that break the rules in validation.ts. Early warnings about the permit
// rules are in checks.ts.
import type { PicnicDetails, PicnicPlace, VehicleCategory, VehicleUsage } from '../api/types.ts'
import { travelWindow } from './district.ts'
import {
  asksCover,
  LICENCE_MISMATCH,
  licenceFields,
  licenceRules,
  licenceValue,
  mappedCover,
  OTHER_LICENCE,
  type LicenceRules,
} from './licence.ts'
import { validPlace } from './places.ts'
import {
  challanCountProblem,
  clockProblem,
  districtProblem,
  leaderListedProblem,
  licenceClassProblem,
  licenceNumberProblem,
  mobileProblem,
  named,
  normaliseLicence,
  normaliseMobile,
  normaliseRegistration,
  normaliseText,
  ownerNameProblem,
  personNameProblem,
  placeProblem,
  registrationProblem,
  returnTimeProblem,
  routeProblem,
  seatingCapacityProblem,
  travelDateProblem,
  unpaidAmountProblem,
  unpaidChallansProblem,
  type TravelWindow,
} from './validation.ts'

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
  startLocation: PicnicPlace | null
  spotLocation: PicnicPlace | null
}

export type DetailStep = 'trip' | 'vehicle' | 'driver' | 'passengers'

export const DETAIL_STEPS: readonly DetailStep[] = ['trip', 'vehicle', 'driver', 'passengers']

export interface FieldError {
  field: string
  message: string
}

const DRIVE_MINUTES_PATTERN = /^\d{1,9}$/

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
    startLocation: null,
    spotLocation: null,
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
    startLocation: validPlace(details.startLocation),
    spotLocation: validPlace(details.spotLocation),
  }
}

type Check = [field: string, problem: string | null]
type FieldCheck = (value: string) => string | null

const text = (value: string, message: string) => (value.trim() === '' ? message : null)
const filled = (value: string, missing: string, problem: FieldCheck) =>
  normaliseText(value) === '' ? missing : problem(value)
const optional = (value: string, problem: FieldCheck) => (normaliseText(value) === '' ? null : problem(value))
const labelled =
  (name: string, problem: FieldCheck): FieldCheck =>
  (value) =>
    named(name, problem(value))
const choice = (question: string, value: YesNo) => (value === null ? named(question, 'Choose yes or no.') : null)

/** Each row's own problem, with the missing leader right after the first row's. */
function passengerChecks(form: FormState): Check[] {
  return form.passengerNames.flatMap((name, index): Check[] => {
    const row = String(index + 1)
    const field = `passengerNames.${String(index)}`
    const missing = `Enter a name for passenger ${row}, or remove the row.`
    const own: Check = [field, filled(name, missing, labelled(`Passenger ${row}`, personNameProblem))]
    return index === 0 ? [own, [field, leaderListedProblem(form.leaderName, form.passengerNames)]] : [own]
  })
}

const CHECKS: Record<DetailStep, (form: FormState, dates: TravelWindow, licence: LicenceRules) => Check[]> = {
  trip: (form, dates) => [
    ['leaderName', filled(form.leaderName, "Enter the group leader's name.", personNameProblem)],
    ['travelDate', travelDateProblem(form.travelDate, dates)],
    ['departureTime', filled(form.departureTime, 'Enter the departure time.', labelled('Departure time', clockProblem))],
    [
      'returnTime',
      filled(
        form.returnTime,
        'Enter the return time.',
        (value) => named('Return time', clockProblem(value)) ?? returnTimeProblem(value, form.departureTime),
      ),
    ],
    [
      'driveMinutes',
      DRIVE_MINUTES_PATTERN.test(form.driveMinutes.trim()) ? null : 'Choose how long the drive takes, one way.',
    ],
    ['startPoint', filled(form.startPoint, 'Enter the starting point.', labelled('Starting point', placeProblem))],
    ['destinationDistrict', filled(form.destinationDistrict, 'Enter the destination district.', districtProblem)],
    ['spot', filled(form.spot, 'Enter the picnic spot.', labelled('Picnic spot', placeProblem))],
    ['routeOut', filled(form.routeOut, 'Describe the route to the spot.', labelled('Route to the spot', routeProblem))],
    ['routeBack', filled(form.routeBack, 'Describe the return route.', labelled('Return route', routeProblem))],
  ],
  vehicle: ({ vehicle, challans }) => [
    ['vehicle.registrationNo', filled(vehicle.registrationNo, 'Enter the registration number.', registrationProblem)],
    ['vehicle.category', text(vehicle.category, 'Choose the type of vehicle.')],
    ['vehicle.usage', text(vehicle.usage, 'Choose how the vehicle is used.')],
    [
      'vehicle.seatingCapacity',
      filled(vehicle.seatingCapacity, 'Enter the number of seats, in digits.', seatingCapacityProblem),
    ],
    ['vehicle.ownerName', filled(vehicle.ownerName, "Enter the owner's name.", ownerNameProblem)],
    ['vehicle.ownerMobileNumber', mobileProblem(vehicle.ownerMobileNumber)],
    ['vehicle.fitnessRequired', choice('Fitness certificate', vehicle.fitnessRequired)],
    ['vehicle.permitRequired', choice('Vehicle permit', vehicle.permitRequired)],
    ['vehicle.speedLimiterRequired', choice('Speed limiter', vehicle.speedLimiterRequired)],
    [
      'challans.onRecord',
      filled(
        challans.onRecord,
        'Enter the challans on record (0 if none).',
        labelled('Challans on record', challanCountProblem),
      ),
    ],
    [
      'challans.unpaid',
      filled(
        challans.unpaid,
        'Enter the unpaid challans (0 if none).',
        (value) =>
          named('Unpaid challans', challanCountProblem(value)) ?? unpaidChallansProblem(value, challans.onRecord),
      ),
    ],
    [
      'challans.unpaidAmount',
      filled(challans.unpaidAmount, 'Enter the unpaid amount in whole rupees (0 if none).', (value) =>
        unpaidAmountProblem(value, challans.unpaid),
      ),
    ],
  ],
  driver: ({ driver, vehicle }, { today }, licence) => [
    ['driver.name', filled(driver.name, "Enter the driver's name.", personNameProblem)],
    ['driver.mobileNumber', mobileProblem(driver.mobileNumber)],
    [
      'driver.licenceNo',
      filled(driver.licenceNo, 'Enter the driving licence number.', (value) => licenceNumberProblem(value, today)),
    ],
    [
      'driver.licenceClass',
      text(driver.licenceClass, 'Choose the licence class.') ??
        (mappedCover(licence, vehicle.category, licenceValue(driver.licenceClass, driver.licenceClassOther)) === false
          ? LICENCE_MISMATCH
          : null),
    ],
    [
      'driver.licenceClassOther',
      driver.licenceClass === OTHER_LICENCE
        ? filled(driver.licenceClassOther, 'Type the licence class as written on the licence.', licenceClassProblem)
        : null,
    ],
    [
      'driver.licenceClassCovers',
      asksCover(licence, vehicle.category, driver.licenceClass, driver.licenceClassOther)
        ? choice('Licence covers this vehicle', driver.licenceClassCovers)
        : null,
    ],
    ['driver.suspended', choice('Licence suspended', driver.suspended)],
    ['driver.recentConviction', choice('Conviction in the last three years', driver.recentConviction)],
    ['driver.medicallyFit', choice('Fit to drive', driver.medicallyFit)],
    ['driver.knowsRoute', choice('Knows the route', driver.knowsRoute)],
  ],
  passengers: (form) => [
    ...passengerChecks(form),
    ['addPassenger', form.passengerNames.length === 0 ? 'Add at least one passenger.' : null],
    ['seats', null],
    ['handymanName', optional(form.handymanName, labelled('Handyman', personNameProblem))],
  ],
}

export function validateStep(
  step: DetailStep,
  form: FormState,
  dates = travelWindow(null),
  licence = licenceRules(null),
): FieldError[] {
  return CHECKS[step](form, dates, licence).flatMap(([field, message]) =>
    message === null ? [] : [{ field, message }],
  )
}

/**
 * Everything that keeps the step from being left, in the order of the page: answers that are
 * missing, badly formed or do not agree, and the early rule warnings. A field's own problem
 * has to be fixed first, so its warning is listed only once the answer is well formed.
 */
export function stepProblems(
  step: DetailStep,
  form: FormState,
  warnings: FieldError[],
  dates = travelWindow(null),
  licence = licenceRules(null),
): FieldError[] {
  const checks = CHECKS[step](form, dates, licence)
  const flagged = new Set(checks.flatMap(([field, problem]) => (problem === null ? [] : [field])))
  const byField = new Map(
    warnings.filter((warning) => !flagged.has(warning.field)).map((warning) => [warning.field, warning.message]),
  )
  const listed = checks.flatMap(([field, problem]) => {
    const message = problem ?? byField.get(field) ?? null
    byField.delete(field)
    return message === null ? [] : [{ field, message }]
  })
  return [...listed, ...Array.from(byField, ([field, message]) => ({ field, message }))]
}

const ROW_FIELD = /^passengerNames\.(\d+)$/

/** The field names without the passenger rows from `from` on, which moved when a row was added or removed. */
export function withoutRowsFrom(fields: Iterable<string>, from: number): string[] {
  return Array.from(fields).filter((field) => {
    const row = ROW_FIELD.exec(field)?.[1]
    return row === undefined || Number(row) < from
  })
}

/** The API request details, normalised as they are saved, or null while any step is incomplete. */
export function toDetails(
  form: FormState,
  dates = travelWindow(null),
  licence = licenceRules(null),
): PicnicDetails | null {
  if (DETAIL_STEPS.some((step) => validateStep(step, form, dates, licence).length > 0)) return null

  const { vehicle, challans, driver } = form
  if (vehicle.category === '' || vehicle.usage === '') return null
  const licenceClass = licenceValue(driver.licenceClass, driver.licenceClassOther)
  const covers = mappedCover(licence, vehicle.category, licenceClass) ?? driver.licenceClassCovers
  if (
    vehicle.fitnessRequired === null ||
    vehicle.permitRequired === null ||
    vehicle.speedLimiterRequired === null ||
    covers === null ||
    driver.suspended === null ||
    driver.recentConviction === null ||
    driver.medicallyFit === null ||
    driver.knowsRoute === null
  ) {
    return null
  }

  const handyman = normaliseText(form.handymanName)
  return {
    leaderName: normaliseText(form.leaderName),
    travelDate: form.travelDate,
    departureTime: form.departureTime,
    returnTime: form.returnTime,
    startPoint: normaliseText(form.startPoint),
    destinationDistrict: normaliseText(form.destinationDistrict),
    spot: normaliseText(form.spot),
    routeOut: normaliseText(form.routeOut),
    routeBack: normaliseText(form.routeBack),
    driveMinutes: Number(form.driveMinutes.trim()),
    vehicle: {
      registrationNo: normaliseRegistration(vehicle.registrationNo),
      category: vehicle.category,
      usage: vehicle.usage,
      seatingCapacity: Number(normaliseText(vehicle.seatingCapacity)),
      ownerName: normaliseText(vehicle.ownerName),
      ownerMobileNumber: normaliseMobile(vehicle.ownerMobileNumber),
      fitnessRequired: vehicle.fitnessRequired,
      permitRequired: vehicle.permitRequired,
      speedLimiterRequired: vehicle.speedLimiterRequired,
    },
    challans: {
      onRecord: Number(normaliseText(challans.onRecord)),
      unpaid: Number(normaliseText(challans.unpaid)),
      unpaidAmount: Number(normaliseText(challans.unpaidAmount)),
    },
    driver: {
      name: normaliseText(driver.name),
      mobileNumber: normaliseMobile(driver.mobileNumber),
      licenceNo: normaliseLicence(driver.licenceNo),
      licenceClass,
      licenceClassCovers: covers,
      suspended: driver.suspended,
      recentConviction: driver.recentConviction,
      medicallyFit: driver.medicallyFit,
      knowsRoute: driver.knowsRoute,
    },
    handymanName: handyman === '' ? null : handyman,
    passengerNames: form.passengerNames.map(normaliseText),
    startLocation: form.startLocation,
    spotLocation: form.spotLocation,
  }
}
