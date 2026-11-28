import { useId, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

interface SummaryCardProps {
  title: string
  icon: IconName
  onEdit: () => void
  bad?: boolean
  children: ReactNode
}

/** One section of the answers, with a way back to the step that holds them. */
export function SummaryCard({ title, icon, onEdit, bad = false, children }: SummaryCardProps) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className={`overflow-hidden rounded-xl border bg-white shadow-card ${
        bad ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-1.5 sm:px-6">
        <h2 id={id} className="card-title flex min-w-0 items-center gap-2.5">
          <Icon name={icon} className="text-brand-700" />
          {title}
        </h2>
        <button type="button" className="link shrink-0" onClick={onEdit}>
          Change<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      </div>
      <div className="px-5 py-4 sm:px-6">{children}</div>
    </section>
  )
}
