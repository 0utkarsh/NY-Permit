import { useEffect, useRef, type ReactNode } from 'react'

type Tone = 'error' | 'success' | 'info'

interface AlertProps {
  tone: Tone
  children: ReactNode
}

/** Errors and confirmations are announced and scrolled into view when they appear. */
export function Alert({ tone, children }: AlertProps) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (tone !== 'info') box.current?.scrollIntoView({ block: 'nearest' })
  }, [tone])

  const role = tone === 'error' ? 'alert' : tone === 'success' ? 'status' : undefined
  return (
    <div ref={box} className={`alert alert-${tone}`} role={role}>
      {children}
    </div>
  )
}
