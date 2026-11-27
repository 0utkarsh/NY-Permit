// The session token is the only thing this app keeps in browser storage, and only
// for the life of the tab. Storage can be blocked; the token then stays in memory.
const KEY = 'picnic-permit.token'

export function readToken(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function writeToken(token: string | null): void {
  try {
    if (token === null) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, token)
  } catch {
    // Blocked storage: signing in still works until the page is reloaded.
  }
}
