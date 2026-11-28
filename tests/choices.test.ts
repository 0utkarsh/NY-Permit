import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DEFAULT_DRIVE_BOUNDARIES,
  driveTierChoices,
  driveTierLabel,
  driveTierOf,
  longDriveWarning,
} from '../src/domain/driveTime.ts'
import type { LicenceClassesByCategory } from '../src/api/types.ts'
import {
  asksCover,
  coveringClasses,
  DEFAULT_LICENCE_CLASSES_BY_CATEGORY,
  licenceChoices,
  licenceClassHint,
  licenceFields,
  licenceRules,
  licenceValue,
  mappedCover,
  OTHER_LICENCE,
  shownLicenceClass,
  type LicenceChoice,
  type LicenceRules,
} from '../src/domain/licence.ts'

const SOP = { standardDriveMinutes: 60, maxDriveMinutes: 90 }

const DEFAULTS = licenceRules(null)
const SERVER_CLASSES = ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', 'MPV', 'HPMV', 'HMV', 'MCWG', 'MCWOG', 'MGV', 'HGMV', 'HTV', 'PSV BUS']
const district = (licenceClasses: string[], licenceClassesByCategory?: LicenceClassesByCategory): LicenceRules =>
  licenceRules({ licenceClasses, licenceClassesByCategory })
const values = (choices: LicenceChoice[]) => choices.map((choice) => choice.value)

test('driving time is one of three bands, each sending a fixed number of minutes', () => {
  const choices = driveTierChoices(SOP)
  assert.deepEqual(
    choices.map((choice) => [choice.tier, choice.value, choice.title]),
    [
      ['standard', '60', 'Up to 60 minutes'],
      ['dc', '90', '61 to 90 minutes'],
      ['over', '91', 'More than 90 minutes'],
    ],
  )
})

test("the band boundaries are the server's", () => {
  const choices = driveTierChoices({ standardDriveMinutes: 45, maxDriveMinutes: 75 })
  assert.deepEqual(
    choices.map((choice) => choice.title),
    ['Up to 45 minutes', '46 to 75 minutes', 'More than 75 minutes'],
  )
  assert.deepEqual(choices.map((choice) => choice.value), ['45', '75', '76'])
})

test("a saved draft's exact minutes fall in their band", () => {
  assert.deepEqual(
    ['42', '60', '61', '90', '91', '120', '', 'abc'].map((value) => driveTierOf(value, SOP)),
    ['standard', 'standard', 'dc', 'dc', 'over', 'over', null, null],
  )
  assert.equal(driveTierLabel('42', SOP), 'Up to 60 minutes')
  assert.equal(driveTierLabel('', SOP), null)
})

test('a drive over the maximum is allowed with a warning that names the limit and who decides', () => {
  assert.match(longDriveWarning(90, true), /longer than the 90 minutes/)
  assert.match(longDriveWarning(90, true), /You can still apply, and the District Commissioner decides/)
  assert.match(longDriveWarning(90, false), /You can still apply, and the District Transport Officer decides/)
  assert.doesNotMatch(longDriveWarning(90, false), /Commissioner/)
})

