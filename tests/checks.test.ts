import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PicnicLimits } from '../src/api/types.ts'
import { ruleWarnings, seatCount, validityProblem } from '../src/domain/checks.ts'
import { istDayAndTime } from '../src/domain/format.ts'
import { emptyForm, stepProblems, type DetailStep, type FormState } from '../src/domain/form.ts'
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
})

test("driving beyond the server's maximum is refused, including the choice that says so", () => {
  for (const drive of ['76', 'over']) {
    assert.match(messages('trip', trip('', '', '', drive)).driveMinutes ?? '', /more than 75 minutes/)
  }
  assert.equal(messages('trip', trip('', '', '', '75')).driveMinutes, undefined)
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
  assert.match(messages('vehicle', vehicle('BUS', '1', '2'))['challans.unpaid'] ?? '', /cannot be more than/)
  assert.deepEqual(Object.keys(messages('vehicle', vehicle('CAR', '9', '1'), null)), ['challans.unpaid'])
})

test('each disqualifying driver declaration is flagged, and a good set is not', () => {
  const declare = (good: boolean) =>
    form((draft) => {
      Object.assign(draft.driver, {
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

test('the driver and handyman take seats only when the server says they do', () => {
  const group = form((draft) => {
    draft.vehicle.seatingCapacity = '4'
    draft.passengerNames = ['A', 'B', 'C']
    draft.handymanName = 'H'
  })
  assert.equal(seatCount(group, true).total, 5)
  assert.match(messages('passengers', group).seats ?? '', /the driver \+ the handyman need 5 seats.*has 4/)
  assert.deepEqual(messages('passengers', group, { ...LIMITS, crewTakesSeats: false }), {})
  assert.deepEqual(messages('passengers', group, null), {})
})

test('a document that runs out before the travel date is flagged; on the day is fine', () => {
  assert.match(validityProblem('2027-01-31', '2027-02-01') ?? '', /before the travel date/)
  assert.equal(validityProblem('2027-02-01', '2027-02-01'), null)
  assert.equal(validityProblem('', '2027-02-01'), null)
})

test('problems come in page order, a warning replacing the plainer message', () => {
  const draft = trip('2027-01-04', '', '', 'over')
  const problems = stepProblems('trip', draft, ruleWarnings('trip', draft, LIMITS))
  assert.deepEqual(
    problems.slice(0, 5).map((problem) => problem.field),
    ['leaderName', 'travelDate', 'departureTime', 'returnTime', 'driveMinutes'],
  )
  assert.match(problems[1]?.message ?? '', /Too soon/)
  assert.match(problems[4]?.message ?? '', /not permitted/)
  const seats = stepProblems('passengers', emptyForm(), [{ field: 'seats', message: 'full' }])
  assert.deepEqual(seats.map((problem) => problem.field), ['passengerNames.0', 'seats'])
})

test('server failures are placed on the steps that can fix them', () => {
  const failure = (code: string, message = 'm') => ({ code, clause: '§', message })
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
})
