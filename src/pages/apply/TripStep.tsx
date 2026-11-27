import { TextAreaField, TextField } from '../../components/fields.tsx'
import type { FormState } from '../../domain/form.ts'
import type { StepProps } from './stepProps.ts'

type TripKey = Exclude<keyof FormState, 'vehicle' | 'challans' | 'driver' | 'passengerNames'>

export function TripStep({ form, errorFor, onChange }: StepProps) {
  const bind = (key: TripKey) => ({
    name: key,
    value: form[key],
    error: errorFor(key),
    onChange: (value: string) => {
      onChange(key, (current) => ({ ...current, [key]: value }))
    },
  })

  return (
    <>
      <TextField {...bind('leaderName')} label="Group leader's name" maxLength={80} />
      <TextField {...bind('travelDate')} type="date" label="Travel date" hint="Apply at least 7 days before departure." />
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextField {...bind('departureTime')} type="time" label="Departure time (IST)" hint="07:00 or later." />
        <TextField {...bind('returnTime')} type="time" label="Return home by (IST)" hint="Before sunset, and never after 18:00." />
      </div>
      <TextField {...bind('startPoint')} label="Starting point" maxLength={200} />
      <TextField {...bind('spot')} label="Picnic spot" maxLength={200} />
      <TextField {...bind('destinationDistrict')} label="Destination district" maxLength={80} />
      <TextAreaField {...bind('routeOut')} label="Route to the spot" hint="The main roads and places you will pass." maxLength={600} />
      <TextAreaField {...bind('routeBack')} label="Return route" maxLength={600} />
      <TextField {...bind('driveMinutes')} label="Driving time one way, in minutes" inputMode="numeric" maxLength={3} />
    </>
  )
}
