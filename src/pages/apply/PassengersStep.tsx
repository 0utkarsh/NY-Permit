import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { FieldMessage } from '../../components/fields.tsx'
import { NameFields } from '../../components/NameFields.tsx'
import { describeSeats, seatCount } from '../../domain/checks.ts'
import { maxPassengers } from '../../domain/district.ts'
import { emptyPerson, type PersonForm } from '../../domain/form.ts'
import { fullName } from '../../domain/names.ts'
import { FIELD_LIMITS, hasDuplicateNames, MESSAGES } from '../../domain/validation.ts'
import { AgeGenderFields } from './AgeGenderFields.tsx'
import { Icon } from './Icon.tsx'
import { RuleNote } from './RuleNote.tsx'
import type { StepProps } from './stepProps.ts'
import { StepSection } from './StepSection.tsx'

/** How full the vehicle is, with the server's rule on whether the crew takes seats. */
function Seats({ form, errorFor, limits: { limits } }: StepProps) {
  const error = errorFor('seats')
  let summary = `Passengers listed: ${String(form.passengers.length)}`
  let meter: { total: number; capacity: number } | null = null
  if (limits !== null) {
    const seats = seatCount(form, limits.crewTakesSeats)
    if (seats.capacity !== null) {
      summary = `${describeSeats(seats)}: ${String(seats.total)} of ${String(seats.capacity)} seats`
      meter = { total: seats.total, capacity: seats.capacity }
    }
  }
  return (
    <div
      id={fieldId('seats')}
      tabIndex={-1}
      className={`callout mb-0 flex items-start gap-3 ${error === undefined ? '' : 'callout-error'}`}
    >
      <Icon name="users" className={`mt-0.5 ${error === undefined ? 'text-brand-700' : 'text-red-700'}`} />
      <div className="min-w-0 flex-1">
        <p aria-live="polite" className="font-semibold">
          {summary}
        </p>
        {meter !== null && (
          <progress
            aria-hidden="true"
            className="meter mt-2"
            max={meter.capacity}
            value={Math.min(meter.total, meter.capacity)}
          />
        )}
        <FieldMessage name="seats" error={error} />
      </div>
    </div>
  )
}

export function PassengersStep(props: StepProps) {
  const { form, errorFor, onChange, onRowsMoved } = props
  const count = form.passengers.length
  const leader = fullName(form.leaderName)
  const maxRows = maxPassengers(props.limits.limits)
  const [focusRow, setFocusRow] = useState<number | null>(null)
  const [typingRow, setTypingRow] = useState<number | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const listError = errorFor('addPassenger')
  // The row being typed in is compared once it is left, so the note does not flash mid-word.
  const sameNames = hasDuplicateNames(
    form.passengers.filter((_, row) => row !== typingRow).map((person) => fullName(person.name)),
  )

  useEffect(() => {
    if (focusRow === null) return
    if (focusRow < 0) addButton.current?.focus()
    else focusField(`passengers.${String(focusRow)}.firstName`)
  }, [focusRow, count])

  function add() {
    if (count >= maxRows) return
    onChange((current) => ({ ...current, passengers: [...current.passengers, emptyPerson()] }))
    onRowsMoved(count)
    setFocusRow(count)
  }

  function remove(index: number) {
    onChange((current) => ({
      ...current,
      passengers: current.passengers.filter((_, row) => row !== index),
    }))
    onRowsMoved(index)
    setFocusRow(count === 1 ? -1 : Math.max(0, index - 1))
  }

  function change(index: number, part: Partial<PersonForm>) {
    onChange((current) => ({
      ...current,
      passengers: current.passengers.map((person, row) => (row === index ? { ...person, ...part } : person)),
    }))
  }

  function changeHandyman(part: Partial<PersonForm>) {
    onChange((current) => ({ ...current, handyman: { ...current.handyman, ...part } }))
  }

  return (
    <>
      <StepSection
        title="Passengers"
        icon="users"
        intro={
          <>
            List everyone travelling, <strong>including the group leader</strong>
            {leader === '' ? '' : ` (${leader})`}. For a baby under one, enter age 0. Do not list the driver or the handyman.
          </>
        }
      >
        <ol>
          {form.passengers.map((person, index) => {
            const field = `passengers.${String(index)}`
            const title = `Passenger ${String(index + 1)}`
            // Enter moves on to the next box instead of leaving the step.
            const enterGoesTo = (event: KeyboardEvent, next: string) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              focusField(`${field}.${next}`)
            }
            return (
              // Rows have no identity beyond their position, and every input is controlled.
              <li key={index} id={fieldId(field)} className="mb-5 border-b border-slate-200">
                <div role="group" aria-labelledby={`${fieldId(field)}-title`}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 id={`${fieldId(field)}-title`} className="font-semibold text-slate-900">
                      {title}
                    </h3>
                    <button
                      type="button"
                      className="btn btn-secondary min-w-12 px-3 sm:px-4"
                      aria-label={`Remove passenger ${String(index + 1)}`}
                      aria-controls={fieldId(field)}
                      onClick={() => {
                        remove(index)
                      }}
                    >
                      <Icon name="trash" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>
                  </div>
                  <NameFields
                    name={field}
                    maxLength={FIELD_LIMITS.personName.max}
                    value={person.name}
                    errorFor={errorFor}
                    onBlur={() => {
                      setTypingRow(null)
                    }}
                    onKeyDown={(event, part) => {
                      enterGoesTo(event, part === 'firstName' ? 'lastName' : 'age')
                    }}
                    onChange={(name) => {
                      setTypingRow(index)
                      change(index, { name })
                    }}
                  />
                  <AgeGenderFields
                    name={field}
                    person={person}
                    errorFor={errorFor}
                    onAgeKeyDown={(event) => {
                      enterGoesTo(event, 'gender')
                    }}
                    onChange={(part) => {
                      change(index, part)
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ol>
        <div aria-live="polite">
          {sameNames && <RuleNote tone="warn">{MESSAGES.duplicatePassengers}</RuleNote>}
        </div>
        <div className="mb-4">
          <button
            ref={addButton}
            id={fieldId('addPassenger')}
            type="button"
            className="btn btn-secondary w-full sm:w-auto"
            aria-disabled={count >= maxRows}
            aria-describedby={listError === undefined ? undefined : `${fieldId('addPassenger')}-error`}
            onClick={add}
          >
            <Icon name="plus" />
            {count === 0 ? 'Add a passenger' : 'Add another passenger'}
          </button>
          <FieldMessage name="addPassenger" error={listError} />
        </div>
        <div aria-live="polite">
          {count === maxRows && <p className="hint mb-4">{`You can list up to ${String(maxRows)} passengers.`}</p>}
        </div>
        <Seats {...props} />
      </StepSection>

      <StepSection title="Handyman" icon="user" intro="Someone who travels to help the driver, if anyone does.">
        <p className="hint">Leave all of these empty if no handyman is travelling.</p>
        <NameFields
          name="handyman"
          legend="Enter the handyman's name"
          maxLength={FIELD_LIMITS.personName.max}
          value={form.handyman.name}
          errorFor={errorFor}
          onChange={(name) => {
            changeHandyman({ name })
          }}
        />
        <AgeGenderFields name="handyman" person={form.handyman} errorFor={errorFor} onChange={changeHandyman} />
      </StepSection>
    </>
  )
}
