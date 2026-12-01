// What a submitted application is told about when to expect a decision. The time is a service
// target, not a rule the server applies.
export const REVIEW_HOURS = 48

/** `submittedAt` is missing where the server does not send it. */
export function reviewMessage(submittedAt: string | null | undefined, now: number = Date.now()): string {
  const target = `Update expected within ${String(REVIEW_HOURS)} hours`
  const submitted = Date.parse(submittedAt ?? '')
  if (Number.isNaN(submitted)) return `${target} of submission`
  const due = submitted + REVIEW_HOURS * 3_600_000
  return now <= due
    ? target
    : `Taking longer than the usual ${String(REVIEW_HOURS)} hours, still under review`
}
