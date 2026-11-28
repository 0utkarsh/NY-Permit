import type { ReactNode } from 'react'
import { Card } from './Card.tsx'
import { NumberedSteps, type NumberedStep } from './NumberedSteps.tsx'

export type NextStep = NumberedStep

interface StatusNextStepsProps {
  steps: NextStep[]
  /** The one thing to do now, shown under the steps. */
  action?: ReactNode
}

/** What the applicant should expect or do from here, in order. */
export function StatusNextSteps({ steps, action }: StatusNextStepsProps) {
  return (
    <Card title="What happens next">
      <NumberedSteps steps={steps} />
      {action !== undefined && <div className="mt-6 border-t border-slate-100 pt-5">{action}</div>}
    </Card>
  )
}
