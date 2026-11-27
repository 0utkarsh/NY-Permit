import assert from 'node:assert/strict'
import { test } from 'node:test'
import { driveTimeGroups, OVER_MAXIMUM } from '../src/domain/driveTime.ts'
import { LICENCE_CHOICES, licenceFields, licenceValue, OTHER_LICENCE } from '../src/domain/licence.ts'

const values = (groups: ReturnType<typeof driveTimeGroups>) =>
  groups.map((group) => group.options.map((option) => option.value))

test('driving times come in five-minute steps in two groups that do not overlap', () => {
  const groups = driveTimeGroups({ standardDriveMinutes: 60, maxDriveMinutes: 90 }, [])
  const [normal = [], needsDc = [], tooLong = []] = values(groups)
  assert.deepEqual([normal[0], normal.at(-1), normal.length], ['5', '60', 12])
  assert.deepEqual([needsDc[0], needsDc.at(-1), needsDc.length], ['65', '90', 6])
  assert.deepEqual(tooLong, [OVER_MAXIMUM])
  assert.deepEqual(
    groups.map((group) => group.label),
    ['Up to 60 minutes', '61 to 90 minutes - needs District Commissioner approval', 'Too long'],
  )
  assert.equal(groups[2]?.options[0]?.label, 'More than 90 minutes - not permitted')
})

test("the group boundaries are the server's", () => {
  const groups = driveTimeGroups({ standardDriveMinutes: 45, maxDriveMinutes: 75 }, [])
  const [normal, needsDc] = values(groups)
  assert.equal(normal?.at(-1), '45')
  assert.deepEqual([needsDc?.[0], needsDc?.at(-1)], ['50', '75'])
  assert.match(groups[1]?.label ?? '', /^46 to 75 minutes/)
})

test("a saved draft's own value stays selectable, in its group and once only", () => {
  const groups = driveTimeGroups({ standardDriveMinutes: 60, maxDriveMinutes: 90 }, ['42', '61', '120', '45', '', 'over'])
  const [normal = [], needsDc = [], tooLong = []] = values(groups)
  assert.deepEqual(normal.slice(7, 10), ['40', '42', '45'])
  assert.equal(needsDc[0], '61')
  assert.deepEqual(tooLong, ['120', OVER_MAXIMUM])
  assert.equal(normal.filter((value) => value === '45').length, 1)
})

test('a listed licence class is stored as its code', () => {
  for (const code of ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', 'MPV', 'HPMV', 'HMV']) {
    assert.ok(LICENCE_CHOICES.some((choice) => choice.value === code))
    assert.deepEqual(licenceFields(code), { licenceClass: code, licenceClassOther: '' })
    assert.equal(licenceValue(code, 'left over text'), code)
  }
  assert.equal(LICENCE_CHOICES.at(-1)?.value, OTHER_LICENCE)
})

test("another class, such as an older draft's, is kept as typed under Other", () => {
  for (const stored of ['LMV and TRANS', 'lmv', 'toString']) {
    const fields = licenceFields(stored)
    assert.deepEqual(fields, { licenceClass: OTHER_LICENCE, licenceClassOther: stored })
    assert.equal(licenceValue(fields.licenceClass, fields.licenceClassOther), stored)
  }
  assert.equal(licenceValue(OTHER_LICENCE, '  3W-CAB '), '3W-CAB')
  assert.deepEqual(licenceFields(''), { licenceClass: '', licenceClassOther: '' })
})
