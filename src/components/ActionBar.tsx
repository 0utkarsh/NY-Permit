import type { ReactNode } from 'react'

interface ActionBarProps {
  /** A short line above the buttons, such as why the main one will not move on. */
  note?: string | null
  /** Secondary buttons first, then the main action. */
  children: ReactNode
}

/** The step's buttons, kept within thumb's reach at the bottom of a phone screen. */
export function ActionBar({ note = null, children }: ActionBarProps) {
  return (
    <div className="action-bar">
      {note !== null && (
        <p className="mb-2 text-sm font-medium" role="status">
          {note}
        </p>
      )}
      <div className="flex gap-3">{children}</div>
    </div>
  )
}
