import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addMonths,
  challanCountProblem,
  clockProblem,
  digitsIn,
  districtProblem,
  FIELD_LIMITS,
  hasDuplicateNames,
  indianToday,
  isCalendarDate,
  leaderListedProblem,
  licenceClassProblem,
  licenceNumberProblem,
  MESSAGES,
  mobileProblem,
  named,
  normaliseLicence,
  normaliseMobile,
  normaliseRegistration,
  normaliseText,
  otpProblem,
  ownerFirstNameProblem,
  ownerLastNameProblem,
  firstNameProblem,
  lastNameProblem,
  placeProblem,
  registrationProblem,
  returnTimeProblem,
  routeProblem,
  savedAs,
  seatingCapacityProblem,
  tooManyPassengersMessage,
  travelDateProblem,
  travelDateTooFarMessage,
  unpaidAmountProblem,
  unpaidChallansProblem,
  validityLimitProblem,
} from '../src/domain/validation.ts'
import { otpProblems } from '../src/domain/otps.ts'

const TODAY = '2026-11-28'
const ZERO_WIDTH_SPACE = String.fromCodePoint(0x200b)
const ZERO_WIDTH_JOINER = String.fromCodePoint(0x200d)
const BYTE_ORDER_MARK = String.fromCodePoint(0xfeff)
const BELL = String.fromCodePoint(0x07)
const NO_BREAK_SPACE = String.fromCodePoint(0xa0)
const LEFT_TO_RIGHT_MARK = String.fromCodePoint(0x200e)
const SOFT_HYPHEN = String.fromCodePoint(0xad)
const LEFT_TO_RIGHT_EMBEDDING = String.fromCodePoint(0x202a)
const POP_DIRECTIONAL_FORMATTING = String.fromCodePoint(0x202c)
const LEFT_TO_RIGHT_ISOLATE = String.fromCodePoint(0x2066)
const POP_DIRECTIONAL_ISOLATE = String.fromCodePoint(0x2069)

function accepts(problem: (value: string) => string | null, values: string[]) {
  for (const value of values) assert.equal(problem(value), null, `expected "${value}" to be accepted`)
}

function rejects(problem: (value: string) => string | null, values: string[], message: string) {
  for (const value of values) assert.equal(problem(value), message, `expected "${value}" to be refused`)
}

test('text is trimmed, its spaces collapsed, and invisible characters dropped', () => {
  assert.equal(normaliseText('  Ananya   Das  '), 'Ananya Das')
  assert.equal(normaliseText('Ananya\tDas\nBora'), 'Ananya Das Bora')
  assert.equal(normaliseText(`Ana${ZERO_WIDTH_SPACE}nya${ZERO_WIDTH_JOINER} Das${BELL}`), 'Ananya Das')
  assert.equal(normaliseText(`${BYTE_ORDER_MARK}Boko${NO_BREAK_SPACE}${NO_BREAK_SPACE}road`), 'Boko road')
  assert.equal(normaliseText(ZERO_WIDTH_SPACE), '')
})

test('every format character is dropped, so bidi marks pasted around a number do no harm', () => {
  const embedded = `${LEFT_TO_RIGHT_EMBEDDING}+91 98765 43210${POP_DIRECTIONAL_FORMATTING}`
  const isolated = `${LEFT_TO_RIGHT_ISOLATE}98765 43210${POP_DIRECTIONAL_ISOLATE}`
  assert.equal(normaliseMobile(embedded), '9876543210')
  assert.equal(normaliseMobile(isolated), '9876543210')
  accepts(mobileProblem, [embedded, isolated, `${LEFT_TO_RIGHT_MARK}9876543210`])
  assert.equal(normaliseText(`Ana${SOFT_HYPHEN}nya${LEFT_TO_RIGHT_MARK} Das`), 'Ananya Das')
  accepts(firstNameProblem, [`${LEFT_TO_RIGHT_MARK}Ananya Das`, `Ana${SOFT_HYPHEN}nya Das`, `অনন্যা${LEFT_TO_RIGHT_MARK} দাস`])
})

