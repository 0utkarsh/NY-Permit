import { useEffect, useRef } from 'react'
import type { FieldError } from '../domain/form.ts'
import { focusField } from './fieldId.ts'

interface ErrorSummaryProps {
  errors: FieldError[]
  /** Raised on each blocked attempt, which is the only time the summary takes focus. */
  attempt: number
}

/** Lists what stands in the way and takes the keyboard there. */
export function ErrorSummary({ errors, attempt }: ErrorSummaryProps) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (attempt > 0) box.current?.focus()
  }, [attempt])

  if (errors.length === 0) return null
  return (
    <div ref={box} className="alert alert-error" role="alert" tabIndex={-1}>
      <h2 className="font-semibold">There is a problem</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {errors.map((error) => (
          <li key={`${error.field} ${error.message}`}>
            <button
              type="button"
              className="inline-block min-h-8 cursor-pointer py-1 text-left align-top font-medium underline underline-offset-2"
              onClick={() => {
                focusField(error.field)
              }}
            >
              {error.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
