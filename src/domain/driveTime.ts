// The choices for one-way driving time. The boundaries come from the server's limits.
import type { PicnicLimits } from '../api/types.ts'

/** The "longer than allowed" choice. It is never sent to the server. */
export const OVER_MAXIMUM = 'over'

const STEP_MINUTES = 5

export interface ChoiceGroup {
  label: string
  options: { value: string; label: string }[]
}

type Boundaries = Pick<PicnicLimits, 'standardDriveMinutes' | 'maxDriveMinutes'>

const minutesOption = (minutes: number, note = '') => ({
  value: String(minutes),
  label: `${String(minutes)} minutes${note}`,
})

/**
 * Five-minute steps in two groups that do not overlap, then "more than the maximum".
 * `keep` lists values already in use, such as a saved draft's 42, so they stay selectable.
 */
export function driveTimeGroups(limits: Boundaries, keep: string[]): ChoiceGroup[] {
  const { standardDriveMinutes: standard, maxDriveMinutes: maximum } = limits
  const steps = Array.from(
    { length: Math.floor(maximum / STEP_MINUTES) },
    (_, index) => (index + 1) * STEP_MINUTES,
  )
  const kept = keep.filter((value) => /^\d+$/.test(value)).map(Number)
  const all = [...new Set([...steps, ...kept])].sort((a, b) => a - b)

  return [
    {
      label: `Up to ${String(standard)} minutes`,
      options: all.filter((m) => m <= standard).map((m) => minutesOption(m)),
    },
    {
      label: `${String(standard + 1)} to ${String(maximum)} minutes - needs District Commissioner approval`,
      options: all.filter((m) => m > standard && m <= maximum).map((m) => minutesOption(m)),
    },
    {
      label: 'Too long',
      options: [
        ...all.filter((m) => m > maximum).map((m) => minutesOption(m, ' - not permitted')),
        { value: OVER_MAXIMUM, label: `More than ${String(maximum)} minutes - not permitted` },
      ],
    },
  ].filter((group) => group.options.length > 0)
}
