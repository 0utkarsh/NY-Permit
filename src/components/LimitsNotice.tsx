interface LimitsNoticeProps {
  failure: string | null
  onRetry: () => void
}

/** Says so when the limits are missing, so that no early warning is silently skipped. */
export function LimitsNotice({ failure, onRetry }: LimitsNoticeProps) {
  if (failure === null) return null
  return (
    <div className="alert alert-info" role="status">
      <p className="font-semibold">Some checks are not available right now</p>
      <p>
        We could not load the current permit rules, so some problems will only show when we check your
        application. You can carry on.
      </p>
      <p className="mt-1 text-sm">({failure})</p>
      <button type="button" className="btn btn-secondary mt-3" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
