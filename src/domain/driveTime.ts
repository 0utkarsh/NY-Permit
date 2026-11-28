// The three bands of one-way driving time. The boundaries, and who decides, come from the server's limits.
import type { PicnicLimits } from '../api/types.ts'
import { dcDecides } from './district.ts'
import { REVIEWING_OFFICER } from './labels.ts'

type Boundaries = Pick<PicnicLimits, 'standardDriveMinutes' | 'maxDriveMinutes' | 'dcApprovalRequired'>

/** Used until the server's limits arrive. */
export const DEFAULT_DRIVE_BOUNDARIES: Boundaries = {
  standardDriveMinutes: 90,
  maxDriveMinutes: 90,
  dcApprovalRequired: false,
}

export type DriveTier = 'standard' | 'dc' | 'over'

export interface DriveTierChoice {
  tier: DriveTier
  /** What is stored and sent: the top of the band, or the first minute past the maximum for the open band. */
  value: string
  title: string
  description: string
}

const whoDecides = (dc: boolean) => (dc ? 'the District Commissioner decides' : `the ${REVIEWING_OFFICER} decides`)

/** Three bands where the district sends longer drives to the DC, two where one officer decides every trip. */
export function driveTierChoices(limits: Boundaries): DriveTierChoice[] {
  const { standardDriveMinutes: standard, maxDriveMinutes: maximum } = limits
  const dc = dcDecides(limits)
  const choices: DriveTierChoice[] = [
    {
      tier: 'standard',
      value: String(standard),
      title: `Up to ${String(standard)} minutes`,
      description: `The ${REVIEWING_OFFICER} decides.`,
    },
    {
      tier: 'dc',
      value: String(maximum),
      title: `${String(standard + 1)} to ${String(maximum)} minutes`,
      description: dc ? "Needs the District Commissioner's approval, so it can take longer." : `The ${REVIEWING_OFFICER} decides.`,
    },
    {
      tier: 'over',
      value: String(maximum + 1),
      title: `More than ${String(maximum)} minutes`,
      description: `Longer than the picnic rules allow. You can still apply, and ${whoDecides(dc)}.`,
    },
  ]
  return standard < maximum ? choices : choices.filter((choice) => choice.tier !== 'dc')
}

/** The band a stored value falls in, including a saved draft's exact minutes such as 42. */
export function driveTierOf(value: string, limits: Boundaries): DriveTier | null {
  const typed = value.trim()
  if (!/^\d{1,3}$/.test(typed)) return null
  const minutes = Number(typed)
  if (minutes <= limits.standardDriveMinutes) return 'standard'
  return minutes <= limits.maxDriveMinutes ? 'dc' : 'over'
}

export function driveTierLabel(value: string, limits: Boundaries): string | null {
  const tier = driveTierOf(value, limits)
  return tier === null ? null : (driveTierChoices(limits).find((choice) => choice.tier === tier)?.title ?? null)
}

/** `dc` is true when the District Commissioner decides this trip, false when the District Transport Officer does. */
export function longDriveWarning(maximum: number, dc: boolean): string {
  return `This is longer than the ${String(maximum)} minutes of driving each way that the picnic rules allow. You can still apply, and ${whoDecides(dc)}.`
}

/** How much driving a stored value stands for, in words: "up to 60 minutes" or "more than 90 minutes". */
export function driveAllowance(value: string, limits: Boundaries): string | null {
  const tier = driveTierOf(value, limits)
  if (tier === null) return null
  return tier === 'over' ? `more than ${String(limits.maxDriveMinutes)} minutes` : `up to ${value.trim()} minutes`
}
