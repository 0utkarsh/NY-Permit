import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PicnicLimits } from '../src/api/types.ts'
import {
  dcDecides,
  DEFAULT_EMERGENCY_CONTACTS,
  emergencyContacts,
  homeByPhrase,
  maxPassengers,
  monthsAhead,
  noticeNeeded,
  returnRule,
  telHref,
  travelWindow,
  travelWindowPhrase,
  unpaidChallansBlock,
} from '../src/domain/district.ts'
import { DEFAULT_DRIVE_BOUNDARIES } from '../src/domain/driveTime.ts'

// A server that predates the district settings sends none of them.
const OLDER: PicnicLimits = {
  earliestTravelDate: '2027-01-05',
  earliestDepartureAt: '2027-01-05T01:30:00Z',
  earliestDepartureTime: '07:00',
  standardDriveMinutes: 60,
  maxDriveMinutes: 90,
  blockingChallanCount: 3,
  excludedVehicleCategories: [],
  crewTakesSeats: true,
}

test("without the district's settings, today's rules apply", () => {
  assert.equal(noticeNeeded(OLDER), 'at least 7 days before')
  assert.deepEqual(returnRule(OLDER), { time: '18:00', bySunset: false })
  assert.equal(homeByPhrase(OLDER), 'by 18:00 IST')
  assert.equal(dcDecides(OLDER), false)
  assert.equal(dcDecides(null), false)
  assert.equal(dcDecides(DEFAULT_DRIVE_BOUNDARIES), false)
  assert.equal(maxPassengers(OLDER), 80)
  assert.equal(maxPassengers(null), 80)
  assert.equal(unpaidChallansBlock(OLDER), true)
  assert.equal(unpaidChallansBlock(null), true)
  assert.deepEqual(emergencyContacts(OLDER), [
    { label: 'Police', number: '112' },
    { label: 'Ambulance', number: '108' },
  ])
  assert.equal(emergencyContacts(null), DEFAULT_EMERGENCY_CONTACTS)
})

test("the district's settings are followed when they are sent", () => {
  const district: PicnicLimits = {
    ...OLDER,
    leadTimeDays: 3,
    returnByTime: '17:15',
    returnBySunset: false,
    dcApprovalRequired: false,
    maxPassengers: 40,
    requireZeroUnpaidChallans: false,
    emergencyContacts: [{ label: 'Control room', number: '0361 254 0000' }],
  }
  assert.equal(noticeNeeded(district), 'at least 3 days before')
  assert.equal(homeByPhrase(district), 'by 17:15 IST')
  assert.equal(dcDecides(district), false)
  assert.equal(dcDecides({ ...district, dcApprovalRequired: true }), true)
  assert.equal(maxPassengers(district), 40)
  assert.equal(unpaidChallansBlock(district), false)
  assert.deepEqual(emergencyContacts(district), [{ label: 'Control room', number: '0361 254 0000' }])
})

test('sunset is mentioned only when the district uses it', () => {
  const sunset = { ...OLDER, returnByTime: '18:00', returnBySunset: true }
  assert.equal(homeByPhrase(sunset), 'by sunset or 18:00 IST, whichever is earlier')
  assert.doesNotMatch(homeByPhrase({ ...sunset, returnBySunset: false }), /sunset/)
})

test('the notice reads naturally for one day and for none', () => {
  assert.equal(noticeNeeded({ ...OLDER, leadTimeDays: 1 }), 'at least 1 day before')
  assert.equal(noticeNeeded({ ...OLDER, leadTimeDays: 0 }), 'any time before')
})

test("the latest travel date is the server's, or 6 calendar months from today without it", () => {
  assert.deepEqual(travelWindow(OLDER, '2026-11-28'), {
    today: '2026-11-28',
    latestTravelDate: '2027-05-28',
    maxAdvanceMonths: 6,
  })
  assert.deepEqual(travelWindow(null, '2026-08-31'), {
    today: '2026-08-31',
    latestTravelDate: '2027-02-28',
    maxAdvanceMonths: 6,
  })
  assert.deepEqual(travelWindow({ ...OLDER, maxAdvanceMonths: 3 }, '2026-11-28').latestTravelDate, '2027-02-28')
  assert.deepEqual(travelWindow({ ...OLDER, maxAdvanceMonths: 1, latestTravelDate: '2026-12-29' }, '2026-11-28'), {
    today: '2026-11-28',
    latestTravelDate: '2026-12-29',
    maxAdvanceMonths: 1,
  })
  assert.equal(travelWindow({ ...OLDER, latestTravelDate: 'soon' }, '2026-11-28').latestTravelDate, '2027-05-28')
})

test('the travel date window reads naturally', () => {
  assert.equal(travelWindowPhrase(OLDER), 'Between 7 days and 6 months ahead.')
  assert.equal(travelWindowPhrase({ ...OLDER, leadTimeDays: 1, maxAdvanceMonths: 1 }), 'Between 1 day and 1 month ahead.')
  assert.equal(travelWindowPhrase({ ...OLDER, leadTimeDays: 0, maxAdvanceMonths: 3 }), 'Up to 3 months ahead.')
  assert.equal(monthsAhead(null), '6 months')
})

test('emergency numbers fall back to 112 and 108 when the district lists none that can be dialled', () => {
  assert.equal(emergencyContacts({ ...OLDER, emergencyContacts: [] }), DEFAULT_EMERGENCY_CONTACTS)
  assert.equal(
    emergencyContacts({ ...OLDER, emergencyContacts: [{ label: 'Helpline', number: 'to follow' }] }),
    DEFAULT_EMERGENCY_CONTACTS,
  )
})

test('a number dials as written, without its spaces or dashes', () => {
  assert.equal(telHref('112'), 'tel:112')
  assert.equal(telHref('0361 254-0000'), 'tel:03612540000')
  assert.equal(telHref('+91 361 254 0000'), 'tel:+913612540000')
})
