import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  encodeWithinLimit,
  encodingPlan,
  fitWithin,
  MAX_BYTES,
  rejectionFor,
  sniffFileKind,
  type Encoding,
} from '../src/photos/decide.ts'

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(
    values.flatMap((value) =>
      typeof value === 'string' ? Array.from(value, (c) => c.charCodeAt(0)) : [value],
    ),
  )

test('the file kind comes from its first bytes', () => {
  assert.equal(sniffFileKind(bytes(0xff, 0xd8, 0xff, 0xe1)), 'image/jpeg')
  assert.equal(sniffFileKind(bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a)), 'image/png')
  assert.equal(sniffFileKind(bytes('%PDF-1.7')), 'pdf')
  assert.equal(sniffFileKind(bytes(0, 0, 0, 24, 'ftypheic')), 'heic')
  assert.equal(sniffFileKind(bytes('GIF89a')), 'other')
  assert.equal(sniffFileKind(bytes()), 'other')
})

test('a refused PDF says that PDFs are not accepted yet', () => {
  assert.match(rejectionFor('pdf'), /PDF files are not accepted yet/)
})

test('large photos shrink to the longest side and keep their shape', () => {
  assert.deepEqual(fitWithin({ width: 4000, height: 3000 }, 2000), { width: 2000, height: 1500 })
  assert.deepEqual(fitWithin({ width: 3000, height: 4000 }, 2000), { width: 1500, height: 2000 })
  assert.deepEqual(fitWithin({ width: 800, height: 600 }, 2000), { width: 800, height: 600 })
  assert.deepEqual(fitWithin({ width: 10000, height: 1 }, 2000), { width: 2000, height: 1 })
})

test('only a PNG source is first tried as PNG, and quality drops before size', () => {
  assert.equal(encodingPlan('image/png')[0]?.type, 'image/png')
  const jpeg = encodingPlan('image/jpeg')
  assert.ok(jpeg.every((step) => step.type === 'image/jpeg'))
  assert.deepEqual(
    jpeg.map((step) => [step.maxSide, step.quality]),
    [
      [2000, 0.9],
      [2000, 0.8],
      [1600, 0.8],
    ],
  )
})

test('the first encoding within the limit is used, the limit itself included', async () => {
  const sizes = [MAX_BYTES + 1, MAX_BYTES, 10]
  const tried: Encoding[] = []
  const chosen = await encodeWithinLimit(encodingPlan('image/jpeg'), (encoding) => {
    tried.push(encoding)
    return Promise.resolve({ size: sizes[tried.length - 1] ?? 0 })
  })
  assert.equal(tried.length, 2)
  assert.equal(chosen?.result.size, MAX_BYTES)
  assert.equal(chosen.encoding.quality, 0.8)
})

test('a photo that never fits is not sent', async () => {
  const chosen = await encodeWithinLimit(encodingPlan('image/png'), () =>
    Promise.resolve({ size: MAX_BYTES + 1 }),
  )
  assert.equal(chosen, null)
})
