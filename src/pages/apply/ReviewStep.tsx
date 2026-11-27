import { Link } from 'react-router'
import type { ReactNode } from 'react'
import type { Application, PicnicDetails, PicnicVehicle } from '../../api/types.ts'
import { ActionBar } from '../../components/ActionBar.tsx'
import { Card } from '../../components/Card.tsx'
import { Facts } from '../../components/Facts.tsx'
import { SavedProblems } from '../../components/SavedProblems.tsx'
import { formatDay } from '../../domain/format.ts'
import { CATEGORY_LABELS, DC_NOTE, DOCUMENT_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import { failuresOnlyFor, isMissingPhoto, readableMessage, type RuleStep } from '../../domain/serverRules.ts'
import { STEP_TITLES } from './steps.ts'

interface ReviewStepProps {
  application: Application
  details: PicnicDetails
  onEdit: (step: RuleStep) => void
  onBack: () => void
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No')

function certificatesNeeded(vehicle: PicnicVehicle): string {
  const needed = [
    vehicle.fitnessRequired ? 'fitness' : null,
    vehicle.permitRequired ? 'vehicle permit' : null,
    vehicle.speedLimiterRequired ? 'speed limiter' : null,
  ].filter((name) => name !== null)
  return needed.length === 0 ? 'None' : `Yes: ${needed.join(', ')}`
}

export function ReviewStep({ application, details, onEdit, onBack }: ReviewStepProps) {
  const { vehicle, challans, driver } = details
  const problems = application.ruleFailures.filter((failure) => !isMissingPhoto(failure))
  const toUpload = application.requiredDocuments.filter(
    (type) => !application.documents.some((document) => document.documentType === type),
  ).length

  function section(step: RuleStep, children: ReactNode) {
    const title = STEP_TITLES[step]
    return (
      <Card
        title={title}
        action={
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              onEdit(step)
            }}
          >
            Edit<span className="sr-only"> {title}</span>
          </button>
        }
      >
        {failuresOnlyFor(step, problems).map((failure) => (
          <p key={failure.message} className="field-error mb-2">
            {readableMessage(failure)}
          </p>
        ))}
        {children}
      </Card>
    )
  }

  return (
    <>
      <p className="mb-4">
        Draft <strong className="break-all">{application.referenceNo}</strong> is saved. It is{' '}
        <strong>not submitted yet</strong>.
      </p>
      <SavedProblems
        title="Fix these before you submit"
        failures={problems}
        onEdit={onEdit}
      />
      {application.approvalLevel === 'DC' && <p className="alert alert-info">{DC_NOTE}</p>}
      <div className="space-y-4">
        {section(
          'trip',
          <Facts
            items={[
              ['Group leader', details.leaderName],
              ['Travel date', formatDay(details.travelDate)],
              ['Departure and return', `${details.departureTime} to ${details.returnTime} IST`],
              ['Driving time one way', `${String(details.driveMinutes)} minutes`],
              ['Starting point', details.startPoint],
              ['Picnic spot', details.spot],
              ['Destination district', details.destinationDistrict],
              ['Route to the spot', details.routeOut],
              ['Return route', details.routeBack],
            ]}
          />,
        )}
        {section(
          'vehicle',
          <Facts
            items={[
              ['Registration number', vehicle.registrationNo],
              ['Type and use', `${CATEGORY_LABELS[vehicle.category]}, ${USAGE_LABELS[vehicle.usage].toLowerCase()}`],
              ['Seating capacity', vehicle.seatingCapacity],
              ['Owner', `${vehicle.ownerName}, ${vehicle.ownerMobileNumber}`],
              ['Certificates needed', certificatesNeeded(vehicle)],
              [
                'Challans',
                `${String(challans.onRecord)} on record, ${String(challans.unpaid)} unpaid (Rs ${String(challans.unpaidAmount)})`,
              ],
            ]}
          />,
        )}
        {section(
          'driver',
          <Facts
            items={[
              ['Name', driver.name],
              ['Mobile', driver.mobileNumber],
              ['Licence number', driver.licenceNo],
              ['Licence class', driver.licenceClass],
              ['Class covers this vehicle', yesNo(driver.licenceClassCovers)],
              ['Licence suspended', yesNo(driver.suspended)],
              ['Conviction in last three years', yesNo(driver.recentConviction)],
              ['Physically and mentally fit', yesNo(driver.medicallyFit)],
              ['Knows the route', yesNo(driver.knowsRoute)],
            ]}
          />,
        )}
        {section(
          'passengers',
          <>
            <ol className="list-decimal pl-6">
              {details.passengerNames.map((name, index) => (
                // Names can repeat and this list never reorders.
                <li key={index} className="py-0.5 break-words">
                  {name}
                </li>
              ))}
            </ol>
            <p className="mt-2">Handyman: {details.handymanName ?? 'None'}</p>
          </>,
        )}
        {section(
          'photos',
          <>
            {toUpload > 0 && (
              <p className="callout">
                {toUpload} {toUpload === 1 ? 'photo' : 'photos'} still to upload.
              </p>
            )}
            <Facts
              items={application.requiredDocuments.map((type) => {
                const document = application.documents.find((item) => item.documentType === type)
                const validity = document?.lifetime
                  ? ', lifetime'
                  : document?.validUntil
                    ? `, valid until ${formatDay(document.validUntil)}`
                    : ''
                return [
                  DOCUMENT_LABELS[type],
                  document === undefined ? 'Still to upload' : `Uploaded${validity}`,
                ]
              })}
            />
          </>,
        )}
      </div>
      <ActionBar>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          Back
        </button>
        <Link className="btn btn-primary action-main" to={`/applications/${application.applicationId}/submit`}>
          Continue to submit
        </Link>
      </ActionBar>
    </>
  )
}
