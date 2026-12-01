import { NumberedSteps, type NumberedStep } from './NumberedSteps.tsx'

interface PassStepsProps {
  day: string
  vehicle: string
  /** The time the group must be home by, "HH:MM" in IST. */
  homeBy: string
}

/** What to do with the pass, in the order it is needed. Not printed. */
export function PassSteps({ day, vehicle, homeBy }: PassStepsProps) {
  const steps: NumberedStep[] = [
    {
      title: 'Print it at 100% scale',
      body: (
        <>
          Choose "Actual size" or 100% in the print settings, not "Fit to page". The QR code should
          measure 11 cm. On a phone, you can save it as a PDF and print it later.
        </>
      ),
    },
    {
      title: 'Paste it inside the windscreen',
      body: "On the driver's side, with the QR code facing out, so that checkpoints can scan it through the glass.",
    },
    {
      title: 'Carry it on the trip',
      body: `Travel on ${day} in ${vehicle}. Before you leave, tick off the checklist on the pass.`,
    },
  ]
  return (
    <section aria-labelledby="pass-steps-title" className="card print:hidden">
      <h2 id="pass-steps-title" className="card-title mb-4">
        How to use this pass
      </h2>
      <NumberedSteps steps={steps} />
      <p className="callout callout-warn mt-5 mb-0 flex items-start gap-3">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-amber-700" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm.75 4a.75.75 0 0 0-1.5 0v4c0 .2.08.39.22.53l2.5 2.5a.75.75 0 1 0 1.06-1.06l-2.28-2.28V6Z"
            clipRule="evenodd"
          />
        </svg>
        <span>
          Be home by <strong>{homeBy} IST</strong> on the day of the trip.
        </span>
      </p>
    </section>
  )
}
