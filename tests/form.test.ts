import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PicnicDetails } from '../src/api/types.ts'
import { travelWindow } from '../src/domain/district.ts'
import { formatDay, formatInstant } from '../src/domain/format.ts'
import {
  emptyForm,
  formFromDetails,
  stepProblems,
  toDetails,
  validateStep,
  withoutRowsFrom,
  type DetailStep,
  type FormState,
} from '../src/domain/form.ts'
import { LICENCE_MISMATCH, licenceRules, OTHER_LICENCE } from '../src/domain/licence.ts'
import { MESSAGES } from '../src/domain/validation.ts'

const DATES = travelWindow(null, '2026-11-28')

// Fake values: every number is built from repeated digits, typed the way people type them.
function completeForm(): FormState {
  return {
    ...emptyForm(),
    leaderName: '  Fake  Leader ',
    travelDate: '2027-01-10',
    departureTime: '07:30',
    returnTime: '15:00',
    startPoint: 'Fake start',
    destinationDistrict: 'Fake district',
    spot: 'Fake spot',
    routeOut: 'Fake route out',
    routeBack: 'Fake route back',
    driveMinutes: '40',
    vehicle: {
      registrationNo: 'xx 00 xx-0000',
      category: 'SUV_VAN',
      usage: 'HIRED',
      seatingCapacity: '7',
      ownerName: 'Fake Owner',
      ownerMobileNumber: '+91 99999 99999',
      fitnessRequired: true,
      permitRequired: false,
      speedLimiterRequired: false,
    },
    challans: { onRecord: '0', unpaid: '0', unpaidAmount: '0' },
    driver: {
      name: 'Fake Driver',
      mobileNumber: `0${'6'.repeat(10)}`,
      licenceNo: 'xx00 2000 0000000',
      licenceClass: 'LMV',
      licenceClassOther: '',
      licenceClassCovers: true,
      suspended: false,
      recentConviction: false,
      medicallyFit: true,
      knowsRoute: true,
    },
    handymanName: '   ',
    passengerNames: ['Fake Leader', ' Fake Passenger '],
  }
}

const problemsOn = (step: DetailStep, form: FormState) =>
  Object.fromEntries(validateStep(step, form, DATES).map((error) => [error.field, error.message]))

test('complete input becomes request details with numbers, normalised text and no handyman', () => {
  const details = toDetails(completeForm(), DATES)
  assert.ok(details)
  assert.equal(details.leaderName, 'Fake Leader')
  assert.equal(details.driveMinutes, 40)
  assert.equal(details.vehicle.seatingCapacity, 7)
  assert.equal(details.vehicle.registrationNo, 'XX00XX0000')
  assert.equal(details.vehicle.ownerMobileNumber, '9999999999')
  assert.equal(details.driver.mobileNumber, '6666666666')
  assert.equal(details.driver.licenceNo, 'XX0020000000000')
  assert.deepEqual(details.challans, { onRecord: 0, unpaid: 0, unpaidAmount: 0 })
  assert.equal(details.handymanName, null)
  assert.deepEqual(details.passengerNames, ['Fake Leader', 'Fake Passenger'])
  assert.equal(details.driver.suspended, false)
})

test('a saved draft survives a round trip through the form', () => {
  const details = toDetails(completeForm(), DATES)
  assert.ok(details)
  assert.deepEqual(toDetails(formFromDetails(details), DATES), details)
})

test('pins on the map are saved and loaded with the draft', () => {
  const form = completeForm()
  form.startLocation = { lat: 26.1495, lon: 91.7863 }
  const details = toDetails(form, DATES)
  assert.ok(details)
  assert.deepEqual(details.startLocation, { lat: 26.1495, lon: 91.7863 })
  assert.equal(details.spotLocation, null)
  const reloaded = formFromDetails(details)
  assert.deepEqual(reloaded.startLocation, { lat: 26.1495, lon: 91.7863 })
  assert.equal(reloaded.spotLocation, null)
  assert.deepEqual(toDetails(reloaded, DATES), details)
})

