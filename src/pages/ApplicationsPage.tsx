import { useCallback } from 'react'
import { Link } from 'react-router'
import type { ApplicationListItem } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { PageHeading } from '../components/PageHeading.tsx'
import { ReviewNotice } from '../components/ReviewNotice.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { useLimits } from '../components/useLimits.ts'
import { useResource } from '../components/useResource.ts'
import { noticeNeeded } from '../domain/district.ts'
import { formatDay, istDayAndTime } from '../domain/format.ts'
import { displayName } from '../domain/names.ts'

function DateBlock({ day }: { day: string }) {
  const date = new Date(`${day}T00:00:00Z`)
  const valid = !Number.isNaN(date.getTime())
  return (
    <div
      aria-hidden="true"
      className="flex w-14 shrink-0 flex-col self-start items-center overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-xs sm:w-16"
    >
      <span className="w-full bg-brand-700 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
        {valid ? date.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }) : ''}
      </span>
      <span className="py-1 text-2xl leading-none font-bold text-slate-900">
        {valid ? date.getUTCDate() : '?'}
      </span>
      <span className="pb-1 text-xs text-slate-500">
        {valid ? date.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }) : ''}
      </span>
    </div>
  )
}

function ApplicationCard({ item }: { item: ApplicationListItem }) {
  const path = `/applications/${item.applicationId}`
  const draft = item.status === 'DRAFT'
  const approved = item.status === 'APPROVED'
  return (
    <li className="card">
      <div className="flex gap-3 sm:gap-4">
        <DateBlock day={item.permitDate} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="card-title">{item.picnic?.spot ?? 'Picnic trip'}</h2>
            <StatusBadge status={item.status} />
          </div>
          <p className="sr-only">{formatDay(item.permitDate)}</p>
          {item.picnic !== null && item.picnic !== undefined && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
              <span>
                <span className="text-slate-500">Vehicle </span>
                <span className="font-semibold">{item.picnic.vehicleRegistrationNo}</span>
              </span>
              <span>
                <span className="text-slate-500">Leader </span>
                <span className="font-semibold">
                  {displayName(item.picnic.leaderFirstName, item.picnic.leaderLastName)}
                </span>
              </span>
            </p>
          )}
          <p className="hint mt-1">
            Reference <span className="inline-block">{item.referenceNo}</span>
          </p>
          {item.status === 'SUBMITTED' && <ReviewNotice submittedAt={item.submittedAt} className="mt-2" />}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        {approved && (
          <Link className="btn btn-primary" to={`${path}/pass`}>
            View pass<span className="sr-only"> {item.referenceNo}</span>
          </Link>
        )}
        {draft ? (
          <Link className="btn btn-primary" to={`${path}/edit`}>
            Continue draft<span className="sr-only"> {item.referenceNo}</span>
          </Link>
        ) : (
          <Link className="btn btn-secondary" to={path}>
            View status<span className="sr-only"> of {item.referenceNo}</span>
          </Link>
        )}
      </div>
    </li>
  )
}

/** Upcoming trips first, the soonest at the top, then past ones, the latest first. */
function byTravelDate(applications: ApplicationListItem[]): ApplicationListItem[] {
  const today = istDayAndTime(new Date().toISOString())?.day ?? ''
  const upcoming = applications.filter((item) => item.permitDate >= today)
  const past = applications.filter((item) => item.permitDate < today)
  return [
    ...upcoming.sort((a, b) => a.permitDate.localeCompare(b.permitDate)),
    ...past.sort((a, b) => b.permitDate.localeCompare(a.permitDate)),
  ]
}

const applyButton = (
  <Link className="btn btn-primary w-full sm:w-auto" to="/apply">
    Apply for a permit
  </Link>
)

export function ApplicationsPage() {
  const { api } = useSession()
  const load = useCallback(() => api.listApplications(), [api])
  const { resource, reload } = useResource(load)
  const { limits } = useLimits('', 'applications')
  const empty = resource.status === 'ready' && resource.data.length === 0

  return (
    <>
      <PageHeading
        title="My applications"
        description="Track your permits and print the pass once it is approved."
        action={empty ? undefined : applyButton}
      />
      <ResourceView resource={resource} onRetry={reload}>
        {(applications) =>
          applications.length === 0 ? (
            <div className="card flex flex-col items-center py-12 text-center">
              <span aria-hidden="true" className="mb-4 grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M8 3v3M16 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" strokeLinecap="round" />
                </svg>
              </span>
              <h2 className="card-title">You have no applications yet</h2>
              <p className="mt-2 mb-6 max-w-sm text-slate-600">
                {`Apply ${limits === null ? 'well before' : noticeNeeded(limits)} a group picnic trip by road.`}
              </p>
              {applyButton}
            </div>
          ) : (
            <ul className="space-y-4">
              {byTravelDate(applications).map((item) => (
                <ApplicationCard key={item.applicationId} item={item} />
              ))}
            </ul>
          )
        }
      </ResourceView>
    </>
  )
}
