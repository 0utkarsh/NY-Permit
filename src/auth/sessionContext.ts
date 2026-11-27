import { createContext, useContext } from 'react'
import type { PermitApi } from '../api/permit.ts'

export interface Session {
  api: PermitApi
  signedIn: boolean
  /** Why the last session ended, shown on the sign-in screen. */
  notice: string | null
  signIn: (token: string) => void
  signOut: () => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (session === null) throw new Error('SessionProvider is missing.')
  return session
}
