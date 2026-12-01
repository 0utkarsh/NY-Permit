import type { PicnicLimits } from '../../api/types.ts'
import { unusableNoticeTime } from '../../domain/checks.ts'
import { driveTierOf, type DriveTier } from '../../domain/driveTime.ts'
import type { FormState } from '../../domain/form.ts'
import { istDayAndTime } from '../../domain/format.ts'
import { fullName } from '../../domain/names.ts'

/** After a rejection (`resubmitting`) the notice period no longer applies. */
export function departureHint(
  travelDate: string,
  limits: PicnicLimits | null,
  resubmitting: boolean,
): string | undefined {
  if (limits === null) return undefined
  const floor = `${limits.earliestDepartureTime} or later.`
  const notice = istDayAndTime(limits.earliestDepartureAt)
  const noticeApplies =
    !resubmitting &&
    notice !== null &&
    notice.day === travelDate &&
    notice.time > limits.earliestDepartureTime &&
    unusableNoticeTime(travelDate, limits) === null
  return noticeApplies ? `On this date, ${notice.time} or later, to give enough notice.` : floor
}

/** The band a trip's driving falls in, which can decide who approves it. Over the maximum also warns. */
export type DriveBand = DriveTier

export function driveBand(
  driveMinutes: string,
  limits: Pick<PicnicLimits, 'standardDriveMinutes' | 'maxDriveMinutes'> | null,
): DriveBand | null {
  return limits === null ? null : driveTierOf(driveMinutes, limits)
}

/** True while nothing that describes the trip has been filled in. */
export function isBlank(form: FormState): boolean {
  return [
    form.travelDate,
    form.departureTime,
    form.returnTime,
    form.startPoint,
    form.spot,
    form.destinationDistrict,
    form.vehicle.registrationNo,
    form.vehicle.seatingCapacity,
    fullName(form.driver.name),
  ].every((value) => value.trim() === '')
}