test('curly apostrophes become straight ones, before checking and before sending', () => {
  assert.equal(normaliseText('D’Souza'), "D'Souza")
  assert.equal(normaliseText('O‘Brien'), "O'Brien")
  assert.equal(normaliseText('Moʼo'), "Mo'o")
  accepts(firstNameProblem, ['D’Souza', 'O‘Brien'])
  accepts(ownerFirstNameProblem, ['Bora’s Tours'])
})

test('registration and licence numbers are upper-cased, without spaces, dashes, dots or slashes', () => {
  assert.equal(normaliseRegistration(' as-01 bc.1234 '), 'AS01BC1234')
  assert.equal(normaliseRegistration('AS/01/BC/1234'), 'AS01BC1234')
  assert.equal(normaliseRegistration('22 bh 1234 ab'), '22BH1234AB')
  assert.equal(normaliseLicence('as01 2015-0012345'), 'AS0120150012345')
  assert.equal(normaliseLicence('AS-01/2005/12345'), 'AS01200512345')
})

test('a mobile number loses its spaces, dashes and a leading +91, 91 or 0', () => {
  assert.equal(normaliseMobile('98765 43210'), '9876543210')
  assert.equal(normaliseMobile('98765-43210'), '9876543210')
  assert.equal(normaliseMobile('+91 98765 43210'), '9876543210')
  assert.equal(normaliseMobile('919876543210'), '9876543210')
  assert.equal(normaliseMobile('09876543210'), '9876543210')
  // Ten digits that happen to start with 91 or 0 are left alone.
  assert.equal(normaliseMobile('9198765432'), '9198765432')
  assert.equal(normaliseMobile('0987654321'), '0987654321')
  assert.equal(normaliseMobile('+1 98765 43210'), '+19876543210')
})

test('names are letters of any script, with spaces, dots, apostrophes and hyphens', () => {
  accepts(firstNameProblem, [
    'Ananya Das',
    '  ananya   das ',
    'অনন্যা দাস',
    'ৰাজীৱ বৰুৱা',
    'मोहन',
    "D'Souza",
    'Mary-Ann',
    'Dr. A. K. Bora',
    'Bo',
    'A'.repeat(80),
    '-Ananya',
  ])
  for (const [problem, message] of [
    [firstNameProblem, MESSAGES.firstName],
    [lastNameProblem, MESSAGES.lastName],
  ] as const) {
    accepts(problem, ['A', 'Das'])
    rejects(problem, ['Ananya2', 'Ananya@Das', ". '", '...', '- -', '12', 'Ananya 😀'], message)
    rejects(problem, ['A'.repeat(81), `${'Ab '.repeat(27)}A`], MESSAGES.nameTooLong)
  }
})

test("an owner's name can be a firm's, with digits and the punctuation of a company name", () => {
  accepts(ownerFirstNameProblem, [
    'Purbanchal Bus Service Pvt. Ltd.',
    'M/s Bora & Sons (Assam), Guwahati',
    'Kamakhya Travels 2',
    "Bora's Tours",
    'অনন্যা দাস',
  ])
  rejects(ownerFirstNameProblem, ['12', '(&)', 'Bora@Tours', 'Bora #1', 'B'.repeat(81)], MESSAGES.ownerName)
  accepts(ownerLastNameProblem, ['Bora', 'No. 2', '24'])
  rejects(ownerLastNameProblem, ['Bora@Tours', 'B'.repeat(81)], MESSAGES.ownerName)
})

test('mobile numbers have 10 digits starting with 6 to 9, however they are typed', () => {
  accepts(mobileProblem, ['9876543210', '6000000000', '+91 98765 43210', '+91-98765-43210', '09876543210', '919876543210'])
  rejects(
    mobileProblem,
    ['', '5876543210', '987654321', '98765432101', '+1 9876543210', '98765 4321O', '0919876543210'],
    MESSAGES.mobile,
  )
})

