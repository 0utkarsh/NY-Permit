import { SelectField, TextField, YesNoField } from '../../components/fields.tsx'
import type { FormState } from '../../domain/form.ts'
import { CATEGORY_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import type { StepProps } from './stepProps.ts'

type Vehicle = FormState['vehicle']
type Challans = FormState['challans']

export function VehicleStep({ form, errorFor, onChange }: StepProps) {
  function set<K extends keyof Vehicle>(key: K, value: Vehicle[K]) {
    onChange(`vehicle.${key}`, (current) => ({
      ...current,
      vehicle: { ...current.vehicle, [key]: value },
    }))
  }

  const bind = (key: 'registrationNo' | 'seatingCapacity' | 'ownerName' | 'ownerMobileNumber') => ({
    name: `vehicle.${key}`,
    value: form.vehicle[key],
    error: errorFor(`vehicle.${key}`),
    onChange: (value: string) => {
      set(key, value)
    },
  })

  const question = (key: 'fitnessRequired' | 'permitRequired' | 'speedLimiterRequired') => ({
    name: `vehicle.${key}`,
    value: form.vehicle[key],
    error: errorFor(`vehicle.${key}`),
    onChange: (value: boolean) => {
      set(key, value)
    },
  })

  const challan = (key: keyof Challans) => ({
    name: `challans.${key}`,
    value: form.challans[key],
    error: errorFor(`challans.${key}`),
    inputMode: 'numeric' as const,
    maxLength: 9,
    onChange: (value: string) => {
      onChange(`challans.${key}`, (current) => ({
        ...current,
        challans: { ...current.challans, [key]: value },
      }))
    },
  })

  return (
    <>
      <TextField {...bind('registrationNo')} label="Vehicle registration number" autoCapitalize="characters" maxLength={24} />
      <SelectField
        name="vehicle.category"
        label="Type of vehicle"
        hint="Goods vehicles, trucks, tractors and trailers are not allowed."
        options={CATEGORY_LABELS}
        value={form.vehicle.category}
        error={errorFor('vehicle.category')}
        onChange={(value) => {
          set('category', value)
        }}
      />
      <SelectField
        name="vehicle.usage"
        label="How the vehicle is used"
        options={USAGE_LABELS}
        value={form.vehicle.usage}
        error={errorFor('vehicle.usage')}
        onChange={(value) => {
          set('usage', value)
        }}
      />
      <TextField
        {...bind('seatingCapacity')}
        label="Registered seating capacity"
        hint="As on the registration certificate. Passengers, driver and handyman must all fit."
        inputMode="numeric"
        maxLength={3}
      />
      <TextField {...bind('ownerName')} label="Vehicle owner's name" maxLength={80} />
      <TextField
        {...bind('ownerMobileNumber')}
        label="Vehicle owner's mobile number"
        hint="10 digits. The owner receives an OTP when you submit."
        type="tel"
        inputMode="numeric"
        maxLength={10}
      />
      <YesNoField {...question('fitnessRequired')} label="Does this vehicle need a fitness certificate?" hint="If yes, you will upload a photo of it." />
      <YesNoField {...question('permitRequired')} label="Does this vehicle need a vehicle permit?" hint="If yes, you will upload a photo of it." />
      <YesNoField {...question('speedLimiterRequired')} label="Does this vehicle need a speed limiter?" hint="If yes, you will upload a photo of its certificate." />

      <h2 className="mt-6 mb-2 text-lg font-semibold">Challans on this vehicle</h2>
      <p className="hint mb-3">
        There must be no unpaid challan, and fewer than 3 on record. Enter 0 if there are none.
      </p>
      <TextField {...challan('onRecord')} label="Challans on record, paid and unpaid" />
      <TextField {...challan('unpaid')} label="Unpaid challans" />
      <TextField {...challan('unpaidAmount')} label="Total unpaid amount, in rupees" />
    </>
  )
}
