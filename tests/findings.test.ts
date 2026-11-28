import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RuleFailure } from '../src/api/types.ts'
import { findingWords, listFor, numberFor } from '../src/domain/findings.ts'
import { clauseOf, documentOf, messageOnCard, readableMessage, stepsFor } from '../src/domain/serverRules.ts'

const ruleFinding = (code: string, conditions: unknown, clause: string | null = '§2'): RuleFailure => ({
  code,
  outcome: 'BLOCK',
  clause,
  conditions,
  message: null,
})

const compares = (operator: string, fact: string, value: unknown) => ({ [operator]: [{ var: fact }, value] })

const licenceRule = {
  and: [
    compares('==', 'vehicle.category', 'CAR'),
    compares('==', 'driver.licenceClassKnown', true),
    { '!': [{ in: [{ var: 'driver.licenceClass' }, ['LMV', 'LMV-NT']] }] },
  ],
}

test("a district rule's finding is worded from its code and the rule's own numbers", () => {
  assert.equal(
    readableMessage(ruleFinding('LEAD_TIME', compares('<', 'trip.daysAhead', 7), '§3.1')),
    'Apply at least 7 days before the travel date.',
  )
  assert.equal(readableMessage(ruleFinding('LEAD_TIME', compares('<', 'trip.daysAhead', 3))), 'Apply at least 3 days before the travel date.')
  assert.equal(readableMessage(ruleFinding('LATE_RETURN', compares('>', 'trip.returnMinutes', 1080))), 'The group must be home by 18:00.')
  assert.equal(readableMessage(ruleFinding('EARLY_DEPARTURE', compares('<', 'trip.departureMinutes', 420))), 'Leave at 07:00 or later.')
  assert.equal(
    readableMessage(ruleFinding('CHALLAN_COUNT', compares('>=', 'challans.onRecord', 3))),
    'The vehicle has 3 or more challans on record, paid or unpaid.',
  )
  assert.equal(
    readableMessage(ruleFinding('EXCLUDED_VEHICLE', { in: [{ var: 'vehicle.category' }, ['GOODS', 'TRUCK', 'TRACTOR', 'TRAILER']] })),
    'Goods vehicle, truck, tractor and trailer cannot carry picnic passengers.',
  )
  assert.equal(
    readableMessage(ruleFinding('LICENCE_CLASS_CAR', licenceRule, '§3.3')),
    'The licence class does not cover a car. Accepted classes: LMV, LMV-NT.',
  )
})

test('a finding whose rule has an unexpected shape still gets words', () => {
  assert.equal(readableMessage(ruleFinding('LEAD_TIME', null)), 'The travel date is too soon.')
  assert.equal(readableMessage(ruleFinding('LICENCE_CLASS_BUS', {})), 'The licence class does not cover this vehicle.')
  assert.equal(
    readableMessage(ruleFinding('NEW_DISTRICT_RULE', compares('==', 'trip.destinationDistrict', 'Dima Hasao'))),
    'This trip does not meet a district rule (new district rule).',
  )
})

test('a finding the server words itself keeps its message, with document codes named', () => {
  const missing: RuleFailure = { code: 'DOCUMENT_MISSING', outcome: 'BLOCK', clause: '§3.2', conditions: null, message: 'RC: photo is missing.' }
  assert.equal(documentOf(missing), 'RC')
  assert.equal(readableMessage(missing), 'Registration certificate (RC): photo is missing.')
  assert.equal(messageOnCard(missing), 'Photo is missing.')
  const form: RuleFailure = { code: 'FORM_INVALID', clause: 'FORM', message: 'Driver mobile: enter 10 digits.' }
  assert.equal(findingWords(form), 'Driver mobile: enter 10 digits.')
})

test('a finding with no message or clause does not break the pages that list it', () => {
  const finding = ruleFinding('RETURN_TOO_SOON', compares('<', 'trip.minutesAtSpot', 0), null)
  assert.equal(documentOf(finding), null)
  assert.equal(messageOnCard(finding), 'The return time leaves no time at the picnic spot after driving there and back.')
  assert.equal(clauseOf(finding), null)
  assert.equal(clauseOf({ code: 'FORM_INVALID', clause: 'FORM', message: 'x' }), null)
  assert.equal(clauseOf(ruleFinding('LATE_RETURN', null, '§2')), '§2')
})

test('new rule codes lead back to the step that can fix them', () => {
  assert.deepEqual(stepsFor(ruleFinding('LICENCE_CLASS_BUS', null)), ['driver'])
  assert.deepEqual(stepsFor(ruleFinding('TOO_MANY_PASSENGERS', null)), ['passengers'])
  assert.deepEqual(stepsFor(ruleFinding('TOO_FAR_AHEAD', null)), ['trip'])
  assert.deepEqual(stepsFor(ruleFinding('NEW_DISTRICT_RULE', null)), [])
})

test("a rule's numbers and lists are read from its conditions", () => {
  const nearDeadline = { and: [compares('>=', 'scan.minutes', 1050), compares('<=', 'scan.minutes', 1080)] }
  assert.equal(numberFor(nearDeadline, 'scan.minutes'), 1050)
  assert.equal(numberFor(nearDeadline, 'scan.minutes', ['<=']), 1080)
  assert.deepEqual(listFor(licenceRule, 'driver.licenceClass'), ['LMV', 'LMV-NT'])
  assert.equal(numberFor('not a rule', 'trip.daysAhead'), null)
})
