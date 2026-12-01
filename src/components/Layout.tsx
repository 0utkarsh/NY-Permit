import { Link, Navigate, Outlet, useMatches } from 'react-router'
import type { PicnicLimits } from '../api/types.ts'
import { useSession } from '../auth/sessionContext.ts'
import { config } from '../config.ts'
import { emergencyContacts, homeByPhrase, telHref } from '../domain/district.ts'
import { HeaderLogo } from './HeaderLogo.tsx'
import { useLimits } from './useLimits.ts'

export function ServiceMark() {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-700 text-white shadow-sm"
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9" strokeLinejoin="round" />
        <path d="M3 16h18v2a1 1 0 0 1-1 1h-1M3 16v2a1 1 0 0 0 1 1h1" strokeLinejoin="round" />
        <path d="M4 11h16M9 5v6M15 5v6" />
        <circle cx="7.5" cy="19" r="1.5" />
        <circle cx="16.5" cy="19" r="1.5" />
      </svg>
    </span>
  )
}

function InfoIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.25v3a.75.75 0 0 0 1.5 0V10a1 1 0 0 0-1-1H9Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

/** The district's rules need a signed-in session, so a signed-out footer keeps to what is true everywhere. */
function Footer({ limits }: { limits: PicnicLimits | null }) {
  return (
    <footer className="border-t border-slate-200 bg-white print:hidden">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 text-sm text-slate-600 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.25fr)_1fr_1fr]">
        <div>
          <p className="mb-2 font-semibold text-slate-900">In an emergency</p>
          <ul className="flex flex-wrap gap-2">
            {emergencyContacts(limits).map((contact, index) => (
              <li key={`${String(index)}-${contact.number}`}>
                <a href={telHref(contact.number)} className="btn btn-small btn-secondary min-h-11">
                  Call {contact.number} <span className="font-normal text-slate-600">{contact.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 font-semibold text-slate-900">Before you travel</p>
          <p>
            {limits === null
              ? 'Keep to the times printed on your pass, and carry it inside the windscreen.'
              : `Leave at ${limits.earliestDepartureTime} or later. Be home ${homeByPhrase(limits)}. Carry the printed pass inside the windscreen.`}
          </p>
        </div>
        <div>
          <p className="mb-2 font-semibold text-slate-900">About this service</p>
          <p>A pilot for one district. Your details are used only to process your permit.</p>
        </div>
      </div>
    </footer>
  )
}

function DistrictFooter() {
  return <Footer limits={useLimits('', 'footer').limits} />
}

export function Layout() {
  const { signedIn, signOut } = useSession()
  const wide = useMatches().some((match) => Reflect.get(Object(match.handle), 'wide') === true)
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="z-20 border-b sm:sticky sm:top-0 border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:gap-4 sm:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-lg sm:gap-3">
            <HeaderLogo logo="assam-government" fallback={<ServiceMark />} />
            <span className="min-w-0 leading-tight">
              <span className="block font-bold text-slate-900">
                Picnic journey permit <span className="pilot-tag hidden sm:inline">Pilot</span>
              </span>
              <span className="block text-sm text-slate-500">Road safety pilot · {config.city}</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {signedIn && (
              <nav aria-label="Account" className="flex shrink-0 items-center gap-2">
                <Link
                  to="/"
                  className="btn btn-small hidden border-transparent text-slate-700 hover:bg-slate-100 sm:inline-flex"
                >
                  My applications
                </Link>
                <button
                  type="button"
                  className="btn btn-small btn-secondary min-h-11 px-3 sm:min-h-10 sm:px-3.5"
                  onClick={() => void signOut()}
                >
                  Sign out
                </button>
              </nav>
            )}
            <HeaderLogo logo="transport" />
          </div>
        </div>
        <p className="flex items-center justify-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-sm text-amber-900 sm:py-2">
          <InfoIcon />
          <span>
            <span className="hidden sm:inline">Pilot service for one district. </span>This is not an official
            government website.
          </span>
        </p>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 outline-none sm:py-10 print:m-0 print:max-w-none print:p-0"
      >
        <div className={wide ? undefined : 'page'}>
          <Outlet />
        </div>
      </main>
      {signedIn ? <DistrictFooter /> : <Footer limits={null} />}
    </div>
  )
}

export function RequireSession() {
  return useSession().signedIn ? <Outlet /> : <Navigate to="/sign-in" replace />
}
