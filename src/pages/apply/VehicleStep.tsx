import { Card } from '../../components/Card.tsx'
import { SelectField, TextField, YesNoField } from '../../components/fields.tsx'
import type { FormState } from '../../domain/form.ts'
import { CATEGORY_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import type { StepProps } from './stepProps.ts'

type Vehicle = FormState['vehicle']
type Challans = FormState['challans']

export function VehicleStep({ form, errorFor, onChange, limits: { limits } }: StepProps) {
  function set<K extends keyof Vehicle>(key: K, value: Vehicle[K]) {
    onChange((current) => ({ ...current, vehicle: { ...current.vehicle, [key]: value } }))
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
      onChange((current) => ({ ...current, challans: { ...current.challans, [key]: value } }))
    },
  })

  const excluded = limits?.excludedVehicleCategories.map((category) => CATEGORY_LABELS[category])

  return (
    <>
      <Card title="Vehicle">
        <TextField {...bind('registrationNo')} label="Vehicle registration number" autoCapitalize="characters" maxLength={24} />
        <SelectField
          name="vehicle.category"
          label="Type of vehicle"
          {...(excluded === undefined || excluded.length === 0
            ? {}
            : { hint: `Not allowed: ${excluded.join(', ').toLowerCase()}.` })}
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
          hint={`As on the registration certificate.${limits?.crewTakesSeats ? ' Passengers, driver and any handyman must all fit.' : ''}`}
          inputMode="numeric"
          maxLength={3}
        />
      </Card>

      <Card title="Owner">
        <TextField {...bind('ownerName')} label="Vehicle owner's name" maxLength={80} />
        <TextField
          {...bind('ownerMobileNumber')}
          label="Vehicle owner's mobile number"
          hint="10 digits. The owner receives an OTP when you submit."
          type="tel"
          inputMode="numeric"
          maxLength={10}
        />
      </Card>

      <Card title="Certificates this vehicle needs">
        <p className="hint mb-3">For each "Yes", you will upload a photo.</p>
        <YesNoField {...question('fitnessRequired')} label="Does this vehicle need a fitness certificate?" />
        <YesNoField {...question('permitRequired')} label="Does this vehicle need a vehicle permit?" />
        <YesNoField {...question('speedLimiterRequired')} label="Does this vehicle need a speed limiter?" />
      </Card>

      <Card title="Challans on this vehicle">
        <p className="hint mb-3">
          {limits === null
            ? 'Enter 0 if there are none.'
            : `There must be no unpaid challan, and fewer than ${String(limits.blockingChallanCount)} on record. Enter 0 if there are none.`}
        </p>
        <TextField {...challan('onRecord')} label="Challans on record, paid and unpaid" />
        <TextField {...challan('unpaid')} label="Unpaid challans" />
        <TextField {...challan('unpaidAmount')} label="Total unpaid amount, in rupees" />
      </Card>
    </>
  )
}
