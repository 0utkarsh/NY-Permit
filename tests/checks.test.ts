import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PicnicLimits } from '../src/api/types.ts'
import { replacementMessage, ruleWarnings, seatCount, validityProblem } from '../src/domain/checks.ts'
import { istDayAndTime } from '../src/domain/format.ts'
import { emptyForm, emptyPerson, stepProblems, type DetailStep, type FormState } from '../src/domain/form.ts'
import { OTHER_LICENCE } from '../src/domain/licence.ts'
import { MESSAGES } from '../src/domain/validation.ts'
import {
  documentOf,
  failuresFor,
  failuresOnlyFor,
  messageOnCard,
  readableMessage,
  stepsFor,
} from '../src/domain/serverRules.ts'

// Deliberately unlike the real rules, so a threshold written into the code would show.
const LIMITS: PicnicLimits = {
  earliestTravelDate: '2027-01-05',
  earliestDepartureAt: '2027-01-05T08:10:30Z', // 13:40:30 in India
  earliestDepartureTime: '06:15',
  latestReturnTime: '19:45',
  standardDriveMinutes: 45,
  maxDriveMinutes: 75,
  blockingChallanCount: 5,
  excludedVehicleCategories: ['CAR'],
  crewTakesSeats: true,
}

const nameOf = (words: string) => {
  const [firstName = '', lastName = ''] = words.split(' ')
  return { firstName, lastName }
}
const named = (name: string) => ({ ...emptyPerson(), name: nameOf(name), age: '30', gender: 'OTHER' as const })

function form(change: (draft: FormState) => void): FormState {
  const draft = emptyForm()
  change(draft)
  return draft
}

function messages(step: DetailStep, draft: FormState, limits: PicnicLimits | null = LIMITS) {
  return Object.fromEntries(ruleWarnings(step, draft, limits).map((w) => [w.field, w.message]))
}

const trip = (travelDate: string, departureTime = '', returnTime = '', driveMinutes = '') =>
  form((draft) => {
    Object.assign(draft, { travelDate, departureTime, returnTime, driveMinutes })
  })

test('nothing is warned about on a form that is still empty', () => {
  for (const step of ['trip', 'vehicle', 'driver', 'passengers'] as const) {
    assert.deepEqual(ruleWarnings(step, emptyForm(), LIMITS), [])
  }
})

test("a travel date before the server's earliest date is refused, and that date is not", () => {
  assert.match(messages('trip', trip('2027-01-04')).travelDate ?? '', /earliest travel date.*5 Jan/)
  assert.equal(messages('trip', trip('2027-01-05')).travelDate, undefined)
  // A year that is only half typed is not judged.
  assert.equal(messages('trip', trip('0002-01-04')).travelDate, undefined)
})

test('the earliest departure time comes from the server', () => {
  assert.equal(messages('trip', trip('2027-02-01', '06:14')).departureTime, 'Departure cannot be before 06:15.')
  assert.equal(messages('trip', trip('2027-02-01', '06:15')).departureTime, undefined)
})

test('on the earliest date, leaving before the notice instant says the exact next minute', () => {
  const warning = messages('trip', trip('2027-01-05', '13:40')).departureTime ?? ''
  assert.match(warning, /earliest you can leave is 13:41 IST on .*5 Jan/)
  assert.match(warning, /submit later, this time moves later/)
  assert.doesNotMatch(warning, /later travel date/)
  assert.equal(messages('trip', trip('2027-01-05', '13:41')).departureTime, undefined)
  assert.equal(messages('trip', trip('2027-01-06', '06:15')).departureTime, undefined)
})

test('when the notice leaves no time for the chosen drive, a later date is suggested', () => {
  const evening = { ...LIMITS, earliestDepartureAt: '2027-01-05T14:00:00Z' } // 19:30 IST, 15 minutes before the deadline
  const warning = messages('trip', trip('2027-01-05', '08:00', '', '10'), evening).departureTime
  assert.match(warning ?? '', /19:30 IST.*choose a later travel date/)
})

