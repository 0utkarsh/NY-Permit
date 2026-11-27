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

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${String(Math.max(1, Math.round(bytes / 1024)))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