test('without pins the request says null, and details from an older server load without them', () => {
  const details = toDetails(completeForm(), DATES)
  assert.ok(details)
  assert.equal(details.startLocation, null)
  assert.equal(details.spotLocation, null)
  const older: PicnicDetails = { ...details }
  delete older.startLocation
  delete older.spotLocation
  assert.ok(!('startLocation' in older))
  const form = formFromDetails(older)
  assert.equal(form.startLocation, null)
  assert.equal(form.spotLocation, null)
  assert.deepEqual(toDetails(form, DATES), details)
})

test('a stored point that is not a usable position is dropped', () => {
  const details = toDetails(completeForm(), DATES)
  assert.ok(details)
  const form = formFromDetails({ ...details, spotLocation: { lat: Number.NaN, lon: 200 } })
  assert.equal(form.spotLocation, null)
})

test('an empty form preselects no declaration and no count', () => {
  const empty = emptyForm()
  assert.equal(toDetails(empty), null)
  assert.equal(empty.startLocation, null)
  assert.equal(empty.spotLocation, null)
  const vehicle = validateStep('vehicle', empty).map((error) => error.field)
  assert.ok(vehicle.includes('vehicle.fitnessRequired'))
  assert.ok(vehicle.includes('challans.unpaid'))
  assert.equal(validateStep('driver', empty).length, 8)
})

test('filling in the request does not itself apply permit rules', () => {
  const breaksRules = completeForm()
  breaksRules.departureTime = '05:00'
  breaksRules.returnTime = '23:00'
  breaksRules.driveMinutes = '200'
  breaksRules.vehicle.category = 'TRACTOR'
  breaksRules.vehicle.seatingCapacity = '1'
  breaksRules.challans = { onRecord: '9', unpaid: '9', unpaidAmount: '500' }
  breaksRules.driver.suspended = true
  assert.ok(toDetails(breaksRules, DATES))
})

test('badly formed numbers and blank passenger rows are pointed out', () => {
  const form = completeForm()
  form.vehicle.ownerMobileNumber = '12345'
  form.challans.unpaidAmount = '12.5'
  form.passengerNames = ['Fake Leader', ' ']
  assert.deepEqual(
    validateStep('vehicle', form, DATES).map((error) => error.field),
    ['vehicle.ownerMobileNumber', 'challans.unpaidAmount'],
  )
  assert.deepEqual(
    validateStep('passengers', form, DATES).map((error) => error.field),
    ['passengerNames.1'],
  )
  form.passengerNames = []
  assert.equal(validateStep('passengers', form, DATES)[0]?.field, 'addPassenger')
})

test('an empty answer is asked for first; a badly formed one is then described', () => {
  const form = completeForm()
  form.leaderName = ' '
  assert.equal(problemsOn('trip', form).leaderName, "Enter the group leader's name.")
  form.leaderName = 'A'
  assert.equal(problemsOn('trip', form).leaderName, MESSAGES.personName)
  form.leaderName = 'অনন্যা দাস'
  form.passengerNames = ['অনন্যা দাস']
  assert.deepEqual(problemsOn('trip', form), {})
  assert.deepEqual(problemsOn('passengers', form), {})
})

test('impossible and far-off dates, and a return before the departure, block the trip step', () => {
  const form = completeForm()
  form.travelDate = '2026-02-30'
  assert.equal(problemsOn('trip', form).travelDate, MESSAGES.travelDate)
  form.travelDate = '2027-05-28'
  assert.equal(problemsOn('trip', form).travelDate, undefined)
  form.travelDate = '2027-05-29'
  assert.equal(problemsOn('trip', form).travelDate, 'Choose a travel date within the next 6 months.')
  form.returnTime = '07:30'
  assert.equal(problemsOn('trip', form).returnTime, MESSAGES.returnBeforeDeparture)
  form.returnTime = '7:45'
  assert.equal(problemsOn('trip', form).returnTime, `Return time: ${MESSAGES.clock}`)
  assert.equal(toDetails(form, DATES), null)
})

