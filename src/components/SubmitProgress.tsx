const STAGES = ['Check and send OTPs', 'Declare and submit'] as const

function Tick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0">
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  )
}

/** The two parts of submitting: the server's checks, then the declarations and OTPs. */
export function SubmitProgress({ stage }: { stage: 1 | 2 }) {
  return (
    <ol aria-label="Submitting" className="mb-6 grid grid-cols-2 gap-3">
      {STAGES.map((name, index) => {
        const number = index + 1
        const state = number < stage ? 'done' : number === stage ? 'current' : 'remaining'
        return (
          <li key={name} aria-current={state === 'current' ? 'step' : undefined}>
            <span
              aria-hidden="true"
              className={`block h-1.5 rounded-full ${state === 'remaining' ? 'bg-slate-200' : 'bg-brand-600'}`}
            />
            <span
              className={`mt-2 flex items-start gap-1.5 text-sm ${
                state === 'current' ? 'font-semibold text-brand-800' : 'text-slate-600'
              }`}
            >
              {state === 'done' && <Tick />}
              {`${String(number)}. ${name}`}
              <span className="sr-only">
                {state === 'done' ? ', done' : state === 'current' ? ', current step' : ', not reached yet'}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