test('an earliest date on which no trip can still be made is flagged on the date itself', () => {
  const night = { ...LIMITS, earliestDepartureAt: '2027-01-05T16:32:38Z' } // 22:03 IST
  assert.match(
    messages('trip', trip('2027-01-05'), night).travelDate ?? '',
    /could not leave before 22:03 IST \(later still if you submit later\).*home by 19:45.*later date/,
  )
  // The departure field does not repeat the explanation.
  assert.equal(
    messages('trip', trip('2027-01-05', '08:00'), night).departureTime,
    'Too little notice on this date. Choose a later travel date.',
  )
  assert.equal(messages('trip', trip('2027-01-06'), night).travelDate, undefined)
  assert.equal(messages('trip', trip('2027-01-05'), LIMITS).travelDate, undefined)
})

test('a time is rounded up to the minute in Indian time, across midnight too', () => {
  assert.deepEqual(istDayAndTime('2027-01-05T18:29:01Z'), { day: '2027-01-06', time: '00:00' })
  assert.deepEqual(istDayAndTime('2027-01-05T01:30:00Z'), { day: '2027-01-05', time: '07:00' })
  assert.equal(istDayAndTime('soon'), null)
})

test('the latest return is the one the server gave for the date, never one worked out here', () => {
  const late = trip('2027-02-01', '08:00', '19:46', '10')
  assert.equal(messages('trip', late).returnTime, 'Too late. On this date the group must be home by 19:45 IST.')
  assert.equal(messages('trip', trip('2027-02-01', '08:00', '19:45', '10')).returnTime, undefined)
  assert.equal(messages('trip', late, { ...LIMITS, latestReturnTime: null }).returnTime, undefined)
  assert.equal(messages('trip', late, null).returnTime, undefined)
})

test('the return must leave room for the drive both ways, with or without limits', () => {
  const short = trip('2027-02-01', '08:00', '09:59', '60')
  assert.match(messages('trip', short, null).returnTime ?? '', /must be 10:00 or later/)
  assert.equal(messages('trip', trip('2027-02-01', '08:00', '10:00', '60'), null).returnTime, undefined)
  assert.match(messages('trip', short, null).returnTime ?? '', /allowing up to 60 minutes of driving/)
  const long = messages('trip', trip('2027-02-01', '08:00', '10:00', '76')).returnTime ?? ''
  assert.match(long, /allowing more than 75 minutes of driving each way, the return must be 10:32 or later/)
})

test("driving beyond the server's maximum only warns: it never stops the step", () => {
  for (const drive of ['75', '76', '120']) {
    assert.equal(messages('trip', trip('', '', '', drive)).driveMinutes, undefined)
  }
})

test('excluded vehicle types and challans follow the server limits', () => {
  const vehicle = (category: FormState['vehicle']['category'], onRecord: string, unpaid: string) =>
    form((draft) => {
      draft.vehicle.category = category
      draft.challans = { onRecord, unpaid, unpaidAmount: '' }
    })
  assert.deepEqual(Object.keys(messages('vehicle', vehicle('CAR', '5', '0'))), ['vehicle.category', 'challans.onRecord'])
  assert.deepEqual(messages('vehicle', vehicle('TRUCK', '4', '0')), {})
  assert.match(messages('vehicle', vehicle('BUS', '1', '1'))['challans.unpaid'] ?? '', /must be paid/)
  assert.deepEqual(Object.keys(messages('vehicle', vehicle('CAR', '9', '1'), null)), ['challans.unpaid'])
})

