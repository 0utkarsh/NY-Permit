import { RadioField, SelectField, TextField, YesNoField } from '../../components/fields.tsx'
import { NameFields } from '../../components/NameFields.tsx'
import { unpaidChallansBlock } from '../../domain/district.ts'
import type { FormState } from '../../domain/form.ts'
import { CATEGORY_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import {
  digitsIn,
  FIELD_LIMITS,
  normaliseRegistration,
  registrationProblem,
  savedAs,
} from '../../domain/validation.ts'
import { RuleNote } from './RuleNote.tsx'
import { SavedAs, savedAsId } from './SavedAs.tsx'
import type { StepProps } from './stepProps.ts'
import { StepSection } from './StepSection.tsx'

type Vehicle = FormState['vehicle']
type Challans = FormState['challans']

export function VehicleStep({ form, errorFor, onChange, limits: { limits } }: StepProps) {
  function set<K extends keyof Vehicle>(key: K, value: Vehicle[K]) {
    onChange((current) => ({ ...current, vehicle: { ...current.vehicle, [key]: value } }))
  }

  const bind = (key: 'registrationNo' | 'seatingCapacity' | 'ownerMobileNumber') => ({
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
    maxLength: digitsIn(key === 'unpaidAmount' ? FIELD_LIMITS.unpaidAmount.max : FIELD_LIMITS.challans.max),
    onChange: (value: string) => {
      onChange((current) => ({ ...current, challans: { ...current.challans, [key]: value } }))
    },
  })

  const excluded = limits?.excludedVehicleCategories.map((category) => CATEGORY_LABELS[category])
  const registration = form.vehicle.registrationNo
  const savedRegistration = savedAs(registration, normaliseRegistration(registration), registrationProblem(registration))

  return (
    <>
      <StepSection title="The vehicle" icon="bus" intro="Copy these from the registration certificate (RC).">
        <div className="sm:[&_.input]:max-w-xs">
          <TextField
            {...bind('registrationNo')}
            label="Vehicle registration number"
            hint="Like AS01BC1234, or 22BH1234AB for a BH-series vehicle."
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={FIELD_LIMITS.typedNumber}
            describedById={savedRegistration === null ? undefined : savedAsId('vehicle.registrationNo')}
          >
            <SavedAs name="vehicle.registrationNo" saved={savedRegistration} />
          </TextField>
        </div>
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
            onChange((current) =>
              value === current.vehicle.category
                ? current
                : {
                    ...current,
                    vehicle: { ...current.vehicle, category: value },
                    driver: { ...current.driver, licenceClassCovers: null },
                  },
            )
          }}
        />
        <RadioField
          name="vehicle.usage"
          label="How the vehicle is used"
          options={USAGE_LABELS}
          value={form.vehicle.usage}
          error={errorFor('vehicle.usage')}
          onChange={(value) => {
            set('usage', value)
          }}
        />
        <div className="[&_.input]:max-w-40">
          <TextField
            {...bind('seatingCapacity')}
            label="Registered seating capacity"
            hint={`As on the registration certificate.${limits?.crewTakesSeats ? ' Passengers, driver and any handyman must all fit.' : ''}`}
            inputMode="numeric"
            maxLength={digitsIn(FIELD_LIMITS.seatingCapacity.max)}
          />
        </div>
      </StepSection>

      <StepSection
        title="The owner"
        icon="idCard"
        intro="The owner confirms this application with an OTP sent to their mobile when you submit."
      >
        <NameFields
          name="vehicle.ownerName"
          legend="Enter the vehicle owner's name"
          hint="The name as on the RC. For a firm, put the last word of its name in the last name box."
          maxLength={FIELD_LIMITS.ownerName.max}
          value={form.vehicle.ownerName}
          errorFor={errorFor}
          onChange={(ownerName) => {
            set('ownerName', ownerName)
          }}
        />
        <div className="sm:[&_.input]:max-w-xs">
          <TextField
            {...bind('ownerMobileNumber')}
            label="Vehicle owner's mobile number"
            hint="10 digits, like 9876543210."
            type="tel"
            inputMode="numeric"
            maxLength={FIELD_LIMITS.typedMobile}
          />
        </div>
      </StepSection>

      <StepSection
        title="Certificates this vehicle needs"
        icon="shield"
        intro="For each Yes, you upload a photo of the certificate in step 5."
      >
        <YesNoField {...question('fitnessRequired')} label="Does this vehicle need a fitness certificate?" />
        <YesNoField {...question('permitRequired')} label="Does this vehicle need a vehicle permit?" />
        <YesNoField {...question('speedLimiterRequired')} label="Does this vehicle need a speed limiter?" />
      </StepSection>

      <StepSection title="Challans on this vehicle" icon="receipt" intro="Enter 0 if there are none.">
        {limits !== null && (
          <RuleNote>
            To get a permit, the vehicle must have{' '}
            {unpaidChallansBlock(limits) && (
              <>
                <strong>no unpaid challans</strong> and{' '}
              </>
            )}
            <strong>fewer than {limits.blockingChallanCount}</strong> challans on record, paid or unpaid.
          </RuleNote>
        )}
        <div className="[&_.input]:max-w-40">
          <TextField {...challan('onRecord')} label="Challans on record, paid and unpaid" />
        </div>
        <div className="[&_.input]:max-w-40">
          <TextField {...challan('unpaid')} label="Unpaid challans" />
        </div>
        <div className="[&_.input]:max-w-60">
          <TextField
            {...challan('unpaidAmount')}
            label="Total unpaid amount, in rupees"
            hint="Whole rupees with no commas, like 1500."
          />
        </div>
      </StepSection>
    </>
  )
}
