import { Link, Navigate, Outlet } from 'react-router'
import { useSession } from '../auth/sessionContext.ts'

export function Layout() {
  const { signedIn, signOut } = useSession()
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="border-b border-slate-300 bg-white print:hidden">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-4 px-4 py-2">
          <p className="py-1 text-lg font-bold">
            Picnic journey permit <span className="pilot-tag">Pilot</span>
          </p>
          {signedIn && (
            <nav aria-label="Account" className="flex items-center gap-4">
              <Link to="/" className="link">
                My applications
              </Link>
              <button type="button" className="link" onClick={() => void signOut()}>
                Sign out
              </button>
            </nav>
          )}
        </div>
        <p className="border-t border-amber-300 bg-amber-50 px-4 py-1.5 text-center text-sm text-amber-950">
          This is a pilot service for one district. It is not an official government website.
        </p>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-5 print:m-0 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </>
  )
}

export function RequireSession() {
  return useSession().signedIn ? <Outlet /> : <Navigate to="/sign-in" replace />
}
