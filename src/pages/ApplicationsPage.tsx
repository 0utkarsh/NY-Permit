import { useCallback } from 'react'
import { Link } from 'react-router'
import type { ApplicationListItem } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { useResource } from '../components/useResource.ts'
import { formatDay } from '../domain/format.ts'

function ApplicationCard({ item }: { item: ApplicationListItem }) {
  const path = `/applications/${item.applicationId}`
  const draft = item.status === 'DRAFT'
  const approved = item.status === 'APPROVED'
  return (
    <li className="card">
      <StatusBadge status={item.status} />
      <h2 className="card-title mt-2">{formatDay(item.permitDate)}</h2>
      <p className="mt-1 font-medium break-words">{item.picnic?.spot}</p>
      <p className="break-words">
        {item.picnic === null || item.picnic === undefined
          ? null
          : `${item.picnic.vehicleRegistrationNo}, led by ${item.picnic.leaderName}`}
      </p>
      <p className="hint mt-1 break-all">Reference {item.referenceNo}</p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        {approved && (
          <Link className="btn btn-primary" to={`${path}/pass`}>
            View pass<span className="sr-only"> {item.referenceNo}</span>
          </Link>
        )}
        {draft ? (
          <Link className="btn btn-primary-outline" to={`${path}/edit`}>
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

const applyButton = (
  <Link className="btn btn-primary w-full sm:w-auto" to="/apply">
    Apply for a permit
  </Link>
)

export function ApplicationsPage() {
  const { api } = useSession()
  const load = useCallback(() => api.listApplications(), [api])
  const { resource, reload } = useResource(load)
  const empty = resource.status === 'ready' && resource.data.length === 0

  return (
    <>
      <PageHeading title="My applications" />
      {!empty && <p className="mb-4">{applyButton}</p>}
      <ResourceView resource={resource} onRetry={reload}>
        {(applications) =>
          applications.length === 0 ? (
            <div className="card py-8 text-center">
              <h2 className="card-title">You have no applications yet.</h2>
              <p className="mt-2 mb-5">Apply for a permit before a group picnic trip by road.</p>
              {applyButton}
            </div>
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
