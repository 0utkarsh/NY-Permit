import type { PicnicLimits } from '../../api/types.ts'
import { formatDay, istDayAndTime } from '../../domain/format.ts'
import { CATEGORY_LABELS } from '../../domain/labels.ts'

function rulesFrom(limits: PicnicLimits): string[] {
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const excluded = limits.excludedVehicleCategories.map((category) => CATEGORY_LABELS[category])
  return [
    `Apply early. If you apply now, the earliest travel date is ${formatDay(limits.earliestTravelDate)}${
      notice === null ? '' : `, leaving no earlier than ${notice.time} IST on ${formatDay(notice.day)}`
    }. Applying later moves this on.`,
    `Leave at ${limits.earliestDepartureTime} or later.`,
    'Be home by the latest return time for your date. It is shown when you choose the date.',
    `Up to ${String(limits.standardDriveMinutes)} minutes of driving one way is normal. Up to ${String(limits.maxDriveMinutes)} minutes needs the District Commissioner. Longer is not permitted.`,
    ...(excluded.length === 0 ? [] : [`Not allowed: ${excluded.join(', ').toLowerCase()}.`]),
    limits.crewTakesSeats
      ? 'Passengers, driver and any handyman together must fit the registered seats.'
      : 'Passengers must fit the registered seats.',
    `No unpaid challans, and fewer than ${String(limits.blockingChallanCount)} challans on record.`,
  ]
}

/** What to know before filling in the form. The numbers are the server's own. */
export function RulesNotice({ limits }: { limits: PicnicLimits | null }) {
  return (
    <details className="card mb-4">
      <summary className="cursor-pointer font-semibold">Before you start: rules and photos</summary>
      {limits !== null && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {rulesFrom(limits).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      )}
      <p className="mt-2">
        Keep JPG or PNG photos ready: registration certificate, insurance, PUC, road tax, driving
        licence and challan status, plus fitness certificate, vehicle permit and speed limiter
        certificate if your vehicle needs them.
      </p>
    </details>
  )
}
