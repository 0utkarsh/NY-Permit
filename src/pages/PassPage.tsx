import { QRCodeSVG } from 'qrcode.react'
import { useCallback, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Pass, PicnicPass } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { PageHeading } from '../components/PageHeading.tsx'
import { ResourceView } from '../components/ResourceView.tsx'
import { useApplicationId } from '../components/useApplication.ts'
import { useResource } from '../components/useResource.ts'
import { formatDay } from '../domain/format.ts'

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
    ['Applicant (group leader)', trip.leaderName],
    ['Name of driver', trip.driverName],
    [
      'Total passengers',
      <>
        {trip.passengerNames.length} <span>(driver and handyman not included)</span>
      </>,
    ],
    ['Vehicle registration', trip.vehicleRegistrationNo],
    ['Trip start date and time', `${day}, ${trip.departureTime} IST`],
    ['Trip end date and time (planned return)', `${day}, ${trip.returnTime} IST`],
    ['Must be home by', `${trip.returnDeadline} IST`],
  ]
}

function PassSheet({ pass, applicationId }: { pass: Pass; applicationId: string }) {
  const trip = pass.pass.picnic
  if (trip === null || trip === undefined) {
    return <Alert tone="error">The server sent a pass without trip details, so it cannot be shown.</Alert>
  }
  return (
    <>
      <div className="mb-4 print:hidden">
        <p className="mb-3">
          Print this sheet and carry it on the trip. Print at <strong>100% scale</strong> ("Actual
          size"), not "Fit to page".
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              window.print()
            }}
          >
            Print pass
          </button>
          <Link className="btn btn-secondary" to={`/applications/${applicationId}`}>
            Back to status
          </Link>
        </div>
      </div>

      <article className="sheet">
        <header className="text-center">
          <h2 className="text-xl font-bold print:text-base">Picnic journey permit pass (pilot)</h2>
          <p>
            Reference number: <strong className="break-all">{pass.pass.referenceNo}</strong>
          </p>
        </header>
        <div className="qr-frame">
          {/* The margin is left to the frame so that the code itself prints 11 cm wide. */}
          <QRCodeSVG
            value={pass.qrText}
            level="Q"
            marginSize={0}
            className="qr-code"
            role="img"
            title={`Permit QR code for ${pass.pass.referenceNo}`}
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
            <p className="text-lg font-bold print:text-base">
              <a href="tel:108">108</a> (ambulance) and <a href="tel:112">112</a> (emergency)
            </p>
          </div>
          <p>
            The district numbers (police control room, police station, hospital and fire) come from
            the District Administration. Save them in your phone before departure.
          </p>
        </section>
      </article>
    </>
  )
}

export function PassPage() {
  const { api } = useSession()
  const applicationId = useApplicationId()
  const load = useCallback(() => api.getPass(applicationId), [api, applicationId])
  const { resource, reload } = useResource(load)

  return (
    <>
      <div className="print:hidden">
        <PageHeading title="Permit pass" />
      </div>
      <ResourceView resource={resource} onRetry={reload}>
        {(pass) => <PassSheet pass={pass} applicationId={applicationId} />}
      </ResourceView>
    </>
  )
}
