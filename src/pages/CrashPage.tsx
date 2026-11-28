import { PageHeading } from '../components/PageHeading.tsx'
import { ServiceMark } from '../components/Layout.tsx'

/** Shown in place of the whole site when a page fails, so its links load the site afresh. */
export function CrashPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center px-4 py-2 sm:py-3">
          <a href="/" className="flex min-w-0 items-center gap-2.5 rounded-lg font-bold text-slate-900 sm:gap-3">
            <ServiceMark />
            Picnic journey permit
          </a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 outline-none sm:py-14">
        <div className="card max-w-3xl">
          <span
            aria-hidden="true"
            className="mb-4 grid size-12 place-items-center rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200"
          >
            <svg viewBox="0 0 20 20" className="size-6" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <PageHeading
            title="Sorry, something went wrong"
            description="This page could not be shown. Anything you had already saved is safe."
          />
          <p>Go back to your applications and try again. If it keeps happening, try again later.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a className="btn btn-primary" href="/">
              Go to my applications
            </a>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                window.location.reload()
              }}
            >
              Reload this page
            </button>
          </div>
        </div>
        <p className="mt-6 text-sm text-slate-600">
          In an emergency, call <a href="tel:112">112</a>, or <a href="tel:108">108</a> for an ambulance.
        </p>
      </main>
    </div>
  )
}
