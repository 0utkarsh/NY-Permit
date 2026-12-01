import { useId, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { messageOf } from '../api/client.ts'
import type { Application, PermitStatus } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { Card } from '../components/Card.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { Facts } from '../components/Facts.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { StatusNextSteps, type NextStep } from '../components/StatusNextSteps.tsx'
import { StatusTimeline, type TimelineStep } from '../components/StatusTimeline.tsx'
import { useApplication } from '../components/useApplication.ts'
import { useLimits } from '../components/useLimits.ts'
import {
  attemptsMessage,
  CHANGE_WARNING,
  changeState,
  lockedMessage,
  RESUBMITTED_MESSAGE,
  rejectionsOf,
} from '../domain/changes.ts'
import { earliestTravelDate } from '../domain/district.ts'
import { formatDay, formatInstant } from '../domain/format.ts'
import { displayName } from '../domain/names.ts'
import { reviewMessage } from '../domain/review.ts'
import { DC_NOTE, REVIEWING_OFFICER } from '../domain/labels.ts'
import { Icon } from './apply/Icon.tsx'

type Decided = Exclude<PermitStatus, 'DRAFT'>

const HEADLINES: Record<Decided, string> = {
  SUBMITTED: 'Your application is being reviewed',
  APPROVED: 'Your trip is approved',
  REJECTED: 'Your application was not approved',
  WITHDRAWN: 'This application was withdrawn',
}

const BANDS: Record<Decided, string> = {
  SUBMITTED: 'border-brand-100 bg-brand-50',
  APPROVED: 'border-green-200 bg-green-50',
  REJECTED: 'border-red-200 bg-red-50',
  WITHDRAWN: 'border-amber-200 bg-amber-50',
}

const hasDecision = (application: Application) =>
  (application.decidedAt ?? null) !== null || (application.decisionReason ?? null) !== null

function meaningOf(status: Decided, application: Application): string {
  const trip = application.details.picnic
  switch (status) {
    case 'SUBMITTED':
      return 'You do not need to do anything now. The decision will appear on this page.'
    case 'APPROVED':
      return trip === null
        ? 'Print the pass and carry it in the vehicle.'
        : `You can travel on ${formatDay(trip.travelDate)}. Print the pass and carry it in the vehicle.`
    case 'REJECTED':
      return [
        'Travel is not permitted on this application.',
        rejectionsOf(application).length === 0 ? null : 'The reason is given below.',
        changeState(application) === 'reapply' ? 'You can change it and submit it again.' : null,
      ]
        .filter((part) => part !== null)
        .join(' ')
    case 'WITHDRAWN':
      return 'Travel is not permitted on this application.'
  }
}

function timelineOf(status: Decided, application: Application): TimelineStep[] {
  const decidedAt = application.decidedAt ?? null
  // The last rejection of a rejected application is its present state; the rest were followed by another try.
  const rejections = rejectionsOf(application)
  const earlier = status === 'REJECTED' ? rejections.slice(0, -1) : rejections
  const reviewer = application.approvalLevel === 'DC' ? 'the District Commissioner' : `the ${REVIEWING_OFFICER}`
  const start: TimelineStep[] = [
    { title: 'Draft saved', state: 'done' },
    { title: 'Submitted', state: 'done', detail: 'Confirmed with OTPs from you and the vehicle owner' },
    ...earlier.flatMap(({ rejectedAt }): TimelineStep[] => [
      { title: 'Rejected', state: 'done', tone: 'bad', at: rejectedAt },
      { title: 'Submitted again', state: 'done' },
    ]),
  ]
  const decision: TimelineStep[] = hasDecision(application)
    ? [{ title: 'Decision made', state: 'done', at: decidedAt }]
    : []
  switch (status) {
    case 'SUBMITTED':
      return [
        ...start,
        { title: 'Under review', state: 'current', detail: `With ${reviewer}` },
        { title: 'Decision', state: 'upcoming', detail: reviewMessage(null) },
      ]
    case 'APPROVED':
      return [...start, { title: 'Approved', state: 'done', tone: 'good', at: decidedAt }]
    case 'REJECTED':
      return [
        ...start,
        { title: 'Rejected', state: 'done', tone: 'bad', at: decidedAt ?? rejections.at(-1)?.rejectedAt ?? null },
      ]
    case 'WITHDRAWN':
      return [...start, ...decision, { title: 'Withdrawn', state: 'done', tone: 'warn' }]
  }
}

function reapplySteps(application: Application): NextStep[] {
  return [
    {
      title: 'Edit the application',
      body: 'Put the problem right and replace any photos that need it. It keeps its reference number.',
    },
    {
      title: 'Submit it again',
      body: [
        'You and the vehicle owner get new OTPs, and it is reviewed again.',
        attemptsMessage(application.resubmissionsLeft),
      ]
        .filter((part) => part !== null)
        .join(' '),
    },
  ]
}

function nextStepsOf(status: Decided, application: Application): NextStep[] {
  const trip = application.details.picnic
  switch (status) {
    case 'SUBMITTED':
      return [
        application.approvalLevel === 'DC'
          ? { title: 'District Commissioner review', body: DC_NOTE }
          : {
              title: `${REVIEWING_OFFICER} review`,
              body: `The ${REVIEWING_OFFICER} checks the trip details and the document photos.`,
            },
        {
          title: 'Decision',
          body: 'The decision appears on this page as soon as it is made. Check back well before your travel date.',
        },
        { title: 'If it is approved', body: 'You print a pass with a QR code and carry it in the vehicle.' },
      ]
    case 'APPROVED':
      return [
        {
          title: 'Print the pass',
          body: 'Print it at 100% scale ("Actual size"), not "Fit to page", so that the QR code can be scanned.',
        },
        {
          title: 'Put it inside the windscreen',
          body: 'Paste it where it can be seen from outside. Checkpoints scan its QR code.',
        },
        {
          title: 'Travel as planned',
          body: `${trip === null ? 'Travel' : `Travel on ${formatDay(trip.travelDate)}`} and keep to the times printed on the pass.`,
        },
      ]
    case 'REJECTED':
      return [
        ...(rejectionsOf(application).length === 0
          ? []
          : [{ title: 'Read the reason', body: 'It explains why the trip was not approved.' }]),
        ...(changeState(application) === 'reapply'
          ? reapplySteps(application)
          : [
              { title: 'This application is closed', body: 'It cannot be changed or used for the trip.' },
              {
                title: 'Apply again if you can fix the problem',
                body: 'Start a new application with the problem put right. It is checked again from the start.',
              },
            ]),
      ]
    case 'WITHDRAWN':
      return [
        {
          title: 'This application is closed',
          body: hasDecision(application)
            ? 'Any pass printed for it is no longer valid.'
            : 'It will not be decided.',
        },
        { title: 'Apply again to travel', body: 'Start a new application if the trip goes ahead after all.' },
      ]
  }
}

/** Every reason the application was rejected for, the latest first. */
function Rejections({ application }: { application: Application }) {
  const rejections = [...rejectionsOf(application)].reverse()
  if (rejections.length === 0) return null
  const title =
    application.status !== 'REJECTED'
      ? 'Why it was rejected before'
      : rejections.length === 1
        ? 'Reason for the decision'
        : 'Reasons for the decisions'
  return (
    <Card title={title}>
      <ol className="space-y-4">
        {rejections.map(({ reason, rejectedAt }, index) => (
          // The list only ever grows, and reasons and times can repeat.
          <li key={rejections.length - index}>
            <blockquote
              className={`rounded-lg border-l-4 bg-slate-50 px-4 py-3 break-words whitespace-pre-wrap text-slate-800 ${
                application.status === 'REJECTED' && index === 0 ? 'border-red-600' : 'border-slate-300'
              }`}
            >
              {reason.trim() === '' ? 'No reason was given.' : reason}
            </blockquote>
            {rejectedAt !== null && (
              <p className="hint mt-2">
                Rejected on <time dateTime={rejectedAt}>{formatInstant(rejectedAt)}</time>
              </p>
            )}
          </li>
        ))}
      </ol>
    </Card>
  )
}

/** The reason for a decision other than a rejection. */
function Decision({ application }: { application: Application }) {
  const { status, decisionReason, decidedAt } = application
  if (status === 'REJECTED' || decisionReason === null || decisionReason === undefined) return null
  return (
    <Card title={status === 'WITHDRAWN' ? 'Decision made before withdrawal' : 'Reason for the decision'}>
      <blockquote className="rounded-lg border-l-4 border-slate-300 bg-slate-50 px-4 py-3 break-words whitespace-pre-wrap text-slate-800">
        {decisionReason}
      </blockquote>
      {decidedAt !== null && decidedAt !== undefined && (
        <p className="hint mt-3">
          Decided on <time dateTime={decidedAt}>{formatInstant(decidedAt)}</time>
        </p>
      )}
    </Card>
  )
}

/** The confirmation straight after submitting, with the reference to keep. */
function SubmittedPanel({ referenceNo }: { referenceNo: string }) {
  return (
    <div role="status" className="rounded-xl bg-green-700 px-5 py-6 text-center text-white sm:px-8 sm:py-8">
      <h2 className="text-2xl font-bold sm:text-3xl">Application submitted</h2>
      <p className="mt-3">Your reference number</p>
      <p className="text-2xl font-bold tracking-wide break-words sm:text-3xl">{referenceNo}</p>
      <p className="mt-3 text-green-50">Keep it for your records.</p>
    </div>
  )
}

function StatusSummary({ status, application }: { status: Decided; application: Application }) {
  const headline = useId()
  return (
    <section aria-labelledby={headline} className="card overflow-hidden p-0 sm:p-0">
      <div className={`border-b px-5 py-5 sm:px-6 ${BANDS[status]}`}>
        <StatusBadge status={status} />
        <h2 id={headline} className="mt-3 text-xl leading-snug font-bold text-slate-900 sm:text-2xl">
          {HEADLINES[status]}
        </h2>
        <p className="mt-1 text-slate-700">{meaningOf(status, application)}</p>
        {status === 'APPROVED' && (
          <Link
            className="btn btn-primary mt-4 w-full sm:w-auto"
            to={`/applications/${application.applicationId}/pass`}
          >
            View and print the pass
          </Link>
        )}
      </div>
      <div className="px-5 py-5 sm:px-6">
        <h3 className="mb-4 text-sm font-semibold tracking-wide text-slate-600 uppercase">Progress</h3>
        <StatusTimeline steps={timelineOf(status, application)} />
      </div>
    </section>
  )
}

function Notice({ children }: { children: string }) {
  return (
    <p className="callout flex items-start gap-3">
      <Icon name="info" className="mt-0.5 text-brand-700" />
      <span>{children}</span>
    </p>
  )
}

/** Why the application can no longer be changed, which depends on the notice period now in force. */
function LockedNotice({ travelDate }: { travelDate: string | null }) {
  const { limits, loading } = useLimits('', 'status')
  return loading ? null : <Notice>{lockedMessage(travelDate, earliestTravelDate(limits))}</Notice>
}

interface StatusViewProps {
  application: Application
  status: Decided
  justWithdrawn: boolean
  onWithdrawn: () => void
  /** The server's answer when taking the application back to change it failed. */
  changeRefused: string | null
  onChangeRefused: (message: string) => void
}

function StatusView(props: StatusViewProps) {
  const { application, status, justWithdrawn, onWithdrawn, changeRefused, onChangeRefused } = props
  const { api } = useSession()
  const location = useLocation()
  const navigate = useNavigate()
  const withdrawHeading = useId()
  const changeHeading = useId()
  const [confirming, setConfirming] = useState<'withdraw' | 'change' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { applicationId } = application
  const trip = application.details.picnic
  const change = changeState(application)
  const justSubmitted = status === 'SUBMITTED' && Reflect.get(Object(location.state), 'submitted') === true
  const canWithdraw = status === 'SUBMITTED' || status === 'APPROVED'
  const applyAgain =
    change === 'reapply' ? (
      <Link className="btn btn-primary w-full sm:w-auto" to={`/applications/${applicationId}/edit`}>
        Edit and reapply
      </Link>
    ) : status === 'REJECTED' || status === 'WITHDRAWN' ? (
      <Link className="btn btn-primary w-full sm:w-auto" to="/apply">
        Start a new application
      </Link>
    ) : undefined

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
      setConfirming(null)
    }
  }

  async function reopen() {
    if (trip === null) return
    setBusy(true)
    try {
      await api.updateApplication(applicationId, trip)
    } catch (failure) {
      setBusy(false)
      setConfirming(null)
      onChangeRefused(messageOf(failure))
      return
    }
    void navigate(`/applications/${applicationId}/edit`, { replace: true, state: { reopened: true } })
  }

  return (
    <div className="space-y-6">
      {justSubmitted && <SubmittedPanel referenceNo={application.referenceNo} />}
      {justWithdrawn && <Alert tone="success">Your application is withdrawn.</Alert>}
      <StatusSummary status={status} application={application} />
      <Decision application={application} />
      <Rejections application={application} />
      <StatusNextSteps steps={nextStepsOf(status, application)} action={applyAgain} />
      <Card title="Your application">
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
                  ['Group leader', displayName(trip.leaderFirstName, trip.leaderLastName)] as [string, string],
                ]),
          ]}
        />
      </Card>
      {change === 'open' && (
        <section aria-labelledby={changeHeading} className="rounded-xl border border-slate-200 p-5 sm:p-6">
          <h2 id={changeHeading} className="card-title">
            Need to change something?
          </h2>
          <p className="mt-1 text-slate-600">
            You can change your application until an official starts reviewing it, or until it is too close to your
            trip date.
          </p>
          {changeRefused !== null && <Alert tone="error">{changeRefused}</Alert>}
          <button
            type="button"
            className="btn btn-secondary mt-4"
            onClick={() => {
              setConfirming('change')
            }}
          >
            Change your application
          </button>
        </section>
      )}
      {change !== 'open' && changeRefused !== null && <Alert tone="error">{changeRefused}</Alert>}
      {change === 'locked' && changeRefused === null && <LockedNotice travelDate={trip?.travelDate ?? null} />}
      {change === 'resubmitted' && <Notice>{RESUBMITTED_MESSAGE}</Notice>}
      {canWithdraw && (
        <section aria-labelledby={withdrawHeading} className="rounded-xl border border-slate-200 p-5 sm:p-6">
          <h2 id={withdrawHeading} className="card-title">
            Trip not going ahead?
          </h2>
          <p className="mt-1 text-slate-600">
            If you no longer need the permit, withdraw your application.
            {status === 'APPROVED' ? ' The pass will stop being valid.' : ''} This cannot be undone.
          </p>
          {error !== null && <Alert tone="error">{error}</Alert>}
          <button
            type="button"
            className="btn btn-danger mt-4"
            onClick={() => {
              setConfirming('withdraw')
            }}
          >
            Withdraw application
          </button>
        </section>
      )}
      <Link className="btn btn-secondary w-full sm:w-auto" to="/">
        <Icon name="chevronLeft" />
        Back to my applications
      </Link>
      {confirming === 'change' && (
        <ConfirmDialog
          title="Change your application?"
          confirmLabel="Yes, change it"
          cancelLabel="No, keep it as it is"
          tone="primary"
          busy={busy}
          onConfirm={() => void reopen()}
          onCancel={() => {
            setConfirming(null)
          }}
        >
          <p>{CHANGE_WARNING}</p>
        </ConfirmDialog>
      )}
      {confirming === 'withdraw' && (
        <ConfirmDialog
          title="Withdraw this application?"
          confirmLabel="Yes, withdraw"
          cancelLabel="Keep it"
          busy={busy}
          onConfirm={() => void withdraw()}
          onCancel={() => {
            setConfirming(null)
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
  const [changeRefused, setChangeRefused] = useState<string | null>(null)
  const loaded = resource.status === 'ready' ? resource.data : null
  const trip = loaded?.details.picnic ?? null

  function onWithdrawn() {
    setJustWithdrawn(true)
    setChangeRefused(null)
    reload()
  }

  function onChangeRefused(message: string) {
    setChangeRefused(message)
    reload()
  }

  return (
    <>
      <PageHeading
        title="Application status"
        eyebrow={loaded === null ? undefined : `Reference ${loaded.referenceNo}`}
        description={trip === null ? undefined : `${trip.spot} · ${formatDay(trip.travelDate)}`}
      />
      <ResourceView resource={resource} onRetry={reload}>
        {(application) =>
          application.status === 'DRAFT' ? (
            <Navigate to={`/applications/${application.applicationId}/edit`} replace />
          ) : (
            <StatusView
              application={application}
              status={application.status}
              justWithdrawn={justWithdrawn}
              onWithdrawn={onWithdrawn}
              changeRefused={changeRefused}
              onChangeRefused={onChangeRefused}
            />
          )
        }
      </ResourceView>
    </>
  )
}
