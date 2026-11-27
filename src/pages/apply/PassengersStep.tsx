import { useEffect, useRef, useState } from 'react'
import { Card } from '../../components/Card.tsx'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { FieldMessage, TextField } from '../../components/fields.tsx'
import { describeSeats, seatCount } from '../../domain/checks.ts'
import type { StepProps } from './stepProps.ts'

const MAX_ROWS = 80

/** How full the vehicle is, with the server's rule on whether the crew takes seats. */
function Seats({ form, errorFor, limits: { limits } }: StepProps) {
  const error = errorFor('seats')
  let summary = `Passengers listed: ${String(form.passengerNames.length)}`
  if (limits !== null) {
    const seats = seatCount(form, limits.crewTakesSeats)
    if (seats.capacity !== null) {
      summary = `${describeSeats(seats)}: ${String(seats.total)} of ${String(seats.capacity)} seats`
    }
  }
  return (
    <div
      id={fieldId('seats')}
      tabIndex={-1}
      className={`callout ${error === undefined ? '' : 'callout-error'}`}
    >
      <p aria-live="polite" className="font-medium">
        {summary}
      </p>
      <FieldMessage name="seats" error={error} />
    </div>
  )
}

export function PassengersStep(props: StepProps) {
  const { form, errorFor, onChange } = props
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
    onChange((current) => ({ ...current, passengerNames: [...current.passengerNames, ''] }))
    setFocusRow(count)
  }

  function remove(index: number) {
    onChange((current) => ({
      ...current,
      passengerNames: current.passengerNames.filter((_, row) => row !== index),
    }))
    setFocusRow(count === 1 ? -1 : Math.max(0, index - 1))
  }

  return (
    <>
      <Card title="Passengers">
        <p className="mb-3">
          List every passenger, <strong>including the group leader</strong>
          {form.leaderName.trim() === '' ? '' : ` (${form.leaderName.trim()})`}. Do not list the
          driver or the handyman here.
        </p>
        <ol>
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
                    onChange((current) => ({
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
        <button
          ref={addButton}
          id={fieldId('addPassenger')}
          type="button"
          className="btn btn-secondary mb-3 w-full sm:w-auto"
          disabled={count >= MAX_ROWS}
          onClick={add}
        >
          Add a passenger
        </button>
        <Seats {...props} />
      </Card>

      <Card title="Handyman">
        <TextField
          name="handymanName"
          label="Handyman's name (optional)"
          hint="Leave empty if no handyman is travelling."
          maxLength={80}
          value={form.handymanName}
          error={errorFor('handymanName')}
          onChange={(handymanName) => {
            onChange((current) => ({ ...current, handymanName }))
          }}
        />
      </Card>
    </>
  )
}
