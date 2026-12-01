import { Icon } from './Icon.tsx'
import { STEP_TITLES, WIZARD_STEPS, type WizardStep } from './steps.ts'
import type { PhotoProgress } from './TripFacts.tsx'

interface StepperProps {
  current: WizardStep
  disabled: boolean
  onJump: (step: WizardStep) => void
  /** Photos uploaded so far, once there is a saved draft. */
  photos: PhotoProgress | null
}

/** A step passed with something still to do, such as photos left to upload, is 'unfinished'. */
type StepState = 'done' | 'unfinished' | 'current' | 'remaining'

const STATE_WORDS: Record<Exclude<StepState, 'unfinished'>, string> = {
  done: 'Done',
  current: 'You are here',
  remaining: 'Not started',
}

function stateOf(step: WizardStep, index: number, position: number, photos: PhotoProgress | null): StepState {
  if (index === position) return 'current'
  if (index > position) return 'remaining'
  return step === 'photos' && photos !== null && photos.uploaded < photos.required ? 'unfinished' : 'done'
}

function stateWords(state: StepState, photos: PhotoProgress | null): string {
  if (state !== 'unfinished') return STATE_WORDS[state]
  return photos === null ? 'Not finished' : `${String(photos.uploaded)} of ${String(photos.required)} uploaded`
}

const DOT_CLASSES: Record<StepState, string> = {
  done: 'step-dot-done',
  unfinished: 'border-amber-600 bg-white text-amber-900',
  current: 'step-dot-current',
  remaining: 'step-dot-remaining',
}

function Tick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4">
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  )
}

/** On a phone: how far along, what comes next, and every step behind a disclosure. */
function PhoneProgress({ current, disabled, onJump, photos }: StepperProps) {
  const position = WIZARD_STEPS.indexOf(current)
  const following: WizardStep | undefined = WIZARD_STEPS[position + 1]
  return (
    <div className="sm:hidden">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-brand-800">
          Step {position + 1} of {WIZARD_STEPS.length}
        </p>
        <p className="min-w-0 truncate text-right text-sm text-slate-600">
          {following === undefined ? 'Last step' : `Next: ${STEP_TITLES[following]}`}
        </p>
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-1">
        {WIZARD_STEPS.map((step, index) => (
          <span key={step} className={`h-1.5 flex-1 rounded-full ${index <= position ? 'bg-brand-600' : 'bg-slate-200'}`} />
        ))}
      </div>
      <details key={current} className="group mt-1">
        <summary className="link summary-plain text-sm">
          Show all steps
          <Icon
            name="chevronDown"
            size="size-4"
            className="ml-1 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <ol className="mt-1 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
          {WIZARD_STEPS.map((step, index) => {
            const state = stateOf(step, index, position, photos)
            const reached = state === 'done' || state === 'unfinished'
            const row = (
              <>
                <span className={`step-dot ${DOT_CLASSES[state]} size-7 text-xs`}>
                  {state === 'done' ? <Tick /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 font-medium text-slate-900">{STEP_TITLES[step]}</span>
                <span className={`text-sm ${state === 'unfinished' ? 'font-medium text-amber-900' : 'text-slate-600'}`}>
                  {stateWords(state, photos)}
                </span>
              </>
            )
            return (
              <li
                key={step}
                className={state === 'current' ? 'bg-brand-50' : undefined}
                aria-current={state === 'current' ? 'step' : undefined}
              >
                {reached ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onJump(step)
                    }}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {row}
                  </button>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 px-4 py-2">{row}</div>
                )}
              </li>
            )
          })}
        </ol>
      </details>
    </div>
  )
}

/** Where the applicant is: steps done (which can be reopened), this one, and those left. */
export function Stepper(props: StepperProps) {
  const { current, disabled, onJump, photos } = props
  const position = WIZARD_STEPS.indexOf(current)
  return (
    <nav aria-label="Application steps" className="mb-6 print:hidden">
      <PhoneProgress {...props} />
      <ol className="stepper hidden rounded-xl border border-slate-200 bg-white px-3 pt-1.5 pb-3 shadow-card sm:flex">
        {WIZARD_STEPS.map((step, index) => {
          const state = stateOf(step, index, position, photos)
          const reached = state === 'done' || state === 'unfinished'
          const marker = (
            <>
              <span className={`step-dot ${DOT_CLASSES[state]}`}>{state === 'done' ? <Tick /> : index + 1}</span>
              <span className={`step-name ${reached ? 'group-hover:underline group-disabled:no-underline' : ''}`}>
                {STEP_TITLES[step]}
                {state === 'unfinished' && (
                  <span aria-hidden="true" className="block font-semibold text-amber-900">
                    {stateWords(state, photos)}
                  </span>
                )}
              </span>
              <span className="sr-only">
                {`, step ${String(index + 1)}, ${
                  state === 'remaining'
                    ? 'not reached yet'
                    : state === 'unfinished'
                      ? `not finished, ${stateWords(state, photos)}`
                      : state
                }`}
              </span>
            </>
          )
          return (
            <li
              key={step}
              className={`step ${index <= position ? 'step-reached' : ''}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {reached ? (
                <button
                  type="button"
                  className="step-body group cursor-pointer"
                  disabled={disabled}
                  onClick={() => {
                    onJump(step)
                  }}
                >
                  {marker}
                </button>
              ) : (
                <span className="step-body">{marker}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
