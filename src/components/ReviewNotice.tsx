import { reviewMessage } from '../domain/review.ts'
import { Icon } from '../pages/apply/Icon.tsx'

/** A small note for an application that is submitted and not decided yet. */
export function ReviewNotice({ submittedAt, className = '' }: { submittedAt?: string | null | undefined; className?: string }) {
  return (
    <p
      className={`flex w-fit max-w-full items-start gap-1.5 rounded-lg border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs text-brand-900 ${className}`}
    >
      <Icon name="clock" size="size-4" className="text-brand-700" />
      {reviewMessage(submittedAt)}
    </p>
  )
}
