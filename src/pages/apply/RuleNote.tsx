import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'

/** A permit rule placed next to the answers it governs. */
export function RuleNote({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  const warn = tone === 'warn'
  return (
    <div className={`callout mb-5 flex items-start gap-3 ${warn ? 'callout-warn' : ''}`}>
      <Icon name={warn ? 'alert' : 'info'} className={`mt-0.5 ${warn ? 'text-amber-700' : 'text-brand-700'}`} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
