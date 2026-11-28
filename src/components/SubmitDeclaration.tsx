import { fieldId } from './fieldId.ts'
import { FieldMessage } from './fields.tsx'

interface SubmitDeclarationProps {
  name: string
  title: string
  text: string
  checked: boolean
  error?: string | undefined
  onChange: (checked: boolean) => void
}

/** A statement to read and tick, in a card that can be ticked anywhere on it. */
export function SubmitDeclaration({ name, title, text, checked, error, onChange }: SubmitDeclarationProps) {
  const id = fieldId(name)
  return (
    <div className="field">
      <label
        htmlFor={id}
        className={`grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 rounded-xl border bg-white p-4 transition-colors has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:ring-1 has-checked:ring-brand-600 has-focus-visible:ring-4 has-focus-visible:ring-brand-100 sm:p-5 ${
          error === undefined ? 'border-slate-500 hover:border-slate-600' : 'border-red-600 ring-4 ring-red-100'
        }`}
      >
        <input
          type="checkbox"
          id={id}
          name={name}
          className="row-span-2 mt-0.5 size-6 cursor-pointer accent-brand-700"
          checked={checked}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : `${id}-error`}
          onChange={(event) => {
            onChange(event.target.checked)
          }}
        />
        <span className="font-semibold text-slate-900">{title}</span>
        <span className="mt-1 leading-relaxed text-slate-700">{text}</span>
      </label>
      <FieldMessage name={name} error={error} />
    </div>
  )
}
