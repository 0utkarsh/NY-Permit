import { useId, type ReactNode } from 'react'

interface CardProps {
  title: string
  action?: ReactNode
  children: ReactNode
}

/** A titled group of related fields or facts. */
export function Card({ title, action, children }: CardProps) {
  const id = useId()
  return (
    <section className="card" aria-labelledby={id}>
      <div className="card-header">
        <h2 id={id} className="card-title">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
