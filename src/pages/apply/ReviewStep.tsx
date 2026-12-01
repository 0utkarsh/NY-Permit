import { Link } from 'react-router'
import { useId, type ReactNode } from 'react'
import type { Application, PicnicDetails, PicnicLimits, PicnicPerson, PicnicPlace, PicnicVehicle } from '../../api/types.ts'
import { ActionBar } from '../../components/ActionBar.tsx'
import { Facts } from '../../components/Facts.tsx'
import { NumberedSteps } from '../../components/NumberedSteps.tsx'
import { SavedProblems } from '../../components/SavedProblems.tsx'
import { DEFAULT_DRIVE_BOUNDARIES, driveTierLabel, driveTierOf, longDriveWarning } from '../../domain/driveTime.ts'
import { formatDay } from '../../domain/format.ts'
import { validPlace } from '../../domain/places.ts'
import { CATEGORY_LABELS, DC_NOTE, DOCUMENT_LABELS, GENDER_LABELS, REVIEWING_OFFICER, USAGE_LABELS } from '../../domain/labels.ts'
import { licenceRules, mappedCover } from '../../domain/licence.ts'
import { displayName } from '../../domain/names.ts'
import { failureKey, failuresOnlyFor, isMissingPhoto, readableMessage, type RuleStep } from '../../domain/serverRules.ts'
import { Icon, type IconName } from './Icon.tsx'
import { PinnedNote } from './PinnedNote.tsx'
import { RuleNote } from './RuleNote.tsx'
import { SummaryCard } from './SummaryCard.tsx'

interface ReviewStepProps {
  application: Application
  details: PicnicDetails
  limits: PicnicLimits | null
  onEdit: (step: RuleStep) => void
  onBack: () => void
}

