import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildRequest, type ApiRequest } from '../src/api/client.ts'
import { createPermitApi } from '../src/api/permit.ts'
import type { Application, PicnicDetails, PicnicLimits } from '../src/api/types.ts'
import { CHANGE_WARNING, changeState, LOCKED_MESSAGE, lockedMessage, TOO_CLOSE_MESSAGE } from '../src/domain/changes.ts'
import { earliestTravelDate } from '../src/domain/district.ts'

const TRIP = { leaderName: 'Fake Leader', travelDate: '2027-01-10' } as PicnicDetails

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
  for (const status of ['DRAFT', 'APPROVED', 'REJECTED', 'WITHDRAWN'] as const) {
    assert.equal(changeState(application(status, false)), null, status)
    assert.equal(changeState(application(status, true)), null, status)
  }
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
