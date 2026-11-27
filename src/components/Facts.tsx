import type { ReactNode } from 'react'

/** Label and value pairs, one to a row, so that they can be scanned. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="rows">
      {items.map(([label, value]) => (
        <div key={label} className="row">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
