import { useCallback } from 'react'
import { Link } from 'react-router'
import type { ApplicationListItem } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Facts } from '../components/Facts.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { useResource } from '../components/useResource.ts'
import { formatDay } from '../domain/format.ts'

function ApplicationCard({ item }: { item: ApplicationListItem }) {
  const path = `/applications/${item.applicationId}`
  return (
    <li className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold break-all">{item.referenceNo}</h2>
        <StatusBadge status={item.status} />
      </div>
      <div className="mt-3">
        <Facts
          items={[
            ['Travel date', formatDay(item.permitDate)],
            ['Picnic spot', item.picnic?.spot ?? '-'],
            ['Vehicle', item.picnic?.vehicleRegistrationNo ?? '-'],
            ['Group leader', item.picnic?.leaderName ?? '-'],
          ]}
        />
      </div>
      <div className="actions">
        {item.status === 'DRAFT' ? (
          <Link className="btn btn-secondary" to={`${path}/edit`}>
            Continue draft<span className="sr-only"> {item.referenceNo}</span>
          </Link>
        ) : (
          <Link className="btn btn-secondary" to={path}>
            View status<span className="sr-only"> of {item.referenceNo}</span>
          </Link>
        )}
        {item.status === 'APPROVED' && (
          <Link className="btn btn-primary" to={`${path}/pass`}>
            View pass<span className="sr-only"> {item.referenceNo}</span>
          </Link>
        )}
      </div>
    </li>
  )
}

export function ApplicationsPage() {
  const { api } = useSession()
  const load = useCallback(() => api.listApplications(), [api])
  const { resource, reload } = useResource(load)

  return (
    <>
      <PageHeading title="My applications" />
      <p className="mb-5">
        <Link className="btn btn-primary" to="/apply">
          Apply for a permit
        </Link>
      </p>
      <ResourceView resource={resource} onRetry={reload}>
        {(applications) =>
          applications.length === 0 ? (
            <p>You have no applications yet.</p>
          ) : (
            <ul className="space-y-4">
              {applications.map((item) => (
                <ApplicationCard key={item.applicationId} item={item} />
              ))}
            </ul>
          )
        }
      </ResourceView>
    </>
  )
}
