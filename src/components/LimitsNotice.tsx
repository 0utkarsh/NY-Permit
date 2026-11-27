interface LimitsNoticeProps {
  failure: string | null
  onRetry: () => void
}

/** Says so when the limits are missing, so that no early warning is silently skipped. */
export function LimitsNotice({ failure, onRetry }: LimitsNoticeProps) {
  if (failure === null) return null
  return (
    <div className="alert alert-info" role="status">
      <p>
        The current permit limits could not be loaded, so some problems will only show when the
        server checks your application. You can carry on. ({failure})
      </p>
      <button type="button" className="link" onClick={onRetry}>
        Load the limits again
      </button>
    </div>
  )
}
