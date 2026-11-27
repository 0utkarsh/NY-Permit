import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { messageOf } from '../api/client.ts'
import type { Application } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { Facts } from '../components/Facts.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { useApplication } from '../components/useApplication.ts'
import { formatDay, formatInstant } from '../domain/format.ts'
import { DC_NOTE } from '../domain/labels.ts'

function Decision({ application }: { application: Application }) {
  const { status, decisionReason, decidedAt } = application
  if (decisionReason === null || decisionReason === undefined) return null
  return (
    <section className="card" aria-labelledby="decision-title">
      <h2 id="decision-title" className="font-semibold">
        {status === 'WITHDRAWN' ? 'Decision made before withdrawal' : 'Reason for the decision'}
      </h2>
      <p className="mt-1 break-words whitespace-pre-wrap">{decisionReason}</p>
      {decidedAt !== null && decidedAt !== undefined && (
        <p className="hint mt-2">Decided on {formatInstant(decidedAt)}</p>
      )}
    </section>
  )
}

interface StatusViewProps {
  application: Application
  justWithdrawn: boolean
  onWithdrawn: () => void
}

function StatusView({ application, justWithdrawn, onWithdrawn }: StatusViewProps) {
  const { api } = useSession()
  const location = useLocation()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { status, applicationId } = application
  const trip = application.details.picnic
  const justSubmitted = status === 'SUBMITTED' && Reflect.get(Object(location.state), 'submitted') === true

  async function withdraw() {
    setBusy(true)
    setError(null)
    try {
      await api.withdrawApplication(applicationId)
      onWithdrawn()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="space-y-4">
      {justSubmitted && (
        <Alert tone="success">Your application is submitted. Check back here for the decision.</Alert>
      )}
      {justWithdrawn && <Alert tone="success">Your application is withdrawn.</Alert>}
      <section className="card">
        <p className="mb-3">
          <StatusBadge status={status} />
        </p>
        <Facts
          items={[
            ['Reference number', application.referenceNo],
            ...(trip === null
              ? []
              : [
                  ['Travel date', formatDay(trip.travelDate)] as [string, string],
                  ['Departure and planned return', `${trip.departureTime} to ${trip.returnTime} IST`] as [string, string],
                  ['Picnic spot', trip.spot] as [string, string],
                  ['Vehicle', trip.vehicle.registrationNo] as [string, string],
                  ['Group leader', trip.leaderName] as [string, string],
                ]),
          ]}
        />
        {application.approvalLevel === 'DC' && status === 'SUBMITTED' && (
          <p className="hint mt-3">{DC_NOTE}</p>
        )}
      </section>
      <Decision application={application} />
      {error !== null && <Alert tone="error">{error}</Alert>}
      <div className="actions">
        {status === 'APPROVED' && (
          <Link className="btn btn-primary" to={`/applications/${applicationId}/pass`}>
            View pass
          </Link>
        )}
        {(status === 'SUBMITTED' || status === 'APPROVED') && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setConfirming(true)
            }}
          >
            Withdraw
          </button>
        )}
        <Link className="btn btn-secondary" to="/">
          Back to my applications
        </Link>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Withdraw this application?"
          confirmLabel="Yes, withdraw"
          cancelLabel="Keep it"
          busy={busy}
          onConfirm={() => void withdraw()}
          onCancel={() => {
            setConfirming(false)
          }}
        >
          <p>
            {status === 'APPROVED'
              ? 'The approved pass will stop being valid and travel will not be permitted on it.'
              : 'The application will not be decided.'}{' '}
            This cannot be undone. To travel, you would have to apply again.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export function StatusPage() {
  const { resource, reload } = useApplication()
  const [justWithdrawn, setJustWithdrawn] = useState(false)

  function onWithdrawn() {
    setJustWithdrawn(true)
    reload()
  }

  return (
    <>
      <PageHeading title="Application status" />
      <ResourceView resource={resource} onRetry={reload}>
        {(application) =>
          application.status === 'DRAFT' ? (
            <Navigate to={`/applications/${application.applicationId}/edit`} replace />
          ) : (
            <StatusView
              application={application}
              justWithdrawn={justWithdrawn}
              onWithdrawn={onWithdrawn}
            />
          )
        }
      </ResourceView>
    </>
  )
}
