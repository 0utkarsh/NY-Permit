import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildRequest, type ApiRequest } from '../src/api/client.ts'
import { createPermitApi } from '../src/api/permit.ts'
import type { Application, PicnicDetails, PicnicLimits } from '../src/api/types.ts'
import {
  attemptsMessage,
  canSubmit,
  CHANGE_WARNING,
  changeState,
  lastTravelDate,
  LOCKED_MESSAGE,
  lockedMessage,
  rejectionsOf,
  RESUBMITTED_MESSAGE,
  TOO_CLOSE_MESSAGE,
} from '../src/domain/changes.ts'
import { earliestTravelDate } from '../src/domain/district.ts'

const TRIP = { leaderFirstName: 'Fake', leaderLastName: 'Leader', travelDate: '2027-01-10' } as PicnicDetails

const application = (status: Application['status'], editable?: boolean, picnic: PicnicDetails | null = TRIP) => ({
  status,
  details: { picnic },
  ...(editable === undefined ? {} : { editable }),
})

test('a submitted application can be changed only while the server says it is editable', () => {
  assert.equal(changeState(application('SUBMITTED', true)), 'open')
  assert.equal(changeState(application('SUBMITTED', false)), 'locked')
  assert.equal(changeState(application('SUBMITTED')), null)
  assert.equal(changeState(application('SUBMITTED', true, null)), null)
  for (const status of ['DRAFT', 'APPROVED', 'WITHDRAWN'] as const) {
    assert.equal(changeState(application(status, false)), null, status)
    assert.equal(changeState(application(status, true)), null, status)
  }
})

test('a rejected application can be edited only while the server says it is editable', () => {
  assert.equal(changeState(application('REJECTED', true)), 'reapply')
  assert.equal(canSubmit(application('REJECTED', true)), true)
  // Attempts used up, the departure passed, or an older server. Attempts left alone decide nothing.
  for (const closed of [application('REJECTED', false), application('REJECTED')]) {
    assert.equal(changeState(closed), null)
    assert.equal(canSubmit({ ...closed, resubmissionsLeft: 2 } as Application), false)
  }
  assert.equal(canSubmit(application('DRAFT')), true)
  for (const status of ['SUBMITTED', 'APPROVED', 'WITHDRAWN'] as const) {
    assert.equal(canSubmit(application(status, true)), false, status)
  }
})

test('a resubmitted application cannot be taken back, and is not said to be open with an official', () => {
  const resubmitted = {
    ...application('SUBMITTED', false),
    rejections: [{ reason: 'Blurred', rejectedAt: '2026-12-01T06:00:00Z' }],
  }
  assert.equal(changeState(resubmitted), 'resubmitted')
  assert.equal(changeState({ ...resubmitted, editable: true }), 'resubmitted')
  assert.doesNotMatch(RESUBMITTED_MESSAGE, /official/i)
  assert.match(RESUBMITTED_MESSAGE, /withdraw/)
})

test('every past reason is kept after resubmission, and an older server still shows its one reason', () => {
  const rejections = [
    { reason: 'First', rejectedAt: '2026-12-01T06:00:00Z' },
    { reason: 'Second', rejectedAt: '2026-12-02T06:00:00Z' },
  ]
  assert.deepEqual(rejectionsOf({ status: 'SUBMITTED', rejections, decisionReason: null, decidedAt: null }), rejections)
  const decision = { decisionReason: 'Only', decidedAt: '2026-12-01T06:00:00Z' }
  assert.deepEqual(rejectionsOf({ status: 'REJECTED', ...decision }), [
    { reason: 'Only', rejectedAt: decision.decidedAt },
  ])
  assert.deepEqual(rejectionsOf({ status: 'APPROVED', rejections: [], ...decision }), [])
})

test('only a rejected application is held to its last saved travel date', () => {
  assert.equal(lastTravelDate(application('REJECTED', true) as Application), '2027-01-10')
  assert.equal(lastTravelDate(application('DRAFT') as Application), null)
  assert.equal(lastTravelDate(null), null)
})

test('the attempts left are stated only when there are some', () => {
  assert.match(attemptsMessage(1) ?? '', /last attempt/)
  assert.match(attemptsMessage(2) ?? '', /2 attempts left/)
  assert.equal(attemptsMessage(0), null)
  assert.equal(attemptsMessage(undefined), null)
})

test('a locked application says the trip is too close inside the notice period, otherwise that an official has it', () => {
  assert.equal(lockedMessage('2026-12-04', '2026-12-05'), TOO_CLOSE_MESSAGE)
  assert.equal(lockedMessage('2026-11-28', '2026-12-05'), TOO_CLOSE_MESSAGE)
  assert.equal(lockedMessage('2026-12-05', '2026-12-05'), LOCKED_MESSAGE)
  assert.equal(lockedMessage('2027-01-10', '2026-12-05'), LOCKED_MESSAGE)
  assert.equal(lockedMessage(null, '2026-12-05'), LOCKED_MESSAGE)
})

test("the notice period is the server's, or today plus the default notice when the limits could not be loaded", () => {
  assert.equal(earliestTravelDate({ earliestTravelDate: '2026-12-10' } as PicnicLimits, '2026-11-28'), '2026-12-10')
  assert.equal(earliestTravelDate(null, '2026-11-28'), '2026-12-05')
  assert.equal(earliestTravelDate(null, '2026-12-28'), '2027-01-04')
})

test('the words are the agreed ones', () => {
  assert.equal(
    CHANGE_WARNING,
    'This takes your application out of the review queue. You will need to submit it again, with new OTPs.',
  )
  assert.equal(
    LOCKED_MESSAGE,
    'An official has started reviewing your application, so it can no longer be changed. You can still withdraw it.',
  )
  assert.equal(TOO_CLOSE_MESSAGE, 'Your trip is too close to change this application now. You can still withdraw it.')
})

test('taking an application back to change sends its details unchanged to the update request', async () => {
  const requests: ApiRequest[] = []
  const api = createPermitApi((request) => {
    requests.push(request)
    return Promise.resolve({ result: 'Success' })
  })
  await api.updateApplication('app 1', TRIP)
  const [request] = requests
  assert.ok(request)
  const { url, init } = buildRequest(request)
  assert.equal(url, '/ui/permit/application/app%201')
  assert.equal(init.method, 'PUT')
  assert.equal(init.body, JSON.stringify({ details: { picnic: TRIP } }))
})
