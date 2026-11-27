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
      <h2 className="font-semibold">Please check these before continuing</h2>
      <ul className="mt-2 list-disc pl-5">
        {errors.map((error) => (
          <li key={error.field}>
            <button
              type="button"
              className="cursor-pointer text-left align-top underline"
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