test('unpaid challans warn only while the district requires none; more than on record is a form problem', () => {
  const unpaid = form((draft) => {
    draft.vehicle.category = 'BUS'
    draft.challans = { onRecord: '1', unpaid: '1', unpaidAmount: '500' }
  })
  assert.match(messages('vehicle', unpaid, { ...LIMITS, requireZeroUnpaidChallans: true })['challans.unpaid'] ?? '', /must be paid/)
  assert.deepEqual(messages('vehicle', unpaid, { ...LIMITS, requireZeroUnpaidChallans: false }), {})
  const tooMany = form((draft) => {
    draft.challans = { onRecord: '1', unpaid: '2', unpaidAmount: '500' }
  })
  const unpaidProblem = (limits: PicnicLimits) =>
    stepProblems('vehicle', tooMany, ruleWarnings('vehicle', tooMany, limits)).find(
      (problem) => problem.field === 'challans.unpaid',
    )?.message
  assert.deepEqual(messages('vehicle', tooMany, { ...LIMITS, requireZeroUnpaidChallans: false }), {})
  assert.equal(unpaidProblem({ ...LIMITS, requireZeroUnpaidChallans: false }), MESSAGES.unpaidOverRecord)
  assert.equal(unpaidProblem(LIMITS), MESSAGES.unpaidOverRecord)
})

test('each disqualifying driver declaration is flagged, and a good set is not', () => {
  const declare = (good: boolean) =>
    form((draft) => {
      Object.assign(draft.driver, {
        licenceClass: OTHER_LICENCE,
        licenceClassOther: 'E-RICKSHAW',
        licenceClassCovers: good,
        suspended: !good,
        recentConviction: !good,
        medicallyFit: good,
        knowsRoute: good,
      })
    })
  assert.equal(ruleWarnings('driver', declare(false), null).length, 5)
  assert.deepEqual(ruleWarnings('driver', declare(true), null), [])
})

test('a hidden answer about the licence covering the vehicle is not warned about', () => {
  const mapped = form((draft) => {
    draft.vehicle.category = 'SUV_VAN'
    Object.assign(draft.driver, { licenceClass: 'LMV', licenceClassCovers: false })
  })
  assert.deepEqual(messages('driver', mapped, null), {})
  assert.deepEqual(messages('driver', mapped, { ...LIMITS, licenceClasses: ['LMV'], licenceClassesByCategory: {} }), {
    'driver.licenceClassCovers': "The driver's licence must cover this vehicle.",
  })
  const unchosen = form((draft) => {
    draft.driver.licenceClassCovers = false
  })
  assert.deepEqual(messages('driver', unchosen), {})
})

test('more passengers than the limit block the step, with the default limit when there are no limits', () => {
  const listed = (count: number) =>
    form((draft) => {
      draft.leaderName = nameOf('Ananya Das')
      draft.passengers = Array.from({ length: count }, (_, row) => named(row === 0 ? 'Ananya Das' : 'Bo Roy'))
    })
  const small = { ...LIMITS, maxPassengers: 3 }
  assert.equal(messages('passengers', listed(3), small).addPassenger, undefined)
  assert.equal(messages('passengers', listed(4), small).addPassenger, 'Remove 1 name: you can list up to 3 passengers.')
  assert.equal(messages('passengers', listed(80), null).addPassenger, undefined)
  assert.equal(messages('passengers', listed(82), null).addPassenger, 'Remove 2 names: you can list up to 80 passengers.')
  const over = listed(4)
  assert.deepEqual(
    stepProblems('passengers', over, ruleWarnings('passengers', over, small)).map((problem) => problem.field),
    ['addPassenger'],
  )
})

test('the driver and handyman take seats only when the server says they do', () => {
  const group = form((draft) => {
    draft.vehicle.seatingCapacity = '4'
    draft.passengers = ['A', 'B', 'C'].map(named)
    draft.handyman = named('H')
  })
  assert.equal(seatCount(group, true).total, 5)
  assert.match(messages('passengers', group).seats ?? '', /the driver \+ the handyman need 5 seats.*has 4/)
  assert.deepEqual(messages('passengers', group, { ...LIMITS, crewTakesSeats: false }), {})
  assert.deepEqual(messages('passengers', group, null), {})
  const blank = `${String.fromCodePoint(0x200b)} ${String.fromCodePoint(0x200e)}`
  group.handyman = { ...emptyPerson(), name: { firstName: blank, lastName: blank } }
  assert.equal(seatCount(group, true).handyman, 0)
  assert.equal(seatCount(group, true).total, 4)
})

