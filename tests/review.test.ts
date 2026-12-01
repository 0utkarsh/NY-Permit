import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reviewMessage } from '../src/domain/review.ts'

const SUBMITTED = '2026-11-28T06:00:00Z'
const at = (timestamp: string) => Date.parse(timestamp)

test('a submitted application says an update is expected within 48 hours', () => {
  const message = reviewMessage(SUBMITTED, at('2026-11-28T07:00:00Z'))
  assert.equal(message, 'Update expected within 48 hours')
  assert.equal(reviewMessage(SUBMITTED, at('2026-11-30T06:00:00Z')), message)
})

test('once the 48 hours are over it does not keep promising them', () => {
  assert.equal(
    reviewMessage(SUBMITTED, at('2026-11-30T06:00:01Z')),
    'Taking longer than the usual 48 hours, still under review',
  )
})

test('without a usable submission time no deadline is worked out', () => {
  for (const unknown of [null, undefined, '', 'not a time']) {
    assert.equal(reviewMessage(unknown), 'Update expected within 48 hours of submission')
  }
})
