import { STEP_TITLES, WIZARD_STEPS, type WizardStep } from './steps.ts'

interface StepperProps {
  current: WizardStep
  disabled: boolean
  onJump: (step: WizardStep) => void
}

function Tick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4">
      <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  )
}

/** Where the applicant is: steps done (which can be reopened), this one, and those left. */
export function Stepper({ current, disabled, onJump }: StepperProps) {
  const position = WIZARD_STEPS.indexOf(current)
  return (
    <nav aria-label="Application steps" className="mb-4">
      <ol className="stepper">
        {WIZARD_STEPS.map((step, index) => {
          const state = index < position ? 'done' : index === position ? 'current' : 'remaining'
          const marker = (
            <>
              <span className={`step-dot step-dot-${state}`}>
                {state === 'done' ? <Tick /> : index + 1}
              </span>
              <span className="step-name">{STEP_TITLES[step]}</span>
              <span className="sr-only">
                {`, step ${String(index + 1)}, ${state === 'remaining' ? 'not reached yet' : state}`}
              </span>
            </>
          )
          return (
            <li
              key={step}
              className={`step ${index <= position ? 'step-reached' : ''}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {state === 'done' ? (
                <button
                  type="button"
                  className="step-body cursor-pointer"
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
