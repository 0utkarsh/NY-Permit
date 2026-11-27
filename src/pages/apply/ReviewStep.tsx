import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Application, PicnicDetails } from '../../api/types.ts'
import { Facts } from '../../components/Facts.tsx'
import type { DetailStep } from '../../domain/form.ts'
import { formatDay } from '../../domain/format.ts'
import { CATEGORY_LABELS, DC_NOTE, DOCUMENT_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import type { WizardStep } from './steps.ts'

interface ReviewStepProps {
  application: Application
  details: PicnicDetails
  onEdit: (step: DetailStep | 'photos') => void
  onBack: (step: WizardStep) => void
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No')

interface SectionProps {
  title: string
  onEdit: () => void
  children: ReactNode
}

function Section({ title, onEdit, children }: SectionProps) {
  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" className="link" onClick={onEdit}>
          Edit<span className="sr-only"> {title}</span>
        </button>
      </div>
      {children}
    </section>
  )
}

export function ReviewStep({ application, details, onEdit, onBack }: ReviewStepProps) {
  const { vehicle, challans, driver } = details
  return (
    <>
      <p className="mb-4">
        Draft <strong className="break-all">{application.referenceNo}</strong> is saved. It is not
        submitted yet.
      </p>
      {application.approvalLevel === 'DC' && <p className="alert alert-info">{DC_NOTE}</p>}
      <div className="space-y-4">
        <Section title="Trip" onEdit={() => { onEdit('trip') }}>
          <Facts
            items={[
              ['Group leader', details.leaderName],
              ['Travel date', formatDay(details.travelDate)],
              ['Departure', `${details.departureTime} IST`],
              ['Return home by', `${details.returnTime} IST`],
              ['Starting point', details.startPoint],
              ['Picnic spot', details.spot],
              ['Destination district', details.destinationDistrict],
              ['Driving time one way', `${String(details.driveMinutes)} minutes`],
              ['Route to the spot', details.routeOut],
              ['Return route', details.routeBack],
            ]}
          />
        </Section>
        <Section title="Vehicle and challans" onEdit={() => { onEdit('vehicle') }}>
          <Facts
            items={[
              ['Registration number', vehicle.registrationNo],
              ['Type', CATEGORY_LABELS[vehicle.category]],
              ['Use', USAGE_LABELS[vehicle.usage]],
              ['Seating capacity', vehicle.seatingCapacity],
              ['Owner', vehicle.ownerName],
              ["Owner's mobile", vehicle.ownerMobileNumber],
              ['Needs fitness certificate', yesNo(vehicle.fitnessRequired)],
              ['Needs vehicle permit', yesNo(vehicle.permitRequired)],
              ['Needs speed limiter', yesNo(vehicle.speedLimiterRequired)],
              ['Challans on record', challans.onRecord],
              ['Unpaid challans', challans.unpaid],
              ['Unpaid amount (rupees)', challans.unpaidAmount],
            ]}
          />
        </Section>
        <Section title="Driver" onEdit={() => { onEdit('driver') }}>
          <Facts
            items={[
              ['Name', driver.name],
              ['Mobile', driver.mobileNumber],
              ['Licence number', driver.licenceNo],
              ['Licence class', driver.licenceClass],
              ['Licence class covers this vehicle', yesNo(driver.licenceClassCovers)],
              ['Licence suspended', yesNo(driver.suspended)],
              ['Relevant conviction in last three years', yesNo(driver.recentConviction)],
              ['Physically and mentally fit', yesNo(driver.medicallyFit)],
              ['Knows the route', yesNo(driver.knowsRoute)],
            ]}
          />
        </Section>
        <Section title="Passengers" onEdit={() => { onEdit('passengers') }}>
          <ol className="list-decimal pl-6">
            {details.passengerNames.map((name, index) => (
              // Names can repeat and this list never reorders.
              <li key={index} className="break-words">
                {name}
              </li>
            ))}
          </ol>
          <p className="mt-2">Handyman: {details.handymanName ?? 'None'}</p>
        </Section>
        <Section title="Document photos" onEdit={() => { onEdit('photos') }}>
          <ul className="space-y-1">
            {application.requiredDocuments.map((type) => {
              const document = application.documents.find((item) => item.documentType === type)
              const validity = document?.lifetime
                ? ', lifetime'
                : document?.validUntil
                  ? `, valid until ${formatDay(document.validUntil)}`
                  : ''
              return (
                <li key={type}>
                  {DOCUMENT_LABELS[type]}:{' '}
                  <strong>{document === undefined ? 'not uploaded' : `uploaded${validity}`}</strong>
                </li>
              )
            })}
          </ul>
        </Section>
      </div>
      <div className="actions">
        <Link className="btn btn-primary" to={`/applications/${application.applicationId}/submit`}>
          Continue to submit
        </Link>
        <button type="button" className="btn btn-secondary" onClick={() => { onBack('photos') }}>
          Back
        </button>
      </div>
    </>
  )
}
