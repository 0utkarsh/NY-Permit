import { useCallback, useEffect, useState } from 'react'
import { messageOf } from '../api/client.ts'
import type { PicnicLimits } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { isCompleteDay } from '../domain/format.ts'

export interface Limits {
  /** The server's limits, or null if none have been loaded. */
  limits: PicnicLimits | null
  /** True until there is an answer, good or bad, for the chosen travel date. */
  loading: boolean
  /** Why the limits for the chosen travel date could not be loaded. */
  failure: string | null
  retry: () => void
}

interface Loaded {
  latest: { date: string | null; limits: PicnicLimits } | null
  failure: { date: string | null; message: string } | null
}

/**
 * The server's limits for a travel date. Some move with the clock, so they are fetched
 * again whenever `refreshKey` changes, such as on each new step.
 */
export function useLimits(travelDate: string, refreshKey: string): Limits {
  const { api } = useSession()
  const date = isCompleteDay(travelDate) ? travelDate : null
  const [state, setState] = useState<Loaded>({ latest: null, failure: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api.getLimits(date).then(
      (limits) => {
        if (current) setState({ latest: { date, limits }, failure: null })
      },
      (error: unknown) => {
        if (current) {
          setState((previous) => ({ ...previous, failure: { date, message: messageOf(error) } }))
        }
      },
    )
    return () => {
      current = false
    }
  }, [api, date, refreshKey, attempt])

  const retry = useCallback(() => {
    setState((previous) => ({ ...previous, failure: null }))
    setAttempt((count) => count + 1)
  }, [])

  const { latest, failure } = state
  const forThisDate = latest !== null && latest.date === date
  const failed = !forThisDate && failure?.date === date ? failure.message : null

  // A return deadline belongs to one date and must not be applied to another.
  const limits =
    latest === null
      ? null
      : forThisDate
        ? latest.limits
        : { ...latest.limits, latestReturnTime: null }

  return { limits, loading: !forThisDate && failed === null, failure: failed, retry }
}