test('registration numbers follow the state series or the BH series', () => {
  accepts(registrationProblem, [
    'AS01BC1234',
    'as 01 bc 1234',
    'AS-01-BC-1234',
    'AS1A1234',
    'AS011234',
    'AS01ABC1234',
    '22BH1234AB',
    '22 BH 1234 A',
  ])
  rejects(
    registrationProblem,
    ['', 'A01BC1234', 'AS001BC1234', 'AS01ABCD1234', 'AS01BC123', 'AS01BC12345', '22BH1234', '22BH1234ABC', '2BH1234AB', 'XX00 FAKE'],
    MESSAGES.registration,
  )
})

test('licence numbers have two letters then 8 to 18 more, and a modern one a believable year', () => {
  const licence = (value: string) => licenceNumberProblem(value, TODAY)
  accepts(licence, [
    'AS0120150012345',
    'as01 2015 0012345',
    'AS-01/2005/12345',
    'AS0119500012345',
    'AS0120260012345',
    'AS01AB20151234',
    `AS${'1'.repeat(18)}`,
  ])
  rejects(licence, ['', 'A0120150012345', '0120150012345', 'AS0123', `AS${'1'.repeat(19)}`, 'AS01#2015'], MESSAGES.licence)
  rejects(licence, ['AS0119490012345', 'AS0120270012345', 'AS0100000012345'], MESSAGES.licenceYear)
  assert.equal(licenceNumberProblem('AS0120270012345', '2027-01-01'), null)
})

test('a licence class typed under Other is short, with letters, digits, spaces, dashes, brackets and slashes', () => {
  accepts(licenceClassProblem, ['LMV-NT', 'PSV (BUS)', 'TRANS/HGMV', 'Class 3', 'L2'])
  rejects(licenceClassProblem, ['', 'L', 'LMV*', 'LMV, HMV', 'A'.repeat(41)], MESSAGES.licenceClass)
})

test('seating capacity is a whole number from 1 to 100', () => {
  accepts(seatingCapacityProblem, ['1', '7', ' 52 ', '100', '007'])
  rejects(seatingCapacityProblem, ['', '0', '101', '7.5', '-3', 'seven', '1 0'], MESSAGES.seatingCapacity)
})

test('challan counts are whole numbers from 0 to 999, and unpaid ones no more than on record', () => {
  accepts(challanCountProblem, ['0', '12', '999'])
  rejects(challanCountProblem, ['', '1000', '-1', '1.5', 'none'], MESSAGES.challans)
  assert.equal(unpaidChallansProblem('1', '1'), null)
  assert.equal(unpaidChallansProblem('0', '0'), null)
  assert.equal(unpaidChallansProblem('2', '1'), MESSAGES.unpaidOverRecord)
  assert.equal(unpaidChallansProblem('x', '1'), MESSAGES.challans)
  // A count on record that is itself wrong is reported on its own field.
  assert.equal(unpaidChallansProblem('2', 'many'), null)
})

test('the unpaid amount is whole rupees up to 10 lakh, and agrees with the unpaid count', () => {
  assert.equal(unpaidAmountProblem('0', '0'), null)
  assert.equal(unpaidAmountProblem('1500', '2'), null)
  assert.equal(unpaidAmountProblem('1000000', '1'), null)
  for (const amount of ['', '1,500', '12.5', '₹500', '1000001', '-5']) {
    assert.equal(unpaidAmountProblem(amount, '1'), MESSAGES.unpaidAmount, amount)
  }
  assert.equal(unpaidAmountProblem('500', '0'), MESSAGES.amountWithoutUnpaid)
  assert.equal(unpaidAmountProblem('0', '2'), MESSAGES.amountForUnpaid)
  assert.equal(unpaidAmountProblem('500', ''), null)
})

