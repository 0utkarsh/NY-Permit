import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ApiError, send } from '../api/client.ts'
import { createPermitApi } from '../api/permit.ts'
import { SessionContext, type Session } from './sessionContext.ts'
import { readToken, writeToken } from './tokenStore.ts'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(readToken)
  const [notice, setNotice] = useState<string | null>(null)

  const api = useMemo(
    () =>
      createPermitApi(async (request) => {
        try {
          return await send(token === null ? request : { ...request, token })
        } catch (error) {
          if (token !== null && error instanceof ApiError && error.status === 401) {
            writeToken(null)
            setNotice(error.message)
            setToken(null)
          }
          throw error
        }
      }),
    [token],
  )

  const signIn = useCallback((next: string) => {
    writeToken(next)
    setNotice(null)
    setToken(next)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // The token is dropped from this browser even if the server cannot be told.
    }
    writeToken(null)
    setNotice(null)
    setToken(null)
  }, [api])

  const session = useMemo<Session>(
    () => ({ api, signedIn: token !== null, notice, signIn, signOut }),
    [api, token, notice, signIn, signOut],
  )

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}
