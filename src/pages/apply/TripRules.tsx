import type { PicnicLimits } from '../../api/types.ts'
import type { Limits } from '../../components/useLimits.ts'
import { dcDecides, monthsAhead, returnRule, travelWindowPhrase, unpaidChallansBlock } from '../../domain/district.ts'
import type { FormState } from '../../domain/form.ts'
import { formatDay, isCompleteDay, istDayAndTime } from '../../domain/format.ts'
import { CATEGORY_LABELS, REVIEWING_OFFICER } from '../../domain/labels.ts'
import { departureHint, driveBand, type DriveBand } from './tripHints.ts'

interface TripRulesProps {
  form: FormState
  limits: Limits
  /** The last saved travel date of a rejected application, which can only move later. */
  lastDate?: string | null
}

interface Band {
  key: DriveBand
  range: string
  outcome: string
  bar: string
}

function bandsOf(limits: PicnicLimits): Band[] {
  const standard = limits.standardDriveMinutes
  const maximum = limits.maxDriveMinutes
  const dc = dcDecides(limits)
  const officer = `${REVIEWING_OFFICER} decides`
  const decider = dc ? 'District Commissioner decides' : officer
  const bands: Band[] = [
    { key: 'standard', range: `Up to ${String(standard)} min`, outcome: officer, bar: 'bg-green-600' },
    {
      key: 'dc',
      range: `${String(standard + 1)} to ${String(maximum)} min`,
      outcome: decider,
      bar: dc ? 'bg-amber-500' : 'bg-green-600',
    },
    {
      key: 'over',
      range: `More than ${String(maximum)} min`,
      outcome: `You can still apply. ${decider}`,
      bar: 'bg-orange-600',
    },
  ]
  return standard < maximum ? bands : bands.filter((band) => band.key !== 'dc')
}

/** Who decides each length of drive. The bar is decorative: the words carry the meaning. */
function DriveBands({ driveMinutes, limits }: { driveMinutes: string; limits: PicnicLimits }) {
  const chosen = driveBand(driveMinutes, limits)
  return (
    <ul className="space-y-1.5">
      {bandsOf(limits).map(({ key, range, outcome, bar }) => {
        const selected = chosen === key
        return (
          <li
            key={key}
            className={`flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2 ${
              selected ? 'border-brand-600 ring-1 ring-brand-600' : 'border-slate-200'
            }`}
          >
            <span aria-hidden="true" className={`h-8 w-1 shrink-0 rounded-full ${bar}`} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-slate-900">{range}</span>
              <span className="block text-slate-600">{outcome}</span>
            </span>
            {selected && <span className="badge badge-info shrink-0">Your trip</span>}
          </li>
        )
      })}
    </ul>
  )
}

function homeBy({ form, limits: { limits, loading, failure } }: TripRulesProps): [string, string | null] {
  const latest = limits?.latestReturnTime
  if (latest !== null && latest !== undefined) return [`${latest} IST`, `on ${formatDay(form.travelDate)}`]
  if (isCompleteDay(form.travelDate) && loading) return ['Checking this date...', null]
  if (isCompleteDay(form.travelDate) && failure !== null) return ['Could not be checked for this date.', null]
  if (limits === null) return ['Shown when you choose a date.', null]
  const { time, bySunset } = returnRule(limits)
  return bySunset
    ? [`Sunset or ${time} IST, whichever is earlier`, 'The time for your date shows when you choose it.']
    : [`${time} IST`, 'on any date']
}

/** The permit rules with the server's own numbers, and where this trip falls among them. */
export function TripRules(props: TripRulesProps) {
  const { form, lastDate = null } = props
  const { limits, failure } = props.limits
  if (limits === null) {
    return failure === null ? (
      <p className="flex items-center gap-2 text-sm text-slate-600">
        <span aria-hidden="true" className="spinner size-4" />
        Loading the rules...
      </p>
    ) : (
      <p className="text-sm text-slate-600">
        The rules could not be loaded. You can carry on: every rule is checked when you save.
      </p>
    )
  }

  const notice = istDayAndTime(limits.earliestDepartureAt)
  const [home, homeDay] = homeBy(props)
  const excluded = limits.excludedVehicleCategories.map((category) => CATEGORY_LABELS[category])

  return (
    <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm">
      <dt className="text-slate-500">Travel date</dt>
      <dd className="text-slate-900">{lastDate === null ? travelWindowPhrase(limits) : `Up to ${monthsAhead(limits)} ahead.`}</dd>

      <dt className="text-slate-500">Earliest date</dt>
      <dd>
        <span className="block font-semibold text-slate-900">{formatDay(lastDate ?? limits.earliestTravelDate)}</span>
        <span className="block text-slate-600">
          {lastDate !== null
            ? 'Your last saved date. It can only move later.'
            : notice !== null && notice.day === limits.earliestTravelDate && notice.time > limits.earliestDepartureTime
              ? `If you apply today. That day, leave at ${notice.time} IST or later.`
              : 'If you apply today.'}
        </span>
      </dd>

      <dt className="text-slate-500">Leave</dt>
      <dd className="text-slate-900">{departureHint(form.travelDate, limits, lastDate !== null)}</dd>

      <dt className="text-slate-500">Home by</dt>
      <dd>
        <span className={`block ${homeDay === null ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>{home}</span>
        {homeDay !== null && <span className="block text-slate-600">{homeDay}</span>}
      </dd>

      <dt className="col-span-2 mt-1 font-medium text-slate-900">Driving time, one way</dt>
      <dd className="col-span-2">
        <DriveBands driveMinutes={form.driveMinutes} limits={limits} />
      </dd>

      <dt className="text-slate-500">Seats</dt>
      <dd className="text-slate-900">
        {limits.crewTakesSeats
          ? 'Passengers, the driver and any handyman must all fit the registered seats.'
          : 'Passengers must fit the registered seats.'}
      </dd>

      {excluded.length > 0 && (
        <>
          <dt className="text-slate-500">Vehicle</dt>
          <dd className="text-slate-900">{`Not allowed: ${excluded.join(', ').toLowerCase()}.`}</dd>
        </>
      )}

      <dt className="text-slate-500">Challans</dt>
      <dd className="text-slate-900">
        {unpaidChallansBlock(limits)
          ? `None unpaid, and fewer than ${String(limits.blockingChallanCount)} on record.`
          : `Fewer than ${String(limits.blockingChallanCount)} on record, paid or unpaid.`}
      </dd>

      <dt className="text-slate-500">One a day</dt>
      <dd className="text-slate-900">The same vehicle or driver cannot be on two permits for one date.</dd>

      <dt className="text-slate-500">Documents</dt>
      <dd className="text-slate-900">Each must be valid on your travel date.</dd>
    </dl>
  )
}