test('dates are real calendar days', () => {
  assert.ok(isCalendarDate('2027-01-10'))
  assert.ok(isCalendarDate('2028-02-29'))
  for (const day of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '0002-01-04', '2026-1-5', '']) {
    assert.equal(isCalendarDate(day), false, day)
  }
})

test('calendar months are added like the server adds them, clipped to the end of a shorter month', () => {
  assert.equal(addMonths('2026-11-28', 6), '2027-05-28')
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15')
  assert.equal(addMonths('2026-08-31', 6), '2027-02-28')
  assert.equal(addMonths('2027-08-31', 6), '2028-02-29')
  assert.equal(addMonths('2026-10-31', 1), '2026-11-30')
  assert.equal(addMonths('2026-11-28', 0), '2026-11-28')
})

test("today is the date in India, which turns over at midnight IST", () => {
  assert.equal(indianToday(Date.parse('2026-11-28T18:29:59Z')), '2026-11-28')
  assert.equal(indianToday(Date.parse('2026-11-28T18:30:00Z')), '2026-11-29')
})

test('the travel date is a real date no later than the latest one allowed', () => {
  const window = { today: TODAY, latestTravelDate: '2027-05-28', maxAdvanceMonths: 6 }
  const travel = (day: string) => travelDateProblem(day, window)
  accepts(travel, ['2026-11-28', '2027-01-10', '2027-05-28'])
  rejects(travel, ['', '2026-02-30', '2027-13-01', '0002-01-04'], MESSAGES.travelDate)
  rejects(travel, ['2027-05-29', '2027-11-28'], 'Choose a travel date within the next 6 months.')
  assert.equal(travelDateTooFarMessage(1), 'Choose a travel date within the next 1 month.')
  assert.equal(travelDateTooFarMessage(12), 'Choose a travel date within the next 12 months.')
})

test('times are on the 24-hour clock, and the return is after the departure', () => {
  accepts(clockProblem, ['00:00', '07:30', '16:30', '23:59'])
  rejects(clockProblem, ['', '7:30', '24:00', '07:60', '7.30', '07:30 pm'], MESSAGES.clock)
  assert.equal(returnTimeProblem('15:00', '07:30'), null)
  assert.equal(returnTimeProblem('07:30', '07:30'), MESSAGES.returnBeforeDeparture)
  assert.equal(returnTimeProblem('06:00', '07:30'), MESSAGES.returnBeforeDeparture)
  assert.equal(returnTimeProblem('25:00', '07:30'), MESSAGES.clock)
  assert.equal(returnTimeProblem('06:00', ''), null)
})

test('places, districts and routes have letters in them and a sensible length', () => {
  accepts(placeProblem, ['Ganeshguri, Guwahati', 'Boko', 'Kaziranga Gate 2', 'চন্দুবি'])
  rejects(placeProblem, ['', 'AB', '123', '...', 'A'.repeat(201)], MESSAGES.place)
  accepts(districtProblem, ['Kamrup Metropolitan', 'Dima Hasao', 'North-Cachar Hills', 'Kamrup Metro.', 'কামৰূপ'])
  rejects(districtProblem, ['', 'AB', 'Kamrup 1', 'Kamrup (Metro)', 'Kamrup, Assam', 'A'.repeat(81)], MESSAGES.district)
  accepts(routeProblem, ['Guwahati - Boko - Chandubi', 'NH 17', `NH 27 ${'via Boko '.repeat(60)}`.slice(0, 600)])
  rejects(routeProblem, ['', 'NH17', '12345', '- - -', 'A'.repeat(601)], MESSAGES.route)
})

