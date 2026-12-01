// Form state for a picnic application, and the checks that hold a step back: what is still
// missing, and answers that break the rules in validation.ts. Early warnings about the permit
// rules are in checks.ts.
import type { Gender, PicnicDetails, PicnicPerson, PicnicPlace, VehicleCategory, VehicleUsage } from '../api/types.ts'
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
import { emptyName, fullName, nameFromSaved, toSavedName, type PersonName } from './names.ts'
import { validPlace } from './places.ts'
import {
  ageProblem,
  challanCountProblem,
  clockProblem,
  districtProblem,
  firstNameProblem,
  lastNameProblem,
  leaderListedProblem,
  licenceClassProblem,
  licenceNumberProblem,
  mobileProblem,
  named,
  normaliseLicence,
  normaliseMobile,
  normaliseRegistration,
  normaliseText,
  ownerFirstNameProblem,
  ownerLastNameProblem,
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

/** A passenger or the handyman. */
export interface PersonForm {
  name: PersonName
  age: string
  gender: Gender | ''
}

export interface FormState {
  leaderName: PersonName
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
    ownerName: PersonName
    ownerMobileNumber: string
    fitnessRequired: YesNo
    permitRequired: YesNo
    speedLimiterRequired: YesNo
  }
  challans: { onRecord: string; unpaid: string; unpaidAmount: string }
  driver: {
    name: PersonName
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
  /** Left wholly empty when no handyman is travelling. */
  handyman: PersonForm
  passengers: PersonForm[]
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

export const emptyPerson = (): PersonForm => ({ name: emptyName(), age: '', gender: '' })

/** True once anything is filled in for a handyman. */
export function handymanGiven({ name, age, gender }: PersonForm): boolean {
  return fullName(name) !== '' || normaliseText(age) !== '' || gender !== ''
}

export function emptyForm(): FormState {
  return {
    leaderName: emptyName(),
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
      ownerName: emptyName(),
      ownerMobileNumber: '',
      fitnessRequired: null,
      permitRequired: null,
      speedLimiterRequired: null,
    },
    challans: { onRecord: '', unpaid: '', unpaidAmount: '' },
    driver: {
      name: emptyName(),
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
    handyman: emptyPerson(),
    passengers: [emptyPerson()],
    startLocation: null,
    spotLocation: null,
  }
}

/** Age and gender are blank for a person saved without them, so they are asked for. */
function personForm({ firstName, lastName, age, gender }: PicnicPerson): PersonForm {
  return { name: nameFromSaved(firstName, lastName), age: age === null ? '' : String(age), gender: gender ?? '' }
}

export function formFromDetails(details: PicnicDetails): FormState {
  const { vehicle, challans, driver } = details
  return {
    leaderName: nameFromSaved(details.leaderFirstName, details.leaderLastName),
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
      ownerName: nameFromSaved(vehicle.ownerFirstName, vehicle.ownerLastName),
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
      name: nameFromSaved(driver.firstName, driver.lastName),
      mobileNumber: driver.mobileNumber,
      licenceNo: driver.licenceNo,
      ...licenceFields(driver.licenceClass),
      licenceClassCovers: driver.licenceClassCovers,
      suspended: driver.suspended,
      recentConviction: driver.recentConviction,
      medicallyFit: driver.medicallyFit,
      knowsRoute: driver.knowsRoute,
    },
    handyman: details.handyman === null ? emptyPerson() : personForm(details.handyman),
    passengers: details.passengers.map(personForm),
    startLocation: validPlace(details.startLocation),
    spotLocation: validPlace(details.spotLocation),
  }
}

type Check = [field: string, problem: string | null]
type FieldCheck = (value: string) => string | null

const text = (value: string, message: string) => (value.trim() === '' ? message : null)
const filled = (value: string, missing: string, problem: FieldCheck) =>
  normaliseText(value) === '' ? missing : problem(value)
const labelled =
  (name: string, problem: FieldCheck): FieldCheck =>
  (value) =>
    named(name, problem(value))
/** The two boxes of a name. `who` is added to messages that would repeat on the page. */
function nameChecks(
  field: string,
  { firstName, lastName }: PersonName,
  missing: { first: string; last: string },
  who?: string,
): Check[] {
  const say = (problem: FieldCheck) => (who === undefined ? problem : labelled(who, problem))
  return [
    [`${field}.firstName`, filled(firstName, missing.first, say(firstNameProblem))],
    [`${field}.lastName`, filled(lastName, missing.last, say(lastNameProblem))],
  ]
}

const missingName = (whose: string) => ({
  first: `Enter the ${whose} first name.`,
  last: `Enter the ${whose} last name.`,
})

function ageGenderChecks(field: string, { age, gender }: PersonForm, who: string): Check[] {
  return [
    [`${field}.age`, filled(age, named(who, 'Enter the age.') ?? '', labelled(who, ageProblem))],
    [`${field}.gender`, text(gender, named(who, 'Choose the gender.') ?? '')],
  ]
}

const choice = (question: string, value: YesNo) => (value === null ? named(question, 'Choose yes or no.') : null)

/** Each row's own problems, with the missing leader right after the first row's name. */
function passengerChecks(form: FormState): Check[] {
  return form.passengers.flatMap((person, index): Check[] => {
    const who = `Passenger ${String(index + 1)}`
    const field = `passengers.${String(index)}`
    const missing = {
      first: `Enter a first name for passenger ${String(index + 1)}, or remove the row.`,
      last: `Enter a last name for passenger ${String(index + 1)}.`,
    }
    const leader: Check[] =
      index === 0
        ? [
            [
              `${field}.firstName`,
              leaderListedProblem(
                fullName(form.leaderName),
                form.passengers.map((passenger) => fullName(passenger.name)),
              ),
            ],
          ]
        : []
    return [...nameChecks(field, person.name, missing, who), ...leader, ...ageGenderChecks(field, person, who)]
  })
}

function handymanChecks({ handyman }: FormState): Check[] {
  if (!handymanGiven(handyman)) return []
  const missing = {
    ...missingName("handyman's"),
    first: "Enter the handyman's first name, or clear the handyman's other answers.",
  }
  return [
    ...nameChecks('handyman', handyman.name, missing, 'Handyman'),
    ...ageGenderChecks('handyman', handyman, 'Handyman'),
  ]
}

const CHECKS: Record<DetailStep, (form: FormState, dates: TravelWindow, licence: LicenceRules) => Check[]> = {
  trip: (form, dates) => [
    ...nameChecks('leaderName', form.leaderName, missingName("group leader's")),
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
    [
      'vehicle.ownerName.firstName',
      filled(vehicle.ownerName.firstName, "Enter the owner's first name.", ownerFirstNameProblem),
    ],
    [
      'vehicle.ownerName.lastName',
      filled(vehicle.ownerName.lastName, "Enter the owner's last name.", ownerLastNameProblem),
    ],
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
    ...nameChecks('driver.name', driver.name, missingName("driver's")),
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
    ['addPassenger', form.passengers.length === 0 ? 'Add at least one passenger.' : null],
    ['seats', null],
    ...handymanChecks(form),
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

const ROW_FIELD = /^passengers\.(\d+)\./

/** The field names without the passenger rows from `from` on, which moved when a row was added or removed. */
export function withoutRowsFrom(fields: Iterable<string>, from: number): string[] {
  return Array.from(fields).filter((field) => {
    const row = ROW_FIELD.exec(field)?.[1]
    return row === undefined || Number(row) < from
  })
}

/** A person as sent, or null while the age or gender is missing. */
function toPerson({ name, age, gender }: PersonForm): PicnicPerson | null {
  if (gender === '' || ageProblem(age) !== null) return null
  return { ...toSavedName(name), age: Number(normaliseText(age)), gender }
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

  const passengers = form.passengers.map(toPerson).filter((person) => person !== null)
  const leader = toSavedName(form.leaderName)
  const owner = toSavedName(vehicle.ownerName)
  const handyman = handymanGiven(form.handyman) ? toPerson(form.handyman) : null
  return {
    leaderFirstName: leader.firstName,
    leaderLastName: leader.lastName,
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
      ownerFirstName: owner.firstName,
      ownerLastName: owner.lastName,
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
      ...toSavedName(driver.name),
      mobileNumber: normaliseMobile(driver.mobileNumber),
      licenceNo: normaliseLicence(driver.licenceNo),
      licenceClass,
      licenceClassCovers: covers,
      suspended: driver.suspended,
      recentConviction: driver.recentConviction,
      medicallyFit: driver.medicallyFit,
      knowsRoute: driver.knowsRoute,
    },
    handyman,
    passengers,
    startLocation: form.startLocation,
    spotLocation: form.spotLocation,
  }
}
