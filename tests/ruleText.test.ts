import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RuleFailure } from '../src/api/types.ts'
import {
  clauseOf,
  documentOf,
  failureKey,
  failuresOnlyFor,
  messageOnCard,
  readableMessage,
  stepsFor,
} from '../src/domain/serverRules.ts'

const rule = (code: string, conditions: unknown = null, more: Partial<RuleFailure> = {}): RuleFailure => ({
  code,
  outcome: 'BLOCK',
  clause: '§2',
  conditions,
  message: null,
  ...more,
})
const compare = (operator: string, fact: string, value: unknown) => ({ [operator]: [{ var: fact }, value] })
const licence = (category: string, classes: string[]) => ({
  and: [
    compare('==', 'vehicle.category', category),
    compare('==', 'driver.licenceClassKnown', true),
    { '!': [compare('in', 'driver.licenceClass', classes)] },
  ],
})

test('a message from the server is shown as it is', () => {
  const failure = rule('DUPLICATE', compare('<', 'trip.daysAhead', 7), { message: 'As sent.' })
  assert.equal(readableMessage(failure), 'As sent.')
})

test('numbers are read from the conditions', () => {
  const text = (code: string, operator: string, fact: string, value: unknown) =>
    readableMessage(rule(code, compare(operator, fact, value)))
  assert.equal(text('LEAD_TIME', '<', 'trip.daysAhead', 9), 'Apply at least 9 days before the trip.')
  assert.equal(text('LEAD_TIME', '<=', 'trip.daysAhead', 0), 'Apply at least 1 day before the trip.')
  assert.equal(text('TOO_FAR_AHEAD', '>', 'trip.monthsAhead', 4), 'Choose a travel date within the next 4 months.')
  assert.equal(text('EARLY_DEPARTURE', '<', 'trip.departureMinutes', 435), 'Departure cannot be before 07:15 IST.')
  assert.equal(text('LATE_RETURN', '>', 'trip.returnMinutes', 1080), 'The group must be home by 18:00 IST.')
  assert.equal(text('CHALLAN_COUNT', '>=', 'challans.onRecord', 5), 'There can be at most 4 challans on record, even if they are paid.')
  assert.equal(text('UNPAID_CHALLAN', '>', 'challans.unpaid', 0), 'Every unpaid challan must be paid.')
  assert.equal(text('TOO_MANY_PASSENGERS', '>', 'group.passengers', 30), 'The number of passengers must be at most 30.')
  assert.equal(text('RETURN_TOO_SOON', '<', 'trip.minutesAtSpot', 0), 'The return is too soon for the drive there and back.')
  assert.equal(
    text('EXCLUDED_VEHICLE', 'in', 'vehicle.category', ['GOODS', 'TRUCK']),
    'These types of vehicle are not allowed: goods vehicle, truck.',
  )
})

test('each licence rule names the classes it asks for and goes to the driver step', () => {
  for (const [code, category, vehicle] of [
    ['LICENCE_CLASS_CAR', 'CAR', 'a car'],
    ['LICENCE_CLASS_SUV_VAN', 'SUV_VAN', 'an SUV or van'],
    ['LICENCE_CLASS_TRAVELLER', 'TRAVELLER', 'a traveller'],
    ['LICENCE_CLASS_BUS', 'BUS', 'a bus'],
  ] as const) {
    const failure = rule(code, licence(category, ['TRANS', 'X1']))
    assert.equal(readableMessage(failure), `For ${vehicle}, the driver's licence class must be one of: TRANS, X1.`)
    assert.deepEqual(stepsFor(failure), ['driver'])
    // Still a sentence when the conditions cannot be read.
    assert.match(readableMessage(rule(code)), /licence class does not cover/)
  }
  assert.equal(readableMessage(rule('LICENCE_NOT_COVERED')), "The driver's licence must cover this vehicle.")
  assert.deepEqual(stepsFor(rule('LICENCE_NOT_COVERED')), ['driver'])
})

test('a rule a district added is put into words and sent to the steps it is about', () => {
  const single = rule('SHORT_TRIPS', compare('>', 'trip.driveMinutes', 40))
  assert.equal(readableMessage(single), 'The driving time one way must be at most 40 minutes.')
  assert.deepEqual(stepsFor(single), ['trip'])
  const both = rule('BIG_BUS', {
    and: [compare('==', 'vehicle.category', 'BUS'), compare('>', 'group.passengers', 50)],
  })
  assert.equal(
    readableMessage(both),
    'Not allowed together: the type of vehicle is Bus; and the number of passengers is more than 50.',
  )
  assert.deepEqual(stepsFor(both), ['vehicle', 'passengers'])
  const seats = rule('SEATS', compare('>', 'group.passengers', { var: 'vehicle.seatingCapacity' }))
  assert.equal(readableMessage(seats), 'Not allowed: the number of passengers is more than the seating capacity.')
  assert.equal(
    readableMessage(rule('NO_SUSPENDED', compare('!=', 'driver.suspended', false))),
    "Not allowed: the driver's licence is suspended.",
  )
})

test('anything not understood still gets a sentence, and no step', () => {
  for (const conditions of [null, undefined, 7, 'x', [], {}, { and: [] }, { '<': [] }, { '<': null }, { '!': {} }, { or: [{}] },
    compare('<', 'weather.rain', 3), compare('in', 'vehicle.category', 'BUS'), compare('==', 'driver.suspended', 'yes'),
    { and: [compare('<', 'trip.daysAhead', 7), compare('==', 'constructor', 1)] }]) {
    for (const code of ['MONSOON', 'constructor']) {
      const failure = rule(code, conditions)
      assert.equal(readableMessage(failure), `Your application does not meet a district rule (${code}).`)
      assert.equal(messageOnCard(failure), readableMessage(failure))
    }
  }
  assert.deepEqual(stepsFor(rule('constructor')), [])
  assert.equal(readableMessage(rule('X', null, { message: ' ' })), 'Your application does not meet a district rule (X).')
  assert.equal(readableMessage(rule('X', null, { outcome: 'ESCALATE' })), 'A district rule applies to your application (X).')
})

test('a failure with no message or clause is safe everywhere it is shown', () => {
  const document = rule('DOCUMENT_EXPIRED')
  assert.equal(documentOf(document), null)
  assert.equal(documentOf(rule('DOCUMENT_EXPIRED', null, { message: 'no colon' })), null)
  assert.equal(clauseOf(rule('X', null, { clause: null })), null)
  assert.equal(clauseOf(rule('X', null, { clause: 'FORM' })), null)
  assert.equal(clauseOf(rule('X')), '§2')
  assert.notEqual(failureKey(rule('A')), failureKey(rule('B')))
  assert.equal(failuresOnlyFor('trip', [rule('LEAD_TIME'), rule('TOO_FAR_AHEAD')]).length, 2)
})