test("the latest travel date is the server's, with its months in the message", () => {
  const form = completeForm()
  form.travelDate = '2027-01-10'
  const server = { today: '2026-11-28', latestTravelDate: '2026-12-28', maxAdvanceMonths: 1 }
  assert.deepEqual(
    validateStep('trip', form, server).find((error) => error.field === 'travelDate'),
    { field: 'travelDate', message: 'Choose a travel date within the next 1 month.' },
  )
  assert.equal(toDetails(form, server), null)
  assert.ok(toDetails(form, DATES))
})

test('the same message on several fields of the trip page names the field, as the server does', () => {
  const form = completeForm()
  Object.assign(form, {
    departureTime: '7.30',
    returnTime: '25:00',
    startPoint: '12',
    spot: 'AB',
    routeOut: 'NH17',
    routeBack: '- - -',
  })
  assert.deepEqual(problemsOn('trip', form), {
    departureTime: `Departure time: ${MESSAGES.clock}`,
    returnTime: `Return time: ${MESSAGES.clock}`,
    startPoint: `Starting point: ${MESSAGES.place}`,
    spot: `Picnic spot: ${MESSAGES.place}`,
    routeOut: `Route to the spot: ${MESSAGES.route}`,
    routeBack: `Return route: ${MESSAGES.route}`,
  })
})

test('each unanswered yes or no question is named, and so is each challan count', () => {
  const form = completeForm()
  form.vehicle.fitnessRequired = null
  form.vehicle.permitRequired = null
  form.vehicle.speedLimiterRequired = null
  form.challans = { onRecord: '1000', unpaid: '12.5', unpaidAmount: '0' }
  assert.deepEqual(problemsOn('vehicle', form), {
    'vehicle.fitnessRequired': 'Fitness certificate: Choose yes or no.',
    'vehicle.permitRequired': 'Vehicle permit: Choose yes or no.',
    'vehicle.speedLimiterRequired': 'Speed limiter: Choose yes or no.',
    'challans.onRecord': `Challans on record: ${MESSAGES.challans}`,
    'challans.unpaid': `Unpaid challans: ${MESSAGES.challans}`,
  })
  const driver = completeForm()
  Object.assign(driver.driver, {
    licenceClass: OTHER_LICENCE,
    licenceClassOther: 'E-RICKSHAW',
    licenceClassCovers: null,
    suspended: null,
    recentConviction: null,
    medicallyFit: null,
    knowsRoute: null,
  })
  const messages = validateStep('driver', driver, DATES).map((error) => error.message)
  assert.equal(new Set(messages).size, 5)
  for (const message of messages) assert.match(message, /^[A-Z][^:]+: Choose yes or no\.$/)
})

test('a listed class needs no answer about covering the vehicle, and is sent as covering it', () => {
  const form = completeForm()
  form.driver.licenceClassCovers = null
  assert.deepEqual(problemsOn('driver', form), {})
  assert.equal(toDetails(form, DATES)?.driver.licenceClassCovers, true)
  form.driver.licenceClassCovers = false
  assert.equal(toDetails(form, DATES)?.driver.licenceClassCovers, true)
})

test('a class typed under Other, or a type of vehicle with no mapping, sends the answer given', () => {
  const form = completeForm()
  Object.assign(form.driver, { licenceClass: OTHER_LICENCE, licenceClassOther: 'E-RICKSHAW', licenceClassCovers: null })
  assert.deepEqual(problemsOn('driver', form), { 'driver.licenceClassCovers': 'Licence covers this vehicle: Choose yes or no.' })
  assert.equal(toDetails(form, DATES), null)
  form.driver.licenceClassCovers = false
  assert.equal(toDetails(form, DATES)?.driver.licenceClassCovers, false)
  assert.equal(toDetails(form, DATES)?.driver.licenceClass, 'E-RICKSHAW')

  const unmapped = completeForm()
  unmapped.driver.licenceClassCovers = null
  const noMapping = licenceRules({ licenceClasses: ['LMV', 'HMV'], licenceClassesByCategory: { BUS: ['HMV'] } })
  assert.equal(
    validateStep('driver', unmapped, DATES, noMapping)[0]?.field,
    'driver.licenceClassCovers',
  )
  unmapped.driver.licenceClassCovers = true
  assert.equal(toDetails(unmapped, DATES, noMapping)?.driver.licenceClassCovers, true)
})

