const DAY = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const INSTANT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
})

/** A calendar day ("YYYY-MM-DD") shown as written, whatever the device time zone. */
export function formatDay(day: string): string {
  const instant = new Date(`${day}T00:00:00Z`)
  return Number.isNaN(instant.getTime()) ? day : DAY.format(instant)
}

/** A server timestamp shown in Indian Standard Time. */
export function formatInstant(timestamp: string): string {
  const instant = new Date(timestamp)
  return Number.isNaN(instant.getTime()) ? timestamp : `${INSTANT.format(instant)} IST`
}

const IST_OFFSET_MS = 330 * 60_000

/** The Indian date and time of an instant, rounded up to the next whole minute. */
export function istDayAndTime(timestamp: string): { day: string; time: string } | null {
  const instant = Date.parse(timestamp)
  if (Number.isNaN(instant)) return null
  const shifted = new Date(Math.ceil(instant / 60_000) * 60_000 + IST_OFFSET_MS).toISOString()
  return { day: shifted.slice(0, 10), time: shifted.slice(11, 16) }
}

/** The instant of an Indian date and "HH:MM" time, in milliseconds. */
export function istInstant(day: string, time: string): number {
  return Date.parse(`${day}T${time}:00+05:30`)
}

/** True once a date input holds a whole date: typing a year passes through "0002". */
export function isCompleteDay(day: string): boolean {
  return /^[1-9]\d{3}-\d{2}-\d{2}$/.test(day)
}

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${String(Math.max(1, Math.round(bytes / 1024)))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