test('a document that runs out before the travel date is flagged; on the day is fine', () => {
  assert.match(validityProblem('2027-01-31', '2027-02-01') ?? '', /before the travel date/)
  assert.equal(validityProblem('2027-02-01', '2027-02-01'), null)
  assert.equal(validityProblem('', '2027-02-01'), null)
})

test('a validity date more than 30 years after the trip is taken for a mistyped year', () => {
  assert.equal(validityProblem('2057-02-01', '2027-02-01'), null)
  assert.equal(validityProblem('2057-02-02', '2027-02-01'), MESSAGES.validityTooFar)
  assert.equal(validityProblem('2207-02-01', '2027-02-01'), MESSAGES.validityTooFar)
  // A year still being typed is not judged.
  assert.equal(validityProblem('0002-02-01', '2027-02-01'), null)
})

test('a saved photo to replace asks for the year to be checked when its date is too far ahead', () => {
  assert.equal(
    replacementMessage('RC', '2207-02-01', '2027-02-01'),
    'RC: check the year in the valid-until date, then upload the photo again.',
  )
  for (const validUntil of ['2027-01-31', '2057-02-01', null, undefined]) {
    assert.equal(
      replacementMessage('RC', validUntil, '2027-02-01'),
      'RC: upload a photo of one that is valid on the travel date.',
    )
  }
})

test("problems come in page order, a field's own problem before its warning", () => {
  const draft = trip('2027-01-04', '', '', '')
  const problems = stepProblems('trip', draft, ruleWarnings('trip', draft, LIMITS))
  assert.deepEqual(
    problems.slice(0, 5).map((problem) => problem.field),
    ['leaderName.firstName', 'leaderName.lastName', 'travelDate', 'departureTime', 'returnTime'],
  )
  assert.match(problems[2]?.message ?? '', /Too soon/)
  assert.equal(problems[5]?.message, 'Choose how long the drive takes, one way.')
  const leaderMessages = (leaderName: string) =>
    stepProblems('trip', { ...draft, leaderName: nameOf(leaderName) }, [{ field: 'leaderName.firstName', message: 'warning' }])
      .filter((problem) => problem.field === 'leaderName.firstName')
      .map((problem) => problem.message)
  assert.deepEqual(leaderMessages(''), ["Enter the group leader's first name."])
  assert.deepEqual(leaderMessages('A1 Das'), [MESSAGES.firstName])
  assert.deepEqual(leaderMessages('Ananya Das'), ['warning'])
  const unpaid = (onRecord: string, unpaidCount: string) => {
    const vehicle = form((change) => {
      change.challans = { onRecord, unpaid: unpaidCount, unpaidAmount: '500' }
    })
    return stepProblems('vehicle', vehicle, ruleWarnings('vehicle', vehicle, LIMITS)).find(
      (problem) => problem.field === 'challans.unpaid',
    )?.message
  }
  assert.equal(unpaid('1', '2'), 'Unpaid challans cannot be more than challans on record.')
  assert.equal(unpaid('1', '1'), 'Every unpaid challan must be paid before you can apply.')
  const seats = stepProblems('passengers', emptyForm(), [{ field: 'seats', message: 'full' }])
  assert.deepEqual(
    seats.map((problem) => problem.field),
    ['passengers.0.firstName', 'passengers.0.lastName', 'passengers.0.age', 'passengers.0.gender', 'seats'],
  )
})

