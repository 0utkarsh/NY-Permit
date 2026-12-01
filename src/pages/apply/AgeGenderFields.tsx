import type { KeyboardEvent } from 'react'
import { SelectField, TextField } from '../../components/fields.tsx'
import type { PersonForm } from '../../domain/form.ts'
import { GENDER_LABELS } from '../../domain/labels.ts'
import { digitsIn, FIELD_LIMITS } from '../../domain/validation.ts'

interface AgeGenderFieldsProps {
  /** The field name that "age" and "gender" are added to. */
  name: string
  person: PersonForm
  errorFor: (field: string) => string | undefined
  onChange: (change: Partial<Pick<PersonForm, 'age' | 'gender'>>) => void
  onAgeKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
}

export function AgeGenderFields({ name, person, errorFor, onChange, onAgeKeyDown }: AgeGenderFieldsProps) {
  return (
    <div className="grid grid-cols-2 gap-x-4">
      <TextField
        name={`${name}.age`}
        label="Age in years"
        inputMode="numeric"
        maxLength={digitsIn(FIELD_LIMITS.age.max)}
        value={person.age}
        error={errorFor(`${name}.age`)}
        onKeyDown={onAgeKeyDown}
        onChange={(age) => {
          onChange({ age })
        }}
      />
      <SelectField
        name={`${name}.gender`}
        label="Gender"
        options={GENDER_LABELS}
        value={person.gender}
        error={errorFor(`${name}.gender`)}
        onChange={(gender) => {
          onChange({ gender })
        }}
      />
    </div>
  )
}
