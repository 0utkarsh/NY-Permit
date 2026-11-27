import { useEffect, useRef } from 'react'
import type { FieldError } from '../domain/form.ts'
import { focusField } from './fieldId.ts'

/** Lists what is missing and takes the keyboard there. Receives focus when it changes. */
export function ErrorSummary({ errors }: { errors: FieldError[] }) {
  const box = useRef<HTMLDivElement>(null)
  const signature = errors.map((error) => error.field).join()
  const previous = useRef('')

  useEffect(() => {
    // Only a new problem moves focus; fixing a field must not pull the cursor away.
    const known = new Set(previous.current.split(','))
    if (signature !== '' && signature.split(',').some((field) => !known.has(field))) {
      box.current?.focus()
    }
    previous.current = signature
  }, [signature])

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