test('a saved class that does not cover a newly chosen type of vehicle blocks the driver step', () => {
  const form = completeForm()
  form.vehicle.category = 'BUS'
  assert.deepEqual(problemsOn('driver', form), { 'driver.licenceClass': LICENCE_MISMATCH })
  assert.equal(LICENCE_MISMATCH, 'This licence class does not cover the vehicle you chose. Choose another class.')
  assert.deepEqual(stepProblems('driver', form, [], DATES).map((problem) => problem.field), ['driver.licenceClass'])
  assert.equal(toDetails(form, DATES), null)

  const allowed = licenceRules({ licenceClasses: ['LMV', 'HMV'], licenceClassesByCategory: { BUS: ['HMV', 'LMV'] } })
  assert.deepEqual(validateStep('driver', form, DATES, allowed), [])
  assert.ok(toDetails(form, DATES, allowed))

  form.driver.licenceClass = 'HMV'
  assert.deepEqual(problemsOn('driver', form), {})
  form.driver.licenceClass = ''
  assert.equal(problemsOn('driver', form)['driver.licenceClass'], 'Choose the licence class.')
  Object.assign(form.driver, { licenceClass: OTHER_LICENCE, licenceClassOther: 'LMV' })
  assert.equal(problemsOn('driver', form)['driver.licenceClass'], LICENCE_MISMATCH)
})

test('the challan answers have to agree with each other', () => {
  const challans = (onRecord: string, unpaid: string, unpaidAmount: string) => {
    const form = completeForm()
    form.challans = { onRecord, unpaid, unpaidAmount }
    return problemsOn('vehicle', form)
  }
  assert.deepEqual(challans('3', '2', '1500'), {})
  assert.deepEqual(challans('1', '2', '1500'), { 'challans.unpaid': MESSAGES.unpaidOverRecord })
  assert.deepEqual(challans('1', '0', '500'), { 'challans.unpaidAmount': MESSAGES.amountWithoutUnpaid })
  assert.deepEqual(challans('2', '1', '0'), { 'challans.unpaidAmount': MESSAGES.amountForUnpaid })
  assert.deepEqual(challans('2', '1', '1,500'), { 'challans.unpaidAmount': MESSAGES.unpaidAmount })
  assert.deepEqual(challans('1000', '0', '0'), { 'challans.onRecord': `Challans on record: ${MESSAGES.challans}` })
})

test('the vehicle and driver numbers follow the RC and licence formats', () => {
  const form = completeForm()
  form.vehicle.registrationNo = '22 BH 1234 AB'
  form.vehicle.ownerName = 'Purbanchal Bus Service Pvt. Ltd.'
  assert.deepEqual(problemsOn('vehicle', form), {})
  form.vehicle.registrationNo = 'AS01ABCD1234'
  form.vehicle.ownerMobileNumber = '5555555555'
  form.vehicle.seatingCapacity = '0'
  assert.deepEqual(problemsOn('vehicle', form), {
    'vehicle.registrationNo': MESSAGES.registration,
    'vehicle.seatingCapacity': MESSAGES.seatingCapacity,
    'vehicle.ownerMobileNumber': MESSAGES.mobile,
  })
  form.driver.licenceNo = 'XX0020990000000'
  form.driver.licenceClass = 'OTHER'
  form.driver.licenceClassOther = 'L'
  assert.deepEqual(problemsOn('driver', form), {
    'driver.licenceNo': MESSAGES.licenceYear,
    'driver.licenceClassOther': MESSAGES.licenceClass,
  })
})

test('the group leader must be listed as a passenger; the same name twice does not block', () => {
  const form = completeForm()
  form.passengerNames = ['Fake Passenger']
  assert.deepEqual(problemsOn('passengers', form), {
    'passengerNames.0': "List the group leader, Fake Leader, as a passenger, or change the leader's name.",
  })
  form.passengerNames = ['fake leader', 'Fake  Passenger', 'fake passenger']
  assert.deepEqual(problemsOn('passengers', form), {})
  assert.ok(toDetails(form, DATES))
})

