import { createContext, useContext, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { fieldId } from './fieldId.ts'

/** Told when focus leaves a text field or a list, so a form can start showing its errors. */
export const FieldLeave = createContext<(name: string, value: string) => void>(() => undefined)

interface FieldProps {
  name: string
  label: string
  hint?: string
  error?: string | undefined
}

function describedBy(name: string, hint?: string, error?: string, extra?: string): string | undefined {
  const ids = [
    hint === undefined ? null : `${fieldId(name)}-hint`,
    error === undefined ? null : `${fieldId(name)}-error`,
    extra ?? null,
  ].filter((id) => id !== null)
  return ids.length === 0 ? undefined : ids.join(' ')
}

function Hint({ name, hint }: { name: string; hint?: string | undefined }) {
  return hint === undefined ? null : (
    <p id={`${fieldId(name)}-hint`} className="hint">
      {hint}
    </p>
  )
}

/** Errors can appear while the person is still typing, so they sit in a polite live region. */
export function FieldMessage({ name, error }: { name: string; error?: string | undefined }) {
  return (
    <div aria-live="polite">
      {error !== undefined && (
        <p id={`${fieldId(name)}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}

function Shell({ name, label, hint, error, after, children }: FieldProps & { after?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={fieldId(name)}>
        {label}
      </label>
      <Hint name={name} hint={hint} />
      {children}
      <FieldMessage name={name} error={error} />
      {after}
    </div>
  )
}

type TextProps = FieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name' | 'value' | 'onChange' | 'children'> & {
    value: string
    onChange: (value: string) => void
    /** Shown under the field, such as controls that belong to it. */
    children?: ReactNode
    /** Another element that describes the field. */
    describedById?: string | undefined
  }

export function TextField({ name, label, hint, error, onChange, onBlur, children, describedById, ...input }: TextProps) {
  const leave = useContext(FieldLeave)
  return (
    <Shell name={name} label={label} hint={hint} error={error} after={children}>
      <input
        type="text"
        autoComplete="off"
        {...input}
        id={fieldId(name)}
        name={name}
        className="input"
        aria-invalid={error !== undefined}
        aria-describedby={describedBy(name, hint, error, describedById)}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        onBlur={(event) => {
          onBlur?.(event)
          leave(name, event.target.value)
        }}
      />
    </Shell>
  )
}

type AreaProps = FieldProps &
  Pick<TextareaHTMLAttributes<HTMLTextAreaElement>, 'maxLength'> & {
    value: string
    onChange: (value: string) => void
  }

export function TextAreaField({ name, label, hint, error, value, maxLength, onChange }: AreaProps) {
  const leave = useContext(FieldLeave)
  return (
    <Shell name={name} label={label} hint={hint} error={error}>
      <textarea
        id={fieldId(name)}
        name={name}
        rows={3}
        autoComplete="off"
        className="input"
        value={value}
        maxLength={maxLength}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy(name, hint, error)}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        onBlur={(event) => {
          leave(name, event.target.value)
        }}
      />
    </Shell>
  )
}

type ChoiceProps = FieldProps & {
  value: string
  /** A group with an empty label is listed without a heading. */
  groups: { label: string; options: { value: string; label: string }[] }[]
  placeholder?: string
  disabled?: boolean
  onChange: (value: string) => void
}

export function ChoiceField(props: ChoiceProps) {
  const { name, label, hint, error, value, groups, placeholder = 'Choose one' } = props
  const leave = useContext(FieldLeave)
  const options = (list: ChoiceProps['groups'][number]['options']) =>
    list.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))
  return (
    <Shell name={name} label={label} hint={hint} error={error}>
      <select
        id={fieldId(name)}
        name={name}
        className="input"
        value={value}
        disabled={props.disabled}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy(name, hint, error)}
        onChange={(event) => {
          props.onChange(event.target.value)
        }}
        onBlur={(event) => {
          leave(name, event.target.value)
        }}
      >
        <option value="">{placeholder}</option>
        {groups.map((group) =>
          group.label === '' ? (
            options(group.options)
          ) : (
            <optgroup key={group.label} label={group.label}>
              {options(group.options)}
            </optgroup>
          ),
        )}
      </select>
    </Shell>
  )
}

type SelectProps<T extends string> = FieldProps & {
  value: T | ''
  options: Record<T, string>
  onChange: (value: T | '') => void
}

export function SelectField<T extends string>({ value, options, onChange, ...field }: SelectProps<T>) {
  const keys = Object.keys(options) as T[]
  return (
    <ChoiceField
      {...field}
      value={value}
      groups={[{ label: '', options: keys.map((key) => ({ value: key, label: options[key] })) }]}
      onChange={(next) => {
        onChange(keys.find((key) => key === next) ?? '')
      }}
    />
  )
}

type YesNoProps = FieldProps & {
  value: boolean | null
  onChange: (value: boolean) => void
}

/**
 * Neither answer is preselected: each declaration has to be made by the applicant. The
 * error bar sits in the card's padding, so the answers do not move when it appears.
 */
export function YesNoField({ name, label, hint, error, value, onChange }: YesNoProps) {
  return (
    <fieldset
      className={`field -ml-4 border-l-4 pl-3 ${error === undefined ? 'border-transparent' : 'border-red-600'}`}
      aria-describedby={describedBy(name, hint, error)}
    >
      <legend className="label">{label}</legend>
      <Hint name={name} hint={hint} />
      <div className="grid max-w-sm grid-cols-2 gap-3">
        {[true, false].map((answer) => (
          <label key={String(answer)} className="choice">
            <input
              type="radio"
              id={answer ? fieldId(name) : undefined}
              name={name}
              checked={value === answer}
              onChange={() => {
                onChange(answer)
              }}
            />
            {answer ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
      <FieldMessage name={name} error={error} />
    </fieldset>
  )
}

type RadioProps<T extends string> = FieldProps & {
  value: T | ''
  options: Record<T, string>
  onChange: (value: T) => void
}

/** A short list of answers, all in view as large cards. Nothing is preselected. */
export function RadioField<T extends string>({ name, label, hint, error, value, options, onChange }: RadioProps<T>) {
  const keys = Object.keys(options) as T[]
  return (
    <fieldset
      className={`field -ml-4 border-l-4 pl-3 ${error === undefined ? 'border-transparent' : 'border-red-600'}`}
      aria-describedby={describedBy(name, hint, error)}
    >
      <legend className="label">{label}</legend>
      <Hint name={name} hint={hint} />
      <div className="grid max-w-sm grid-cols-2 gap-3">
        {keys.map((key, index) => (
          <label key={key} className="choice">
            <input
              type="radio"
              id={index === 0 ? fieldId(name) : undefined}
              name={name}
              value={key}
              checked={value === key}
              onChange={() => {
                onChange(key)
              }}
            />
            {options[key]}
          </label>
        ))}
      </div>
      <FieldMessage name={name} error={error} />
    </fieldset>
  )
}

type CheckboxProps = FieldProps & {
  checked: boolean
  onChange: (checked: boolean) => void
}

export function CheckboxField({ name, label, hint, error, checked, onChange }: CheckboxProps) {
  return (
    <div className="field">
      <label className="flex items-start gap-3" htmlFor={fieldId(name)}>
        <input
          type="checkbox"
          id={fieldId(name)}
          name={name}
          className="mt-1 size-5 shrink-0 accent-brand-700"
          checked={checked}
          aria-invalid={error !== undefined}
          aria-describedby={describedBy(name, hint, error)}
          onChange={(event) => {
            onChange(event.target.checked)
          }}
        />
        <span>{label}</span>
      </label>
      <Hint name={name} hint={hint} />
      <FieldMessage name={name} error={error} />
    </div>
  )
}
