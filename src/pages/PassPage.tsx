import { QRCodeSVG } from 'qrcode.react'
import { useCallback } from 'react'
import { Link } from 'react-router'
import type { Pass } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { Alert } from '../components/Alert.tsx'
import { Facts } from '../components/Facts.tsx'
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
        <h2 className="text-center text-xl font-bold print:text-base">
          Picnic journey permit pass (pilot)
        </h2>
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
        <p className="text-center text-sm">
          Print at 100% scale. The QR code should measure 11 cm on each side. Keep the white space
          around it clear.
        </p>
        <Facts
          items={[
            ['Reference number', pass.pass.referenceNo],
            ['Vehicle number', trip.vehicleRegistrationNo],
            ['Travel date', formatDay(trip.travelDate)],
            ['Departure', `${trip.departureTime} IST`],
            ['Return deadline: be home by', `${trip.returnDeadline} IST`],
          ]}
        />

        <section aria-labelledby="checklist-title">
          <h3 id="checklist-title" className="font-semibold">
            Check before departure
          </h3>
          <ul className="grid gap-x-6 sm:grid-cols-2 print:grid-cols-2">
            {CHECKLIST.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block size-3.5 shrink-0 border border-black" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="emergency-title">
          <h3 id="emergency-title" className="font-semibold">
            Emergency numbers
          </h3>
          <p className="text-lg font-bold">
            <a href="tel:108">108</a> (ambulance) and <a href="tel:112">112</a> (emergency)
          </p>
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
