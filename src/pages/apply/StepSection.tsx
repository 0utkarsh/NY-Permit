import { useId, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

interface StepSectionProps {
  title: string
  icon: IconName
  intro?: ReactNode
  children: ReactNode
}

/** One titled part of a step, with a line on what it is for. */
export function StepSection({ title, icon, intro, children }: StepSectionProps) {
  const id = useId()
  return (
    <section className="card" aria-labelledby={id}>
      <div className="mb-5 flex items-start gap-3">
        <span aria-hidden="true" className="icon-tile icon-tile-brand">
          <Icon name={icon} />
        </span>
        <div className="min-w-0 pt-1">
          <h2 id={id} className="card-title">
            {title}
          </h2>
          {intro !== undefined && <p className="mt-0.5 text-sm text-slate-600">{intro}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