test('the group leader has to be among the passengers, matched without case or extra spaces', () => {
  assert.equal(leaderListedProblem('Ananya Das', ['ananya  das', 'Bo']), null)
  assert.equal(leaderListedProblem(' ananya das ', ['Ananya Das']), null)
  assert.equal(leaderListedProblem('অনন্যা দাস', ['অনন্যা দাস']), null)
  assert.equal(leaderListedProblem('D’Souza', ["d'souza"]), null)
  assert.equal(
    leaderListedProblem('Ananya  Das', ['Bo']),
    "List the group leader, Ananya Das, as a passenger, or change the leader's name.",
  )
  assert.equal(leaderListedProblem('', ['Bo']), null)
})

test('too many passengers are counted against the limit', () => {
  assert.equal(tooManyPassengersMessage(1, 80), 'Remove 1 name: you can list up to 80 passengers.')
  assert.equal(tooManyPassengersMessage(3, 40), 'Remove 3 names: you can list up to 40 passengers.')
})

test("a message several fields on a page share carries the field's name first", () => {
  assert.equal(named('Passenger 3', MESSAGES.firstName), `Passenger 3: ${MESSAGES.firstName}`)
  assert.equal(named('Handyman', null), null)
})

test("each OTP's message says whose OTP it is", () => {
  assert.deepEqual(otpProblems({ applicantOtp: '12', ownerOtp: '12a4' }), [
    { field: 'applicantOtp', message: `Your OTP: ${MESSAGES.otp}` },
    { field: 'ownerOtp', message: `Vehicle owner's OTP: ${MESSAGES.otp}` },
  ])
  assert.deepEqual(otpProblems({ applicantOtp: ' ', ownerOtp: '' }), [
    { field: 'applicantOtp', message: 'Enter your OTP.' },
    { field: 'ownerOtp', message: "Enter the vehicle owner's OTP." },
  ])
  assert.deepEqual(otpProblems({ applicantOtp: '1234', ownerOtp: ' 0987 ' }), [])
})

test('two passengers with the same name are noticed, blank rows are not', () => {
  assert.ok(hasDuplicateNames(['Ananya Das', 'Bo', 'ANANYA  DAS']))
  assert.equal(hasDuplicateNames(['Ananya Das', 'Ananya Dasgupta']), false)
  assert.equal(hasDuplicateNames(['', ' ', 'Bo']), false)
})

test('a validity date can be up to 30 years after the travel date', () => {
  assert.equal(validityLimitProblem('2057-01-10', '2027-01-10'), null)
  assert.equal(validityLimitProblem('2057-01-11', '2027-01-10'), MESSAGES.validityTooFar)
  assert.equal(validityLimitProblem('2058-02-28', '2028-02-29'), null)
  assert.equal(validityLimitProblem('2058-03-01', '2028-02-29'), MESSAGES.validityTooFar)
  assert.equal(validityLimitProblem('2027-02-30', '2027-01-10'), null)
})

test('an OTP is exactly 4 digits', () => {
  accepts(otpProblem, ['1234', ' 0000 ', '0987'])
  rejects(otpProblem, ['', '123', '12345', '12a4', '12 34', '١٢٣٤'], MESSAGES.otp)
})

test('what is saved is shown only when it is valid and differs from what was typed', () => {
  assert.equal(savedAs('as01 bc1234', 'AS01BC1234', null), 'AS01BC1234')
  assert.equal(savedAs('AS01BC1234', 'AS01BC1234', null), null)
  assert.equal(savedAs('as01', 'AS01', MESSAGES.registration), null)
})

test('the longest input allowed matches each limit', () => {
  assert.equal(digitsIn(FIELD_LIMITS.seatingCapacity.max), 3)
  assert.equal(digitsIn(FIELD_LIMITS.challans.max), 3)
  assert.equal(digitsIn(FIELD_LIMITS.unpaidAmount.max), 7)
  assert.ok(FIELD_LIMITS.typedMobile >= '+91 98765 43210'.length)
  assert.ok(FIELD_LIMITS.typedNumber >= 'AS-01/2015/0012345'.length)
})
