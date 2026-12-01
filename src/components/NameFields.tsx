import type { KeyboardEvent } from 'react'
import type { PersonName } from '../domain/names.ts'
import { fieldId } from './fieldId.ts'
import { TextField } from './fields.tsx'

interface NameFieldsProps {
  /** The field name that "firstName" and "lastName" are added to. */
  name: string
  /** The question above the two boxes. Left out where a heading already names the person. */
  legend?: string
  hint?: string
  value: PersonName
  maxLength: number
  errorFor: (field: string) => string | undefined
  onChange: (value: PersonName) => void
  onBlur?: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>, part: keyof PersonName) => void
}

const PARTS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
] as const

/** A person's first and last name, side by side where there is room. */
export function NameFields({ name, legend, hint, value, maxLength, errorFor, onChange, onBlur, onKeyDown }: NameFieldsProps) {
  const boxes = (
    <div className="grid gap-x-4 sm:grid-cols-2">
      {PARTS.map(([part, words]) => (
        <TextField
          key={part}
          name={`${name}.${part}`}
          label={words}
          autoCapitalize="words"
          spellCheck={false}
          maxLength={maxLength}
          value={value[part]}
          error={errorFor(`${name}.${part}`)}
          onBlur={onBlur}
          onKeyDown={(event) => {
            onKeyDown?.(event, part)
          }}
          onChange={(text) => {
            onChange({ ...value, [part]: text })
          }}
        />
      ))}
    </div>
  )
  if (legend === undefined) return boxes
  const hintId = `${fieldId(name)}-hint`
  return (
    <fieldset className="min-w-0" aria-describedby={hint === undefined ? undefined : hintId}>
      <legend className="mb-2 text-base font-bold text-slate-900">{legend}</legend>
      {hint !== undefined && (
        <p id={hintId} className="hint mb-2">
          {hint}
        </p>
      )}
      {boxes}
    </fieldset>
  )
}
