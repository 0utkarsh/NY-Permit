import { TextField, YesNoField } from '../../components/fields.tsx'
import type { FormState } from '../../domain/form.ts'
import type { StepProps } from './stepProps.ts'

type Driver = FormState['driver']

const DECLARATIONS = [
  ['licenceClassCovers', "Does the driver's licence class cover this vehicle?"],
  ['suspended', 'Is the driving licence under suspension now?'],
  ['recentConviction', 'Has the driver been convicted of drink-driving or dangerous driving in the last three years?'],
  ['medicallyFit', 'Is the driver physically and mentally fit to drive?'],
  ['knowsRoute', 'Does the driver know the route?'],
] as const

export function DriverStep({ form, errorFor, onChange }: StepProps) {
  function set<K extends keyof Driver>(key: K, value: Driver[K]) {
    onChange(`driver.${key}`, (current) => ({
      ...current,
      driver: { ...current.driver, [key]: value },
    }))
  }

  const bind = (key: 'name' | 'mobileNumber' | 'licenceNo' | 'licenceClass') => ({
    name: `driver.${key}`,
    value: form.driver[key],
    error: errorFor(`driver.${key}`),
    onChange: (value: string) => {
      set(key, value)
    },
  })

  return (
    <>
      <TextField {...bind('name')} label="Driver's name" maxLength={80} />
      <TextField {...bind('mobileNumber')} label="Driver's mobile number" hint="10 digits." type="tel" inputMode="numeric" maxLength={10} />
      <TextField {...bind('licenceNo')} label="Driving licence number" autoCapitalize="characters" maxLength={30} />
      <TextField {...bind('licenceClass')} label="Licence class" hint="As written on the licence, for example LMV." maxLength={40} />
      {DECLARATIONS.map(([key, label]) => (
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
    </>
  )
}