const SECTIONS: Record<RuleStep, { title: string; icon: IconName }> = {
  trip: { title: 'Trip details', icon: 'calendar' },
  vehicle: { title: 'Vehicle and challans', icon: 'bus' },
  driver: { title: 'Driver', icon: 'wheel' },
  passengers: { title: 'Passengers', icon: 'users' },
  photos: { title: 'Document photos', icon: 'camera' },
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No')

function PlaceValue({ name, what, pin }: { name: string; what: string; pin: PicnicPlace | null | undefined }) {
  const place = validPlace(pin)
  return place === null ? (
    name
  ) : (
    <>
      <span className="block">{name}</span>
      <PinnedNote place={place} what={what} className="mt-1" />
    </>
  )
}

function certificatesNeeded(vehicle: PicnicVehicle): string {
  const needed = [
    vehicle.fitnessRequired ? 'fitness' : null,
    vehicle.permitRequired ? 'vehicle permit' : null,
    vehicle.speedLimiterRequired ? 'speed limiter' : null,
  ].filter((name) => name !== null)
  return needed.length === 0 ? 'None' : `Yes: ${needed.join(', ')}`
}

function Ready({ icon, tone, children }: { icon: IconName; tone: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name={icon} className={`mt-0.5 ${tone}`} />
      <div className="min-w-0">{children}</div>
    </li>
  )
}

function Person({ person }: { person: PicnicPerson }) {
  const { firstName, lastName, age, gender } = person
  const about = [age, gender === null ? null : GENDER_LABELS[gender].toLowerCase()].filter((part) => part !== null)
  return (
    <>
      {displayName(firstName, lastName)}
      {about.length > 0 && <span className="text-slate-600">{`, ${about.join(', ')}`}</span>}
    </>
  )
}

export function ReviewStep({ application, details, limits, onEdit, onBack }: ReviewStepProps) {
  const { vehicle, challans, driver } = details
  const boundaries = limits ?? DEFAULT_DRIVE_BOUNDARIES
  const classCovers = mappedCover(licenceRules(limits), vehicle.category, driver.licenceClass) ?? driver.licenceClassCovers
  const dc = application.approvalLevel === 'DC'
  const nextId = useId()
  const problems = application.ruleFailures.filter((failure) => !isMissingPhoto(failure))
  const required = application.requiredDocuments.length
  const toUpload = application.requiredDocuments.filter(
    (type) => !application.documents.some((document) => document.documentType === type),
  ).length
  const passengers = details.passengers.length

  function section(step: RuleStep, children: ReactNode) {
    const { title, icon } = SECTIONS[step]
    const failures = failuresOnlyFor(step, problems)
    return (
      <SummaryCard
        title={title}
        icon={icon}
        bad={failures.length > 0}
        onEdit={() => {
          onEdit(step)
        }}
      >
        {failures.map((failure) => (
          <p key={failureKey(failure)} className="field-error mb-2">
            {readableMessage(failure)}
          </p>
        ))}
        {children}
      </SummaryCard>
    )
  }

  const next = [
    {
      title: 'Submit',
      body: `We check your application again. Then one OTP goes to your mobile and one to the vehicle owner (mobile ending ${vehicle.ownerMobileNumber.slice(-4)}). Have the owner with you: the codes expire after 5 minutes.`,
    },
    {
      title: 'Decision',
      body: dc
        ? 'Because of the driving time, the District Commissioner decides your application.'
        : `The ${REVIEWING_OFFICER} checks your details and documents, then approves or tells you what to fix.`,
    },
    {
      title: 'Print the pass',
      body: 'Once it is approved, print the pass from My applications and carry it inside the windscreen.',
    },
  ]

  return (
    <>
      <div className="card mb-6">
        <p className="font-semibold text-slate-900">
          {application.status === 'REJECTED' ? 'Application' : 'Draft'}{' '}
          <span className="inline-block">{application.referenceNo}</span>{' '}
          {application.status === 'REJECTED'
            ? 'is saved but not submitted again yet.'
            : 'is saved but not submitted yet.'}
        </p>
        <ul className="mt-3 space-y-2">
          <Ready icon="check" tone="text-green-700">
            Trip, vehicle, driver and passengers are filled in.
          </Ready>
          {toUpload === 0 ? (
            <Ready icon="check" tone="text-green-700">{`All ${String(required)} photos are uploaded.`}</Ready>
          ) : (
            <Ready icon="alert" tone="text-amber-700">
              <p>
                {`${String(toUpload)} ${toUpload === 1 ? 'photo is' : 'photos are'} still to upload. You cannot submit until every photo is uploaded.`}
              </p>
              <button
                type="button"
                className="link"
                onClick={() => {
                  onEdit('photos')
                }}
              >
                Upload photos
              </button>
            </Ready>
          )}
          {problems.length === 0 ? (
            <Ready icon="check" tone="text-green-700">
              No problems found so far. Everything is checked again when you submit.
            </Ready>
          ) : (
            <Ready icon="cross" tone="text-red-700">
              {`${String(problems.length)} ${problems.length === 1 ? 'problem' : 'problems'} to fix. They are listed below.`}
            </Ready>
          )}
        </ul>
      </div>
      <SavedProblems title="Fix these before you submit" failures={problems} onEdit={onEdit} />
      {driveTierOf(String(details.driveMinutes), boundaries) === 'over' ? (
        <RuleNote tone="warn">{longDriveWarning(boundaries.maxDriveMinutes, dc)}</RuleNote>
      ) : (
        dc && <RuleNote tone="warn">{DC_NOTE}</RuleNote>
      )}
      <div className="space-y-4">
        {section(
          'trip',
          <Facts
            items={[
              ['Group leader', displayName(details.leaderFirstName, details.leaderLastName)],
              ['Travel date', formatDay(details.travelDate)],
              ['Departure and return', `${details.departureTime} to ${details.returnTime} IST`],
              ['Driving time one way', driveTierLabel(String(details.driveMinutes), boundaries) ?? ''],
              ['Starting point', <PlaceValue what="starting point" name={details.startPoint} pin={details.startLocation} />],
              ['Destination district', details.destinationDistrict],
              ['Picnic spot', <PlaceValue what="picnic spot" name={details.spot} pin={details.spotLocation} />],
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
              ['Owner', `${displayName(vehicle.ownerFirstName, vehicle.ownerLastName)}, ${vehicle.ownerMobileNumber}`],
              ['Certificates needed', certificatesNeeded(vehicle)],
              [
                'Challans',
                `${String(challans.onRecord)} on record, ${String(challans.unpaid)} unpaid (₹${String(challans.unpaidAmount)})`,
              ],
            ]}
          />,
        )}
        {section(
          'driver',
          <Facts
            items={[
              ['Name', displayName(driver.firstName, driver.lastName)],
              ['Mobile', driver.mobileNumber],
              ['Licence number', driver.licenceNo],
              ['Licence class', driver.licenceClass],
              ['Class covers this vehicle', yesNo(classCovers)],
              ['Licence suspended', yesNo(driver.suspended)],
              ['Drink or dangerous driving conviction in the last 3 years', yesNo(driver.recentConviction)],
              ['Physically and mentally fit', yesNo(driver.medicallyFit)],
              ['Knows the route', yesNo(driver.knowsRoute)],
            ]}
          />,
        )}
        {section(
          'passengers',
          <>
            <p className="mb-2 text-sm text-slate-600">
              {passengers} {passengers === 1 ? 'passenger' : 'passengers'}
            </p>
            <ol className="list-decimal pl-6 marker:text-slate-500 sm:columns-2 sm:gap-8">
              {details.passengers.map((person, index) => (
                // Names can repeat and this list never reorders.
                <li key={index} className="break-inside-avoid py-0.5 break-words">
                  <Person person={person} />
                </li>
              ))}
            </ol>
            <p className="mt-3 border-t border-slate-100 pt-3">
              Handyman: {details.handyman === null ? 'None' : <Person person={details.handyman} />}
            </p>
          </>,
        )}
        {section(
          'photos',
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
                document === undefined ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-900">
                    <Icon name="clock" size="size-4" />
                    Still to upload
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="check" size="size-4" className="text-green-700" />
                    Uploaded{validity}
                  </span>
                ),
              ]
            })}
          />,
        )}
      </div>
      <section aria-labelledby={nextId} className="card mt-6">
        <h2 id={nextId} className="card-title mb-4">
          What happens next
        </h2>
        <NumberedSteps steps={next} />
      </section>
      <ActionBar>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <Icon name="chevronLeft" />
          Back
        </button>
        {toUpload === 0 ? (
          <Link className="btn btn-primary action-main" to={`/applications/${application.applicationId}/submit`}>
            Continue to submit
            <Icon name="chevronRight" />
          </Link>
        ) : (
          <button
            type="button"
            className="btn btn-primary action-main"
            onClick={() => {
              onEdit('photos')
            }}
          >
            <Icon name="upload" />
            Upload photos
          </button>
        )}
      </ActionBar>
    </>
  )
}
