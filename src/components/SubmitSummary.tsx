import { useId } from 'react'
import { Link } from 'react-router'
import type { Application } from '../api/types.ts'
import { formatDay } from '../domain/format.ts'
import { displayName } from '../domain/names.ts'
import { StatusBadge } from './StatusBadge.tsx'

/** The few facts that identify the trip, as a reminder of what is about to be sent. */
export function SubmitSummary({ application }: { application: Application }) {
  const heading = useId()
  const trip = application.details.picnic
  if (trip === null) return null
  const facts: [label: string, value: string][] = [
    ['Picnic spot', trip.spot],
    ['Travel date', formatDay(trip.travelDate)],
    ['Leave and return', `${trip.departureTime} to ${trip.returnTime} IST`],
    ['Vehicle', trip.vehicle.registrationNo],
    ['Driver', displayName(trip.driver.firstName, trip.driver.lastName)],
    ['Passengers', String(trip.passengers.length)],
  ]
  return (
    <section aria-labelledby={heading} className="card">
      <div className="card-header flex-wrap">
        <h2 id={heading} className="card-title">
          What you are submitting
        </h2>
        <StatusBadge status={application.status} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd className="font-semibold break-words text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="hint mt-4 border-t border-slate-100 pt-3">
        Reference <span className="inline-block">{application.referenceNo}</span>. To change anything,{' '}
        <Link to={`/applications/${application.applicationId}/edit`} state={{ step: 'review' }}>
          go back to the review
        </Link>
        .
      </p>
    </section>
  )
}
