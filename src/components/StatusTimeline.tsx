import { formatInstant } from '../domain/format.ts'

export interface TimelineStep {
  title: string
  state: 'done' | 'current' | 'upcoming'
  /** Colours a step that ended the application, beside its title. */
  tone?: 'good' | 'bad' | 'warn'
  detail?: string
  /** A server timestamp. */
  at?: string | null
}

const STATE_TEXT: Record<TimelineStep['state'], string> = {
  done: 'Completed',
  current: 'In progress',
  upcoming: 'Not reached yet',
}

const DONE_TONES: Record<NonNullable<TimelineStep['tone']> | 'plain', string> = {
  plain: 'border-brand-600 bg-brand-600',
  good: 'border-green-700 bg-green-700',
  bad: 'border-red-700 bg-red-700',
  warn: 'border-amber-700 bg-amber-700',
}

const MARK_PATHS: Record<NonNullable<TimelineStep['tone']> | 'plain', string> = {
  plain: 'M3 8.5l3.2 3.2L13 5',
  good: 'M3 8.5l3.2 3.2L13 5',
  bad: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  warn: 'M4 8h8',
}

function Marker({ step }: { step: TimelineStep }) {
  if (step.state === 'current') {
    return (
      <span className="grid size-8 place-items-center rounded-full border-2 border-brand-600 bg-white ring-4 ring-brand-100">
        <span className="size-2.5 rounded-full bg-brand-600" />
      </span>
    )
  }
  if (step.state === 'upcoming') {
    return <span className="block size-8 rounded-full border-2 border-slate-300 bg-white" />
  }
  const tone = step.tone ?? 'plain'
  return (
    <span className={`grid size-8 place-items-center rounded-full border-2 text-white ${DONE_TONES[tone]}`}>
      <svg viewBox="0 0 16 16" className="size-4">
        <path d={MARK_PATHS[tone]} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}

/** Where the application has got to, oldest step first, with the times the server gives. */
export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol>
      {steps.map((step, index) => {
        const next = steps[index + 1]
        return (
          <li
            // A rejected application can be submitted and rejected more than once.
            key={`${String(index)} ${step.title}`}
            className="relative flex gap-4 pb-6 last:pb-0"
            aria-current={step.state === 'current' ? 'step' : undefined}
          >
            {next !== undefined && (
              <span
                aria-hidden="true"
                className={`absolute top-9 bottom-1 left-[15px] w-0.5 rounded-full ${
                  next.state === 'upcoming' ? 'bg-slate-200' : 'bg-brand-600'
                }`}
              />
            )}
            <span aria-hidden="true" className="shrink-0">
              <Marker step={step} />
            </span>
            <div className="min-w-0 pt-1">
              <p className={step.state === 'upcoming' ? 'font-medium text-slate-600' : 'font-semibold text-slate-900'}>
                <span className="sr-only">{STATE_TEXT[step.state]}: </span>
                {step.title}
              </p>
              {step.detail !== undefined && <p className="text-sm text-slate-600">{step.detail}</p>}
              {step.at !== undefined && step.at !== null && (
                <p className="text-sm text-slate-600">
                  <time dateTime={step.at}>{formatInstant(step.at)}</time>
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
