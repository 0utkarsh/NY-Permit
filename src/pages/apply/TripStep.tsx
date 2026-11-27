import { Card } from '../../components/Card.tsx'
import { ChoiceField, TextAreaField, TextField } from '../../components/fields.tsx'
import { unusableNoticeTime } from '../../domain/checks.ts'
import { driveTimeGroups } from '../../domain/driveTime.ts'
import type { FormState } from '../../domain/form.ts'
import { formatDay, isCompleteDay, istDayAndTime } from '../../domain/format.ts'
import type { StepProps } from './stepProps.ts'

type TripKey = Exclude<keyof FormState, 'vehicle' | 'challans' | 'driver' | 'passengerNames'>

function departureHint({ form, limits: { limits } }: StepProps): string | undefined {
  if (limits === null) return undefined
  const floor = `${limits.earliestDepartureTime} or later.`
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const noticeApplies =
    notice !== null &&
    notice.day === form.travelDate &&
    notice.time > limits.earliestDepartureTime &&
    unusableNoticeTime(form.travelDate, limits) === null
  return noticeApplies ? `On this date, ${notice.time} or later, to give enough notice.` : floor
}

function DriveTime({ form, errorFor, onChange, limits, savedDriveMinutes }: StepProps) {
  const field = {
    name: 'driveMinutes',
    label: 'Driving time one way',
    value: form.driveMinutes,
    error: errorFor('driveMinutes'),
    onChange: (driveMinutes: string) => {
      onChange((current) => ({ ...current, driveMinutes }))
    },
  }
  if (limits.limits !== null) {
    return (
      <ChoiceField
        {...field}
        hint="Round up to the next 5 minutes."
        groups={driveTimeGroups(limits.limits, [savedDriveMinutes, form.driveMinutes])}
      />
    )
  }
  if (limits.failure === null) {
    return <ChoiceField {...field} groups={[]} placeholder="Loading the choices..." disabled />
  }
  // Without the limits there are no groups to offer, so the minutes are typed.
  return <TextField {...field} label="Driving time one way, in minutes" inputMode="numeric" maxLength={3} />
}

export function TripStep(props: StepProps) {
  const { form, errorFor, onChange, limits } = props
  const bind = (key: TripKey) => ({
    name: key,
    value: form[key],
    error: errorFor(key),
    onChange: (value: string) => {
      onChange((current) => ({ ...current, [key]: value }))
    },
  })

  const current = limits.limits
  const latestReturn = current?.latestReturnTime
  const dateChosen = isCompleteDay(form.travelDate)

  return (
    <>
      <Card title="Group leader">
        <TextField {...bind('leaderName')} label="Group leader's name" maxLength={80} />
      </Card>

      <Card title="Date and time">
        <TextField
          {...bind('travelDate')}
          type="date"
          label="Travel date"
          {...(current === null
            ? {}
            : {
                min: current.earliestTravelDate,
                hint: `The earliest date you can apply for now is ${formatDay(current.earliestTravelDate)}.`,
              })}
        />
        <div aria-live="polite">
          {dateChosen && latestReturn !== null && latestReturn !== undefined && (
            <p className="callout">
              On {formatDay(form.travelDate)}, the group must be home by{' '}
              <strong>{latestReturn} IST</strong>.
            </p>
          )}
          {dateChosen && limits.loading && <p className="hint mb-3">Checking this date...</p>}
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <TextField {...bind('departureTime')} type="time" label="Departure time (IST)" hint={departureHint(props)} />
          <TextField
            {...bind('returnTime')}
            type="time"
            label="Return home (IST)"
            hint={
              latestReturn === null || latestReturn === undefined
                ? 'When the group plans to be back.'
                : `${latestReturn} at the latest.`
            }
          />
        </div>
        <DriveTime {...props} />
      </Card>

      <Card title="Places and route">
        <TextField {...bind('startPoint')} label="Starting point" maxLength={200} />
        <TextField {...bind('spot')} label="Picnic spot" maxLength={200} />
        <TextField {...bind('destinationDistrict')} label="Destination district" maxLength={80} />
        <TextAreaField {...bind('routeOut')} label="Route to the spot" hint="The main roads and places you will pass." maxLength={600} />
        <TextAreaField {...bind('routeBack')} label="Return route" maxLength={600} />
      </Card>
    </>
  )
}
