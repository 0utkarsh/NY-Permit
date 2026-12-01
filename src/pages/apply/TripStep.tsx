import type { PicnicPlace } from '../../api/types.ts'
import { fieldId } from '../../components/fieldId.ts'
import { FieldMessage, TextAreaField, TextField } from '../../components/fields.tsx'
import { NameFields } from '../../components/NameFields.tsx'
import {
  DEFAULT_DRIVE_BOUNDARIES,
  driveTierChoices,
  driveTierOf,
  longDriveWarning,
  type DriveTier,
} from '../../domain/driveTime.ts'
import { dcDecides, returnRule, travelWindow } from '../../domain/district.ts'
import type { FormState } from '../../domain/form.ts'
import { formatDay, isCompleteDay } from '../../domain/format.ts'
import { DC_NOTE } from '../../domain/labels.ts'
import { FIELD_LIMITS } from '../../domain/validation.ts'
import { Icon } from './Icon.tsx'
import { PlaceField } from './PlaceField.tsx'
import { RuleNote } from './RuleNote.tsx'
import type { StepProps } from './stepProps.ts'
import { StepSection } from './StepSection.tsx'
import { departureHint } from './tripHints.ts'

type TripKey = Exclude<
  keyof FormState,
  'leaderName' | 'vehicle' | 'challans' | 'driver' | 'passengers' | 'handyman' | 'startLocation' | 'spotLocation'
>

const PINS = { startPoint: 'startLocation', spot: 'spotLocation' } as const

const TIER_MARKS: Record<DriveTier, string> = {
  standard: 'bg-green-600',
  dc: 'bg-amber-500',
  over: 'bg-orange-600',
}

function DriveTime({ form, errorFor, onChange, limits }: StepProps) {
  const name = 'driveMinutes'
  const boundaries = limits.limits ?? DEFAULT_DRIVE_BOUNDARIES
  const dc = dcDecides(boundaries)
  const chosen = driveTierOf(form.driveMinutes, boundaries)
  const error = errorFor(name)
  const hintId = `${fieldId(name)}-hint`
  return (
    <fieldset
      className={`field -ml-4 border-l-4 pl-3 ${error === undefined ? 'border-transparent' : 'border-red-600'}`}
      aria-describedby={error === undefined ? hintId : `${hintId} ${fieldId(name)}-error`}
    >
      <legend className="label">Driving time one way</legend>
      <p id={hintId} className="hint mb-2">
        By road, from the starting point to the picnic spot.
      </p>
      <div className="grid max-w-xl gap-3">
        {driveTierChoices(boundaries).map((choice, index) => (
          <label key={choice.tier} className="choice items-start py-3">
            <input
              type="radio"
              id={index === 0 ? fieldId(name) : undefined}
              name={name}
              value={choice.value}
              checked={chosen === choice.tier}
              onChange={() => {
                onChange((current) => ({ ...current, driveMinutes: choice.value }))
              }}
              className="mt-0.5 size-5 shrink-0 accent-brand-700"
            />
            <span
              aria-hidden="true"
              className={`mt-0.5 h-5 w-1 shrink-0 rounded-full ${TIER_MARKS[choice.tier === 'dc' && !dc ? 'standard' : choice.tier]}`}
            />
            <span className="min-w-0 text-sm font-normal text-slate-600">
              <span className="block text-base font-semibold text-slate-900">{choice.title}</span>
              {choice.description}
            </span>
          </label>
        ))}
      </div>
      <FieldMessage name={name} error={error} />
    </fieldset>
  )
}