test('server failures are placed on the steps that can fix them', () => {
  const failure = (code: string, message = 'm') => ({
    code,
    outcome: 'BLOCK' as const,
    clause: '§',
    conditions: null,
    message,
  })
  assert.deepEqual(stepsFor(failure('DUPLICATE')), ['vehicle', 'driver', 'trip'])
  assert.equal(failuresFor('driver', [failure('DUPLICATE'), failure('LATE_RETURN')]).length, 1)
  assert.deepEqual(
    failuresOnlyFor('trip', [failure('DUPLICATE'), failure('LATE_RETURN')]).map((f) => f.code),
    ['LATE_RETURN'],
  )
  assert.deepEqual(stepsFor(failure('SOMETHING_NEW')), [])
  const expired = failure('DOCUMENT_EXPIRED', 'RC: not valid on the travel date.')
  assert.equal(documentOf(expired), 'RC')
  assert.equal(readableMessage(expired), 'Registration certificate (RC): not valid on the travel date.')
  assert.equal(messageOnCard(expired), 'Not valid on the travel date.')
  assert.equal(readableMessage(failure('DUPLICATE', 'As sent.')), 'As sent.')
  const aadhaar = failure('DOCUMENT_MISSING', 'DRIVER_AADHAAR: photo is missing.')
  assert.equal(documentOf(aadhaar), 'DRIVER_AADHAAR')
  assert.equal(readableMessage(aadhaar), "Driver's Aadhaar (masked): photo is missing.")
})

// After a rejection, with 3 January as the last saved date.
const NOON = Date.parse('2027-01-02T06:30:00Z')
const afterRejection = (draft: FormState, limits: PicnicLimits | null = LIMITS, now = NOON) =>
  Object.fromEntries(ruleWarnings('trip', draft, limits, '2027-01-03', now).map((w) => [w.field, w.message]))

test('after a rejection the date stays or moves later, whatever the notice period', () => {
  assert.equal(afterRejection(trip('2027-01-03', '07:00')).travelDate, undefined)
  assert.equal(afterRejection(trip('2027-01-03', '07:00')).departureTime, undefined)
  assert.equal(afterRejection(trip('2027-01-04', '07:00')).travelDate, undefined)
  assert.match(afterRejection(trip('2027-01-02')).travelDate ?? '', /only stay the same or move later.*3 Jan/)
  assert.equal(afterRejection(trip('2027-01-05', '07:00')).departureTime, undefined)
  // The rest of the rules still hold.
  assert.equal(afterRejection(trip('2027-01-03', '06:14')).departureTime, 'Departure cannot be before 06:15.')
  assert.match(afterRejection(trip('2027-01-03', '07:00', '19:46')).returnTime ?? '', /home by 19:45/)
})

test('after a rejection a later date is not saved without knowing the latest one allowed', () => {
  assert.match(afterRejection(trip('2027-01-04'), null).travelDate ?? '', /could not be checked/)
  assert.equal(afterRejection(trip('2027-01-03'), null).travelDate, undefined)
  const far = trip('2027-03-01')
  const window = { today: '2027-01-02', latestTravelDate: '2027-02-28', maxAdvanceMonths: 2 }
  const problems = stepProblems('trip', far, ruleWarnings('trip', far, LIMITS, '2027-01-03', NOON), window)
  assert.equal(
    problems.find((problem) => problem.field === 'travelDate')?.message,
    'Choose a travel date within the next 2 months.',
  )
})

test('after a rejection a departure that has passed is refused, even without the limits', () => {
  const ten = Date.parse('2027-01-03T04:30:00Z') // 10:00 in India
  for (const limits of [LIMITS, null]) {
    assert.match(afterRejection(trip('2027-01-03', '09:59'), limits, ten).departureTime ?? '', /already passed/)
    assert.match(afterRejection(trip('2027-01-03', '10:00'), limits, ten).departureTime ?? '', /already passed/)
    assert.equal(afterRejection(trip('2027-01-03', '10:01'), limits, ten).departureTime, undefined)
  }
  assert.equal(afterRejection(trip('2027-01-04', '09:00'), LIMITS, ten).departureTime, undefined)
})
