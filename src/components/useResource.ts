import { useCallback, useEffect, useState } from 'react'
import { messageOf } from '../api/client.ts'

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T }

/** Loads data when `load` changes or `reload` is called. `load` must be memoised. */
export function useResource<T>(load: () => Promise<T>) {
  const [resource, setResource] = useState<Resource<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    load().then(
      (data) => {
        if (current) setResource({ status: 'ready', data })
      },
      (error: unknown) => {
        if (current) setResource({ status: 'error', message: messageOf(error) })
      },
    )
    return () => {
      current = false
    }
  }, [load, attempt])

  const reload = useCallback(() => {
    setResource({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  return { resource, reload }
}
