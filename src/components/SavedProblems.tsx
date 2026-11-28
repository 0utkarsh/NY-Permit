import type { RuleFailure } from '../api/types.ts'
import { readableMessage, stepsFor, type RuleStep } from '../domain/serverRules.ts'
import { STEP_TITLES } from '../pages/apply/steps.ts'

interface SavedProblemsProps {
  title: string
  note?: string
  failures: RuleFailure[]
  /** When given, each problem offers the steps where it can be fixed. */
  onEdit?: (step: RuleStep) => void
}

/** What the server says currently stops the saved draft from being submitted. */
export function SavedProblems({ title, note, failures, onEdit }: SavedProblemsProps) {
  if (failures.length === 0) return null
  return (
    <section className="alert alert-error" aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      {note !== undefined && <p className="text-sm">{note}</p>}
      <ul className="mt-2 space-y-2">
        {failures.map((failure) => (
          <li key={`${failure.code} ${readableMessage(failure)}`}>
            {readableMessage(failure)}
            {onEdit !== undefined && (
              <span className="flex flex-wrap gap-x-4">
                {stepsFor(failure).map((step) => (
                  <button
                    key={step}
                    type="button"
                    className="link"
                    onClick={() => {
                      onEdit(step)
                    }}
                  >
                    Change {STEP_TITLES[step].toLowerCase()}
                  </button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
