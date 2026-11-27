import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatDay, formatInstant } from '../src/domain/format.ts'
import { emptyForm, formFromDetails, toDetails, validateStep, type FormState } from '../src/domain/form.ts'

// Fake values: every number is built from repeated digits.
function completeForm(): FormState {
  return {
    ...emptyForm(),
    leaderName: '  Fake Leader ',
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
      registrationNo: 'XX00 FAKE',
      category: 'SUV_VAN',
      usage: 'HIRED',
      seatingCapacity: '7',
      ownerName: 'Fake Owner',
      ownerMobileNumber: '0'.repeat(10),
      fitnessRequired: true,
      permitRequired: false,
      speedLimiterRequired: false,
    },
    challans: { onRecord: '0', unpaid: '0', unpaidAmount: '0' },
    driver: {
      name: 'Fake Driver',
      mobileNumber: '1'.repeat(10),
      licenceNo: 'FAKE 000',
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

test('complete input becomes request details with numbers, trimmed text and no handyman', () => {
  const details = toDetails(completeForm())
  assert.ok(details)
  assert.equal(details.leaderName, 'Fake Leader')
  assert.equal(details.driveMinutes, 40)
  assert.equal(details.vehicle.seatingCapacity, 7)
  assert.deepEqual(details.challans, { onRecord: 0, unpaid: 0, unpaidAmount: 0 })
  assert.equal(details.handymanName, null)
  assert.deepEqual(details.passengerNames, ['Fake Leader', 'Fake Passenger'])
  assert.equal(details.driver.suspended, false)
})

test('a saved draft survives a round trip through the form', () => {
  const details = toDetails(completeForm())
  assert.ok(details)
  assert.deepEqual(toDetails(formFromDetails(details)), details)
})

test('an empty form preselects no declaration and no count', () => {
  const empty = emptyForm()
  assert.equal(toDetails(empty), null)
  const vehicle = validateStep('vehicle', empty).map((error) => error.field)
  assert.ok(vehicle.includes('vehicle.fitnessRequired'))
  assert.ok(vehicle.includes('challans.unpaid'))
  assert.equal(validateStep('driver', empty).length, 9)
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
  assert.ok(toDetails(breaksRules))
})

test('badly formed numbers and blank passenger rows are pointed out', () => {
  const form = completeForm()
  form.vehicle.ownerMobileNumber = '12345'
  form.challans.unpaidAmount = '12.5'
  form.passengerNames = ['Fake Leader', ' ']
  assert.deepEqual(
    validateStep('vehicle', form).map((error) => error.field),
    ['vehicle.ownerMobileNumber', 'challans.unpaidAmount'],
  )
  assert.deepEqual(
    validateStep('passengers', form).map((error) => error.field),
    ['passengerNames.1'],
  )
  form.passengerNames = []
  assert.equal(validateStep('passengers', form)[0]?.field, 'addPassenger')
})

test('days are shown as written and timestamps in Indian time', () => {
  assert.match(formatDay('2027-01-10'), /Sun.*10.*Jan.*2027/)
  assert.match(formatInstant('2027-01-10T20:00:00Z'), /11.*Jan.*2027.*1:30.*IST/)
})
