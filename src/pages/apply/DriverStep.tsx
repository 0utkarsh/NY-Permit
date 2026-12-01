import { useState } from 'react'
import { ChoiceField, TextField, YesNoField } from '../../components/fields.tsx'
import { NameFields } from '../../components/NameFields.tsx'
import type { FormState } from '../../domain/form.ts'
import {
  asksCover,
  licenceChoices,
  licenceClassHint,
  licenceRules,
  OTHER_LICENCE,
  shownLicenceClass,
} from '../../domain/licence.ts'
import { FIELD_LIMITS, indianToday, licenceNumberProblem, normaliseLicence, savedAs } from '../../domain/validation.ts'
import { SavedAs, savedAsId } from './SavedAs.tsx'
import type { StepProps } from './stepProps.ts'
import { StepSection } from './StepSection.tsx'

type Driver = FormState['driver']

const DECLARATIONS = [
  ['licenceClassCovers', "Does the driver's licence class cover this vehicle?"],
  ['suspended', 'Is the driving licence under suspension now?'],
  ['recentConviction', 'Has the driver been convicted of drink-driving or dangerous driving in the last three years?'],
  ['medicallyFit', 'Is the driver physically and mentally fit to drive?'],
  ['knowsRoute', 'Does the driver know the route?'],
] as const

export function DriverStep({ form, errorFor, onChange, limits }: StepProps) {
  const rules = licenceRules(limits.limits)
  const { category } = form.vehicle
  const { licenceClass, licenceClassOther } = form.driver
  const [typingOther, setTypingOther] = useState(false)
  const shownClass = typingOther ? licenceClass : shownLicenceClass(rules, licenceClass, licenceClassOther)
  const coverAsked = asksCover(rules, category, licenceClass, licenceClassOther)
  function set<K extends keyof Driver>(key: K, value: Driver[K]) {
    onChange((current) => ({ ...current, driver: { ...current.driver, [key]: value } }))
  }

  function chooseClass(value: string) {
    setTypingOther(value === OTHER_LICENCE)
    const other = value === OTHER_LICENCE && shownClass !== licenceClass ? '' : licenceClassOther
    const revealed = !coverAsked && asksCover(rules, category, value, other)
    onChange((current) => ({
      ...current,
      driver: {
        ...current.driver,
        licenceClass: value,
        licenceClassOther: other,
        licenceClassCovers: revealed ? null : current.driver.licenceClassCovers,
      },
    }))
  }

  const bind = (key: 'mobileNumber' | 'licenceNo' | 'licenceClass' | 'licenceClassOther') => ({
    name: `driver.${key}`,
    value: form.driver[key],
    error: errorFor(`driver.${key}`),
    onChange: (value: string) => {
      if (key === 'licenceClassOther') setTypingOther(true)
      set(key, value)
    },
  })

  const licence = form.driver.licenceNo
  const savedLicence = savedAs(licence, normaliseLicence(licence), licenceNumberProblem(licence, indianToday()))

  return (
    <>
      <StepSection
        title="The driver"
        icon="wheel"
        intro="The person who will drive on the day. The same driver cannot be on two permits for one date."
      >
        <NameFields
          name="driver.name"
          legend="Enter the driver's name"
          maxLength={FIELD_LIMITS.personName.max}
          value={form.driver.name}
          errorFor={errorFor}
          onChange={(name) => {
            set('name', name)
          }}
        />
        <div className="sm:[&_.input]:max-w-xs">
          <TextField
            {...bind('mobileNumber')}
            label="Driver's mobile number"
            hint="10 digits, like 9876543210."
            type="tel"
            inputMode="numeric"
            maxLength={FIELD_LIMITS.typedMobile}
          />
        </div>
        <div className="sm:[&_.input]:max-w-sm">
          <TextField
            {...bind('licenceNo')}
            label="Driving licence number"
            hint="As on the licence, like AS0120150012345."
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={FIELD_LIMITS.typedNumber}
            describedById={savedLicence === null ? undefined : savedAsId('driver.licenceNo')}
          >
            <SavedAs name="driver.licenceNo" saved={savedLicence} />
          </TextField>
        </div>
        <div className="sm:[&_.input]:max-w-md">
          <ChoiceField
            {...bind('licenceClass')}
            value={shownClass}
            onChange={chooseClass}
            label="Licence class"
            hint={licenceClassHint(rules, category)}
            groups={[{ label: '', options: licenceChoices(rules, category, shownClass) }]}
          />
        </div>
        {shownClass === OTHER_LICENCE && (
          <TextField
            {...bind('licenceClassOther')}
            label="Licence class as written on the licence"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={FIELD_LIMITS.licenceClass.max}
          />
        )}
      </StepSection>

      <StepSection
        title="Questions about the driver"
        icon="clipboard"
        intro="Answer every question. Some answers mean this driver cannot drive on a permit, and you will see why straight away."
      >
        {DECLARATIONS.filter(([key]) => coverAsked || key !== 'licenceClassCovers').map(([key, label]) => (
          <YesNoField
            key={key}
            name={`driver.${key}`}
            label={label}
            value={form.driver[key]}
            error={errorFor(`driver.${key}`)}
            onChange={(value) => {
              set(key, value)
            }}
          />
        ))}
      </StepSection>
    </>
  )
}