test('the District Commissioner is named only while the district sends long drives there', () => {
  const descriptions = (dcApprovalRequired?: boolean) =>
    driveTierChoices({ ...SOP, ...(dcApprovalRequired === undefined ? {} : { dcApprovalRequired }) }).map(
      (choice) => choice.description,
    )
  assert.match(descriptions(true)[1] ?? '', /District Commissioner's approval/)
  assert.deepEqual(descriptions(false), descriptions())
  const officer = descriptions(false)
  assert.ok(officer.every((description) => !description.includes('Commissioner')))
  assert.equal(officer[1], 'The District Transport Officer decides.')
  assert.match(officer[2] ?? '', /You can still apply, and the District Transport Officer decides/)
  assert.deepEqual(
    driveTierChoices({ ...SOP, dcApprovalRequired: false }).map((choice) => choice.value),
    ['60', '90', '91'],
  )
})

test('without a DC route, driving time is two bands split at the longest drive the rules allow', () => {
  const district = { standardDriveMinutes: 90, maxDriveMinutes: 90, dcApprovalRequired: false }
  assert.deepEqual(
    driveTierChoices(district).map((choice) => [choice.tier, choice.value, choice.title, choice.description]),
    [
      ['standard', '90', 'Up to 90 minutes', 'The District Transport Officer decides.'],
      [
        'over',
        '91',
        'More than 90 minutes',
        'Longer than the picnic rules allow. You can still apply, and the District Transport Officer decides.',
      ],
    ],
  )
  assert.deepEqual(
    ['42', '60', '90', '91'].map((value) => driveTierOf(value, district)),
    ['standard', 'standard', 'standard', 'over'],
  )
  assert.deepEqual(driveTierChoices(DEFAULT_DRIVE_BOUNDARIES), driveTierChoices(district))
})

test('a listed licence class is stored as its code', () => {
  const choices = licenceChoices(DEFAULTS, '')
  for (const code of ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', 'MPV', 'HPMV', 'HMV', 'PSV BUS']) {
    assert.ok(choices.some((choice) => choice.value === code))
    assert.deepEqual(licenceFields(code), { licenceClass: code, licenceClassOther: '' })
    assert.equal(licenceValue(code, 'left over text'), code)
  }
  assert.equal(choices.length, 9)
  assert.deepEqual(choices.at(-1), { value: OTHER_LICENCE, label: 'Other (type it as on the licence)' })
})

test("the licence choices are the district's, with readable labels where the class is known", () => {
  const choices = licenceChoices(district(['HMV', 'PSV BUS', 'E-RICKSHAW', ' HMV ', '', OTHER_LICENCE]), '')
  assert.deepEqual(choices, [
    { value: 'HMV', label: 'HMV - heavy motor vehicle' },
    { value: 'PSV BUS', label: 'PSV BUS - public service vehicle, bus' },
    { value: 'E-RICKSHAW', label: 'E-RICKSHAW' },
    { value: OTHER_LICENCE, label: 'Other (type it as on the licence)' },
  ])
  assert.equal(licenceChoices(district([]), '').length, licenceChoices(DEFAULTS, '').length)
})

test('a chosen class the district list does not have is still offered, so it shows', () => {
  const offered = (chosen: string) => values(licenceChoices(district(['HMV']), '', chosen))
  assert.deepEqual(offered('LMV'), ['HMV', 'LMV', OTHER_LICENCE])
  assert.deepEqual(offered('HMV'), ['HMV', OTHER_LICENCE])
  assert.deepEqual(offered(''), ['HMV', OTHER_LICENCE])
  assert.deepEqual(offered(OTHER_LICENCE), ['HMV', OTHER_LICENCE])
  assert.equal(licenceChoices(district(['HMV']), '', 'LMV')[1]?.label, 'LMV - light motor vehicle')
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

test('a district class saved under "Other" is shown as that class, and empty lists use the defaults', () => {
  const rules = district(['LMV', 'E-RICKSHAW'])
  const stored = licenceFields('E-RICKSHAW')
  assert.equal(shownLicenceClass(rules, stored.licenceClass, stored.licenceClassOther), 'E-RICKSHAW')
  assert.equal(shownLicenceClass(district(['LMV']), stored.licenceClass, stored.licenceClassOther), OTHER_LICENCE)
  assert.equal(shownLicenceClass(rules, 'LMV', ''), 'LMV')
  assert.deepEqual(values(licenceChoices(district([]), '')), values(licenceChoices(DEFAULTS, '')))
})

test('only the classes that cover the chosen type of vehicle are listed, in the district order, then Other', () => {
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'CAR')), ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', OTHER_LICENCE])
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'SUV_VAN')), ['LMV', 'LMV-NT', 'LMV-TR', 'TRANS', OTHER_LICENCE])
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'TRAVELLER')), ['LMV-TR', 'TRANS', 'MPV', 'PSV BUS', OTHER_LICENCE])
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'BUS')), ['TRANS', 'HPMV', 'HMV', 'PSV BUS', OTHER_LICENCE])
  const server = district(SERVER_CLASSES, { BUS: ['PSV BUS', ' HMV ', 'E-RICKSHAW'] })
  assert.deepEqual(values(licenceChoices(server, 'BUS')), ['HMV', 'PSV BUS', OTHER_LICENCE])
  assert.deepEqual(coveringClasses(server, 'BUS'), ['HMV', 'PSV BUS'])
})

