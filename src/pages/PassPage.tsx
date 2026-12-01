import { QRCodeSVG } from 'qrcode.react'
import { useCallback, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { EmergencyContact, Pass, PicnicPass } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { ActionBar } from '../components/ActionBar.tsx'
import { Alert } from '../components/Alert.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { PassConfirmation } from '../components/PassConfirmation.tsx'
import { PassSteps } from '../components/PassSteps.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { useApplicationId } from '../components/useApplication.ts'
import { useLimits } from '../components/useLimits.ts'
import { useResource } from '../components/useResource.ts'
import { emergencyContacts, telHref } from '../domain/district.ts'
import { formatDay } from '../domain/format.ts'
import { displayName } from '../domain/names.ts'
import { Icon } from './apply/Icon.tsx'

const CHECKLIST = [
  'First-aid kit',
  'Drinking water',
  'Usable spare tyre',
  'Jack',
  'Wheel spanner',
  'Fire extinguisher (where available)',
]

/** What a checkpoint reads beside the code, in this order. */
function passFacts(trip: PicnicPass): [label: string, value: ReactNode][] {
  const day = formatDay(trip.travelDate)
  return [
    ['Applicant (group leader)', displayName(trip.leaderFirstName, trip.leaderLastName)],
    ['Name of driver', displayName(trip.driverFirstName, trip.driverLastName)],
    [
      'Total passengers',
      <>
        {trip.passengers.length} <span>(driver and handyman not included)</span>
      </>,
    ],
    ['Vehicle registration', trip.vehicleRegistrationNo],
    ['Trip start date and time', `${day}, ${trip.departureTime} IST`],
    ['Trip end date and time (planned return)', `${day}, ${trip.returnTime} IST`],
    ['Must be home by', `${trip.returnDeadline} IST`],
  ]
}

interface PassSheetProps {
  referenceNo: string
  qrText: string
  trip: PicnicPass
  contacts: readonly EmergencyContact[]
}

/** The sheet that is printed, the only part of the page that is. */
function PassSheet({ referenceNo, qrText, trip, contacts }: PassSheetProps) {
  return (
    <article className="sheet">
      <header className="text-center">
        <h2 className="text-xl font-bold print:text-base">Picnic journey permit pass (pilot)</h2>
        <p>
          Reference number: <strong className="inline-block">{referenceNo}</strong>
        </p>
      </header>
      <div className="qr-frame">
        {/* The margin is left to the frame so that the code itself prints 11 cm wide. */}
        <QRCodeSVG
          value={qrText}
          level="Q"
          marginSize={0}
          className="qr-code"
          role="img"
          title={`Permit QR code for ${referenceNo}`}
        />
      </div>
      <dl className="pass-facts">
        {passFacts(trip).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-center text-sm print:text-xs">
        Print at 100% scale. The QR code should measure 11 cm on each side. Keep the white space
        around it clear.
      </p>

      <section aria-labelledby="checklist-title">
        <h3 id="checklist-title" className="font-semibold">
          Check before departure
        </h3>
        <ul className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-[repeat(3,auto)] print:justify-between">
          {CHECKLIST.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden="true" className="inline-block size-3.5 shrink-0 border border-black" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="emergency-title">
        <div className="print:flex print:items-baseline print:gap-3">
          <h3 id="emergency-title" className="font-semibold">
            Emergency numbers
          </h3>
          <ul className="flex flex-wrap gap-x-5 text-lg print:gap-x-4 print:text-base">
            {contacts.map((contact, index) => (
              <li key={`${String(index)}-${contact.number}`}>
                {contact.label}{' '}
                <a href={telHref(contact.number)} className="link font-bold print:min-h-0">
                  {contact.number}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p>
          The district numbers (police control room, police station, hospital and fire) come from
          the District Administration. Save them in your phone before departure.
        </p>
      </section>
    </article>
  )
}

interface PassViewProps {
  pass: Pass
  applicationId: string
  contacts: readonly EmergencyContact[]
}

function PassView({ pass, applicationId, contacts }: PassViewProps) {
  const { referenceNo, status, picnic: trip } = pass.pass
  if (trip === null || trip === undefined) {
    return (
      <>
        <div className="print:hidden">
          <PageHeading title="Permit pass" />
        </div>
        <Alert tone="error">The server sent a pass without trip details, so it cannot be shown.</Alert>
      </>
    )
  }
  const day = formatDay(trip.travelDate)
  return (
    <>
      {status === 'APPROVED' ? (
        <PassConfirmation referenceNo={referenceNo} summary={`${trip.spot} · ${day}`} />
      ) : (
        <div className="print:hidden">
          <PageHeading title="Permit pass" />
        </div>
      )}
      {/* On a phone the pass comes first, so it can be shown at a checkpoint without scrolling. */}
      <div className="flex flex-col gap-6 print:block">
        <div className="order-last sm:order-none print:hidden">
          <PassSteps day={day} vehicle={trip.vehicleRegistrationNo} homeBy={trip.returnDeadline} />
        </div>
        <div className="sm:rounded-2xl sm:border sm:border-slate-200 sm:bg-slate-100 sm:p-6 print:rounded-none print:border-0 print:bg-transparent print:p-0">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 print:hidden">
            <span className="font-semibold text-slate-900">Your pass</span>
            <span className="hint text-slate-600">Fits on one A4 or Letter sheet</span>
          </p>
          <PassSheet referenceNo={referenceNo} qrText={pass.qrText} trip={trip} contacts={contacts} />
        </div>
      </div>

      <ActionBar>
        <Link className="btn btn-secondary" to={`/applications/${applicationId}`}>
          <Icon name="chevronLeft" />
          Back<span className="sr-only"> to status</span>
        </Link>
        <button
          type="button"
          className="btn btn-primary action-main"
          onClick={() => {
            window.print()
          }}
        >
          <Icon name="printer" />
          Print pass
        </button>
      </ActionBar>
    </>
  )
}

export function PassPage() {
  const { api } = useSession()
  const applicationId = useApplicationId()
  const load = useCallback(() => api.getPass(applicationId), [api, applicationId])
  const { resource, reload } = useResource(load)
  const contacts = emergencyContacts(useLimits('', 'pass').limits)

  return (
    <>
      {resource.status !== 'ready' && (
        <div className="print:hidden">
          <PageHeading title="Permit pass" />
        </div>
      )}
      <ResourceView resource={resource} onRetry={reload}>
        {(pass) => <PassView pass={pass} applicationId={applicationId} contacts={contacts} />}
      </ResourceView>
    </>
  )
}
