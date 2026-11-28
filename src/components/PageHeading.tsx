import { useEffect, useRef, type ReactNode } from 'react'

interface PageHeadingProps {
  title: string
  eyebrow?: string
  description?: ReactNode
  action?: ReactNode
}

/** The page's main heading. Focus starts here so each new screen is announced. */
export function PageHeading({ title, eyebrow, description, action }: PageHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = `${title} - Picnic journey permit (pilot)`
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [title])

  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow !== undefined && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 ref={heading} tabIndex={-1} className="outline-none">
          {title}
        </h1>
        {description !== undefined && <p className="lede mt-2">{description}</p>}
      </div>
      {action !== undefined && <div className="shrink-0">{action}</div>}
    </header>
  )
}