test('with no type of vehicle yet, or a type with no mapping, every district class is listed', () => {
  const every = values(licenceChoices(DEFAULTS, ''))
  assert.equal(every.length, 9)
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'TRACTOR')), every)
  assert.deepEqual(values(licenceChoices(district(SERVER_CLASSES, {}), 'CAR')), [...SERVER_CLASSES, OTHER_LICENCE])
  assert.equal(coveringClasses(DEFAULTS, ''), null)
  assert.equal(coveringClasses(DEFAULTS, 'GOODS'), null)
  assert.deepEqual(values(licenceChoices(district(SERVER_CLASSES, { CAR: [] }), 'CAR')), [OTHER_LICENCE])
})

test('a saved class that does not cover the type of vehicle stays in the list, so it shows', () => {
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'BUS', 'LMV')), ['TRANS', 'HPMV', 'HMV', 'PSV BUS', 'LMV', OTHER_LICENCE])
  assert.deepEqual(values(licenceChoices(DEFAULTS, 'BUS', 'HMV')), ['TRANS', 'HPMV', 'HMV', 'PSV BUS', OTHER_LICENCE])
})

test('a server without the mapping gets the default one', () => {
  const older = district(SERVER_CLASSES)
  assert.deepEqual(older.byCategory, DEFAULT_LICENCE_CLASSES_BY_CATEGORY)
  assert.deepEqual(DEFAULTS.byCategory, DEFAULT_LICENCE_CLASSES_BY_CATEGORY)
  assert.deepEqual(coveringClasses(older, 'TRAVELLER'), ['LMV-TR', 'TRANS', 'MPV', 'PSV BUS'])
})

test('the mapping decides for a district class; the applicant answers for Other or a type with no mapping', () => {
  assert.equal(mappedCover(DEFAULTS, 'CAR', 'LMV'), true)
  assert.equal(mappedCover(DEFAULTS, 'BUS', 'LMV'), false)
  assert.equal(mappedCover(DEFAULTS, 'BUS', 'E-RICKSHAW'), null)
  assert.equal(mappedCover(DEFAULTS, 'GOODS', 'HMV'), null)
  assert.equal(mappedCover(DEFAULTS, '', 'LMV'), null)

  assert.equal(asksCover(DEFAULTS, 'CAR', 'LMV', ''), false)
  assert.equal(asksCover(DEFAULTS, 'BUS', 'LMV', ''), false)
  assert.equal(asksCover(DEFAULTS, 'CAR', '', ''), false)
  assert.equal(asksCover(DEFAULTS, 'CAR', OTHER_LICENCE, ''), true)
  assert.equal(asksCover(DEFAULTS, 'CAR', OTHER_LICENCE, 'E-RICKSHAW'), true)
  assert.equal(asksCover(DEFAULTS, 'CAR', OTHER_LICENCE, ' LMV '), false)
  assert.equal(asksCover(DEFAULTS, 'TRACTOR', 'LMV', ''), true)
  assert.equal(asksCover(DEFAULTS, '', 'LMV', ''), true)
  assert.equal(asksCover(district(['HMV'], { CAR: ['HMV'] }), 'CAR', 'LMV', ''), true)
})

test('the hint says when the list is narrowed to the type of vehicle', () => {
  assert.equal(
    licenceClassHint(DEFAULTS, 'SUV_VAN'),
    'As printed on the licence. Only the classes that cover an SUV or van are listed.',
  )
  assert.equal(licenceClassHint(DEFAULTS, 'BUS'), 'As printed on the licence. Only the classes that cover a bus are listed.')
  assert.equal(licenceClassHint(DEFAULTS, ''), 'As printed on the licence.')
  assert.equal(licenceClassHint(DEFAULTS, 'TRUCK'), 'As printed on the licence.')
})
