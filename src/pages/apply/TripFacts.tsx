import type { ReactNode } from 'react'
import type { PicnicLimits } from '../../api/types.ts'
import { describeSeats, seatCount } from '../../domain/checks.ts'
import { DEFAULT_DRIVE_BOUNDARIES, driveTierLabel } from '../../domain/driveTime.ts'
import type { FormState } from '../../domain/form.ts'
import { formatDay, isCompleteDay } from '../../domain/format.ts'
import { CATEGORY_LABELS, USAGE_LABELS } from '../../domain/labels.ts'
import { fullName } from '../../domain/names.ts'
import { Icon } from './Icon.tsx'
import { WIZARD_STEPS, type WizardStep } from './steps.ts'

export interface PhotoProgress {
  uploaded: number
  required: number
}

interface TripFactsProps {
  form: FormState
  limits: PicnicLimits | null
  step: WizardStep
  photos: PhotoProgress | null
}

function Main({ children }: { children: ReactNode }) {
  return <span className="block font-semibold text-slate-900">{children}</span>
}

function More({ children }: { children: ReactNode }) {
  return <span className="block text-slate-600">{children}</span>
}

function NotAdded() {
  return <span className="block text-slate-500">Not added yet</span>
}

function Line({ text }: { text: string | null }) {
  return text === null || text === '' ? null : <More>{text}</More>
}

function timesOf(departure: string, back: string): string | null {
  if (departure !== '' && back !== '') return `${departure} to ${back} IST`
  if (departure !== '') return `Leaving ${departure} IST`
  return back === '' ? null : `Back by ${back} IST`
}

function driveOf(driveMinutes: string, limits: PicnicLimits | null): string | null {
  const band = driveTierLabel(driveMinutes, limits ?? DEFAULT_DRIVE_BOUNDARIES)
  return band === null ? null : `${band} driving each way`
}

function Seats({ form, limits, step }: Omit<TripFactsProps, 'photos'>) {
  const showPeople = WIZARD_STEPS.indexOf(step) >= WIZARD_STEPS.indexOf('passengers')
  const seats = seatCount(form, limits?.crewTakesSeats ?? false)
  const { total, capacity } = seats
  if (showPeople && limits !== null && capacity !== null) {
    return (
      <>
        <Main>{`${String(total)} of ${String(capacity)} seats`}</Main>
        <More>{describeSeats(seats)}</More>
        <progress aria-hidden="true" className="meter mt-1.5" max={capacity} value={Math.min(total, capacity)} />
        {total > capacity && (
          <span className="badge badge-bad mt-1.5">
            <Icon name="alert" size="size-4" />
            Too many people
          </span>
        )}
      </>
    )
  }
  if (showPeople && limits === null) {
    return <Main>{`${String(form.passengers.length)} passengers listed`}</Main>
  }
  if (!showPeople && capacity !== null) return <Main>{`${String(capacity)} seats registered`}</Main>
  return <NotAdded />
}

/** What has been entered so far, in a few short lines. */
export function TripFacts({ form, limits, step, photos }: TripFactsProps) {
  const { vehicle, driver } = form
  const spot = form.spot.trim()
  const district = form.destinationDistrict.trim()
  const start = form.startPoint.trim()
  const registration = vehicle.registrationNo.trim()
  const driverName = fullName(driver.name)
  const kind = [
    vehicle.category === '' ? null : CATEGORY_LABELS[vehicle.category],
    vehicle.usage === '' ? null : USAGE_LABELS[vehicle.usage].toLowerCase(),
  ]
    .filter((part) => part !== null)
    .join(', ')

  return (
    <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-3 text-sm">
      <dt className="text-slate-500">When</dt>
      <dd>
        {isCompleteDay(form.travelDate) ? <Main>{formatDay(form.travelDate)}</Main> : <NotAdded />}
        <Line text={timesOf(form.departureTime, form.returnTime)} />
        <Line text={driveOf(form.driveMinutes, limits)} />
      </dd>

      <dt className="text-slate-500">Where</dt>
      <dd>
        {spot === '' ? <NotAdded /> : <Main>{spot}</Main>}
        <Line text={district} />
        <Line text={start === '' ? null : `From ${start}`} />
      </dd>

      <dt className="text-slate-500">Vehicle</dt>
      <dd>
        {registration === '' ? <NotAdded /> : <Main>{registration}</Main>}
        <Line text={kind} />
      </dd>

      <dt className="text-slate-500">Driver</dt>
      <dd>{driverName === '' ? <NotAdded /> : <Main>{driverName}</Main>}</dd>

      <dt className="text-slate-500">Seats</dt>
      <dd>
        <Seats form={form} limits={limits} step={step} />
      </dd>

      {photos !== null && (
        <>
          <dt className="text-slate-500">Photos</dt>
          <dd>
            <Main>{`${String(photos.uploaded)} of ${String(photos.required)} uploaded`}</Main>
            <progress aria-hidden="true" className="meter mt-1.5" max={photos.required} value={photos.uploaded} />
          </dd>
        </>
      )}
    </dl>
  )
}
