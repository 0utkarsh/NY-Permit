import { useEffect, useRef, useState } from 'react'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { FieldMessage, TextField } from '../../components/fields.tsx'
import { describeSeats, seatCount } from '../../domain/checks.ts'
import { maxPassengers } from '../../domain/district.ts'
import { FIELD_LIMITS, hasDuplicateNames, MESSAGES } from '../../domain/validation.ts'
import { Icon } from './Icon.tsx'
import { RuleNote } from './RuleNote.tsx'
import type { StepProps } from './stepProps.ts'
import { StepSection } from './StepSection.tsx'

/** How full the vehicle is, with the server's rule on whether the crew takes seats. */
function Seats({ form, errorFor, limits: { limits } }: StepProps) {
  const error = errorFor('seats')
  let summary = `Passengers listed: ${String(form.passengerNames.length)}`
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
  const count = form.passengerNames.length
  const maxRows = maxPassengers(props.limits.limits)
  const [focusRow, setFocusRow] = useState<number | null>(null)
  const [typingRow, setTypingRow] = useState<number | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const listError = errorFor('addPassenger')
  // The row being typed in is compared once it is left, so the note does not flash mid-word.
  const sameNames = hasDuplicateNames(form.passengerNames.filter((_, row) => row !== typingRow))

  useEffect(() => {
    if (focusRow === null) return
    if (focusRow < 0) addButton.current?.focus()
    else focusField(`passengerNames.${String(focusRow)}`)
  }, [focusRow, count])

  function add() {
    if (count >= maxRows) return
    onChange((current) => ({ ...current, passengerNames: [...current.passengerNames, ''] }))
    onRowsMoved(count)
    setFocusRow(count)
  }

  function remove(index: number) {
    onChange((current) => ({
      ...current,
      passengerNames: current.passengerNames.filter((_, row) => row !== index),
    }))
    onRowsMoved(index)
    setFocusRow(count === 1 ? -1 : Math.max(0, index - 1))
  }

  return (
    <>
      <StepSection
        title="Passengers"
        icon="users"
        intro={
          <>
            List everyone travelling, <strong>including the group leader</strong>
            {form.leaderName.trim() === '' ? '' : ` (${form.leaderName.trim()})`}. Do not list the driver or the
            handyman.
          </>
        }
      >
        <ol>
          {form.passengerNames.map((passenger, index) => (
            // Rows have no identity beyond their position, and every input is controlled.
            <li key={index} className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <TextField
                  name={`passengerNames.${String(index)}`}
                  label={`Passenger ${String(index + 1)}`}
                  autoCapitalize="words"
                  spellCheck={false}
                  maxLength={FIELD_LIMITS.personName.max}
                  value={passenger}
                  error={errorFor(`passengerNames.${String(index)}`)}
                  onBlur={() => {
                    setTypingRow(null)
                  }}
                  onKeyDown={(event) => {
                    // Enter moves on to the next name instead of leaving the step.
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      add()
                    }
                  }}
                  onChange={(value) => {
                    setTypingRow(index)
                    onChange((current) => ({
                      ...current,
                      passengerNames: current.passengerNames.map((name, row) => (row === index ? value : name)),
                    }))
                  }}
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary mt-7.5 min-w-12 px-3 sm:px-4"
                aria-label={`Remove passenger ${String(index + 1)}`}
                aria-controls={fieldId(`passengerNames.${String(index)}`)}
                onClick={() => {
                  remove(index)
                }}
              >
                <Icon name="trash" />
                <span className="hidden sm:inline">Remove</span>
              </button>
            </li>
          ))}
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
        <TextField
          name="handymanName"
          label="Handyman's name (optional)"
          hint="Leave empty if no handyman is travelling."
          autoCapitalize="words"
          spellCheck={false}
          maxLength={FIELD_LIMITS.personName.max}
          value={form.handymanName}
          error={errorFor('handymanName')}
          onChange={(handymanName) => {
            onChange((current) => ({ ...current, handymanName }))
          }}
        />
      </StepSection>
    </>
  )
}