export function TripStep(props: StepProps) {
  const { form, errorFor, onChange, limits, lastDate } = props
  const bind = (key: TripKey) => ({
    name: key,
    value: form[key],
    error: errorFor(key),
    onChange: (value: string) => {
      onChange((current) => ({ ...current, [key]: value }))
    },
  })
  const place = (key: keyof typeof PINS) => ({
    name: key,
    value: form[key],
    error: errorFor(key),
    pin: form[PINS[key]],
    onText: (text: string) => {
      onChange((current) => ({ ...current, [key]: text }))
    },
    onPin: (pin: PicnicPlace | null, text: string) => {
      onChange((current) => ({ ...current, [key]: text, [PINS[key]]: pin }))
    },
  })

  const current = limits.limits
  const { latestTravelDate } = travelWindow(current)
  const latestReturn = current?.latestReturnTime
  const dateChosen = isCompleteDay(form.travelDate)
  const boundaries = current ?? DEFAULT_DRIVE_BOUNDARIES
  const dc = dcDecides(boundaries)
  const tier = driveTierOf(form.driveMinutes, boundaries)
  const driveNote =
    tier === 'dc' && dc ? DC_NOTE : tier === 'over' ? longDriveWarning(boundaries.maxDriveMinutes, dc) : null
  const anyDayReturn = current === null ? null : returnRule(current)
  const returnBy =
    latestReturn ?? (anyDayReturn === null || anyDayReturn.bySunset ? null : anyDayReturn.time)

  return (
    <>
      <StepSection
        title="Who is leading the group"
        icon="user"
        intro="They travel as a passenger too, and are listed first on the passengers step."
      >
        <NameFields
          name="leaderName"
          legend="Enter the group leader's name"
          maxLength={FIELD_LIMITS.personName.max}
          value={form.leaderName}
          errorFor={errorFor}
          onChange={(leaderName) => {
            onChange((current) => ({ ...current, leaderName }))
          }}
        />
      </StepSection>

      <StepSection title="When you are travelling" icon="calendar" intro="All times are Indian Standard Time (IST), on the 24-hour clock: 16:30 is 4:30 pm.">
        <div className="sm:[&_.input]:max-w-xs">
          <TextField
            {...bind('travelDate')}
            type="date"
            label="Travel date"
            max={latestTravelDate}
            {...(lastDate !== null
              ? {
                  min: lastDate,
                  hint: `Keep ${formatDay(lastDate)} or choose a later date${current === null ? '' : `, up to ${formatDay(latestTravelDate)}`}. Once a later date is saved, it cannot be moved back.`,
                }
              : current === null
                ? {}
                : {
                    min: current.earliestTravelDate,
                    hint: `If you apply now, you can choose from ${formatDay(current.earliestTravelDate)} to ${formatDay(latestTravelDate)}.`,
                  })}
          />
        </div>
        <div aria-live="polite">
          {dateChosen && latestReturn !== null && latestReturn !== undefined && (
            <p className="callout flex items-start gap-3">
              <Icon name="clock" className="mt-0.5 text-brand-700" />
              <span>
                On {formatDay(form.travelDate)}, the group must be home by <strong>{latestReturn} IST</strong>.
              </span>
            </p>
          )}
          {dateChosen && limits.loading && (
            <p className="hint mb-3 flex items-center gap-2">
              <span aria-hidden="true" className="spinner size-4" />
              Checking this date...
            </p>
          )}
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <TextField
            {...bind('departureTime')}
            type="time"
            label="Departure time (IST)"
            hint={departureHint(form.travelDate, current, lastDate !== null)}
          />
          <TextField
            {...bind('returnTime')}
            type="time"
            label="Return home (IST)"
            hint={returnBy === null ? 'When the group plans to be back.' : `${returnBy} at the latest.`}
          />
        </div>
        <div className={`sm:[&_.input]:max-w-sm ${driveNote === null ? '[&>.field]:mb-0' : ''}`}>
          <DriveTime {...props} />
        </div>
        <div aria-live="polite" className="[&>*]:mb-0">
          {driveNote !== null && <RuleNote tone="warn">{driveNote}</RuleNote>}
        </div>
      </StepSection>

      <StepSection
        title="Where you are going"
        icon="pin"
        intro="Type each place. Pinning the starting point and the picnic spot on a map is optional."
      >
        <PlaceField
          {...place('startPoint')}
          label="Starting point"
          hint="Where the group sets off, such as a village or locality."
          maxLength={FIELD_LIMITS.place.max}
        />
        <TextField
          {...bind('destinationDistrict')}
          label="Destination district"
          hint="The district the picnic spot is in, like Kamrup Metropolitan."
          maxLength={FIELD_LIMITS.district.max}
        />
        <PlaceField {...place('spot')} label="Picnic spot" maxLength={FIELD_LIMITS.place.max} />
        <TextAreaField
          {...bind('routeOut')}
          label="Route to the spot"
          hint="The main roads and places you will pass, like Guwahati - Boko - Chandubi."
          maxLength={FIELD_LIMITS.route.max}
        />
        <TextAreaField
          {...bind('routeBack')}
          label="Return route"
          hint="If you are coming back the same way, write: same as the route to the spot."
          maxLength={FIELD_LIMITS.route.max}
        />
      </StepSection>
    </>
  )
}