test("a missing leader is pointed out on the first passenger, after that row's own problem and before later rows", () => {
  const form = completeForm()
  form.passengerNames = ['F', 'Fake Passenger', 'G']
  const leader = "List the group leader, Fake Leader, as a passenger, or change the leader's name."
  const expected = [
    { field: 'passengerNames.0', message: `Passenger 1: ${MESSAGES.personName}` },
    { field: 'passengerNames.0', message: leader },
    { field: 'passengerNames.2', message: `Passenger 3: ${MESSAGES.personName}` },
  ]
  assert.deepEqual(validateStep('passengers', form, DATES), expected)
  assert.deepEqual(stepProblems('passengers', form, [{ field: 'seats', message: 'full' }], DATES), [
    ...expected,
    { field: 'seats', message: 'full' },
  ])
  form.passengerNames = []
  assert.deepEqual(validateStep('passengers', form, DATES), [{ field: 'addPassenger', message: 'Add at least one passenger.' }])
})

test('the same message on several fields of the passengers page names the field', () => {
  const form = completeForm()
  form.passengerNames = ['Fake Leader', 'Fake2', ' ', 'B@d']
  form.handymanName = 'H2'
  assert.deepEqual(validateStep('passengers', form, DATES), [
    { field: 'passengerNames.1', message: `Passenger 2: ${MESSAGES.personName}` },
    { field: 'passengerNames.2', message: 'Enter a name for passenger 3, or remove the row.' },
    { field: 'passengerNames.3', message: `Passenger 4: ${MESSAGES.personName}` },
    { field: 'handymanName', message: `Handyman: ${MESSAGES.personName}` },
  ])
})

test('a handyman is optional, but a name given for one is checked', () => {
  const form = completeForm()
  form.handymanName = 'H2'
  assert.deepEqual(problemsOn('passengers', form), { handymanName: `Handyman: ${MESSAGES.personName}` })
  form.handymanName = 'D’Souza'
  assert.deepEqual(problemsOn('passengers', form), {})
  assert.equal(toDetails(form, DATES)?.handymanName, "D'Souza")
})

test('names with curly apostrophes are sent with straight ones', () => {
  const form = completeForm()
  form.leaderName = 'Anita D’Souza'
  form.passengerNames = ['Anita D’Souza', 'Joseph D‘Souza']
  const details = toDetails(form, DATES)
  assert.ok(details)
  assert.equal(details.leaderName, "Anita D'Souza")
  assert.deepEqual(details.passengerNames, ["Anita D'Souza", "Joseph D'Souza"])
})

test('a warning about seats is listed in page order, after the passenger list', () => {
  const form = completeForm()
  form.passengerNames = ['Fake Passenger']
  const problems = stepProblems('passengers', form, [{ field: 'seats', message: 'full' }], DATES)
  assert.deepEqual(
    problems.map((problem) => problem.field),
    ['passengerNames.0', 'seats'],
  )
})

test('when passenger rows move, what was known about the moved rows is forgotten', () => {
  const fields = ['leaderName', 'passengerNames.0', 'passengerNames.1', 'passengerNames.2', 'passengerNames.10', 'handymanName']
  assert.deepEqual(withoutRowsFrom(fields, 1), ['leaderName', 'passengerNames.0', 'handymanName'])
  assert.deepEqual(withoutRowsFrom(new Set(fields), 0), ['leaderName', 'handymanName'])
  assert.deepEqual(withoutRowsFrom(fields, 11), fields)
  assert.deepEqual(withoutRowsFrom(['passengerNames.x', 'passengerNames'], 0), ['passengerNames.x', 'passengerNames'])
})

test('days are shown as written and timestamps in Indian time', () => {
  assert.match(formatDay('2027-01-10'), /Sun.*10.*Jan.*2027/)
  assert.match(formatInstant('2027-01-10T20:00:00Z'), /11.*Jan.*2027.*1:30.*IST/)
})
