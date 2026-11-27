export function CrashPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <div className="alert alert-error" role="alert">
        <p>Something went wrong on this page.</p>
      </div>
      <p className="mt-4">
        <a className="btn btn-primary" href="/">
          Reload
        </a>
      </p>
    </main>
  )
}
