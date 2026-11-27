import { useEffect, useRef, useState } from 'react'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { TextField } from '../../components/fields.tsx'
import type { StepProps } from './stepProps.ts'

const MAX_ROWS = 80

export function PassengersStep({ form, errorFor, onChange }: StepProps) {
  const count = form.passengerNames.length
  const [focusRow, setFocusRow] = useState<number | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (focusRow === null) return
    if (focusRow < 0) addButton.current?.focus()
    else focusField(`passengerNames.${String(focusRow)}`)
  }, [focusRow, count])

  function add() {
    if (count >= MAX_ROWS) return
    onChange('addPassenger', (current) => ({
      ...current,
      passengerNames: [...current.passengerNames, ''],
    }))
    setFocusRow(count)
  }

  function remove(index: number) {
    // Errors are tied to row numbers, which shift when a row goes.
    onChange('passengerNames', (current) => ({
      ...current,
      passengerNames: current.passengerNames.filter((_, row) => row !== index),
    }))
    setFocusRow(count === 1 ? -1 : Math.max(0, index - 1))
  }

  return (
    <>
      <p className="mb-4">
        List every passenger, <strong>including the group leader</strong>
        {form.leaderName.trim() === '' ? '' : ` (${form.leaderName.trim()})`}. Do not list the driver
        or the handyman here.
      </p>
      <ol className="space-y-1">
        {form.passengerNames.map((passenger, index) => (
          // Rows have no identity beyond their position, and every input is controlled.
          <li key={index} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                name={`passengerNames.${String(index)}`}
                label={`Passenger ${String(index + 1)}`}
                maxLength={80}
                value={passenger}
                error={errorFor(`passengerNames.${String(index)}`)}
                onKeyDown={(event) => {
                  // Enter moves on to the next name instead of leaving the step.
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    add()
                  }
                }}
                onChange={(value) => {
                  onChange(`passengerNames.${String(index)}`, (current) => ({
                    ...current,
                    passengerNames: current.passengerNames.map((name, row) => (row === index ? value : name)),
                  }))
                }}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary mt-7"
              aria-label={`Remove passenger ${String(index + 1)}`}
              aria-controls={fieldId(`passengerNames.${String(index)}`)}
              onClick={() => {
                remove(index)
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      <p className="mb-3">
        Passengers listed: <strong aria-live="polite">{count}</strong>
      </p>
      <button
        ref={addButton}
        id={fieldId('addPassenger')}
        type="button"
        className="btn btn-secondary mb-5"
        disabled={count >= MAX_ROWS}
        onClick={add}
      >
        Add a passenger
      </button>
      <TextField
        name="handymanName"
        label="Handyman's name (optional)"
        hint="Leave empty if no handyman is travelling."
        maxLength={80}
        value={form.handymanName}
        error={errorFor('handymanName')}
        onChange={(value) => {
          onChange('handymanName', (current) => ({ ...current, handymanName: value }))
        }}
      />
    </>
  )
}
