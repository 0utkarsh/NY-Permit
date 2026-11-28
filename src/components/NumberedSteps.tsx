import type { ReactNode } from 'react'

export interface NumberedStep {
  title: string
  body: ReactNode
}

/** Things that happen one after another, each with a short title and a line on what it means. */
export function NumberedSteps({ steps }: { steps: NumberedStep[] }) {
  return (
    <ol className="space-y-5">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-4">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 font-bold text-brand-700 ring-1 ring-brand-200"
          >
            {index + 1}
          </span>
          <div className="min-w-0 pt-1.5">
            <p className="font-semibold text-slate-900">{step.title}</p>
            <p className="text-slate-600">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
