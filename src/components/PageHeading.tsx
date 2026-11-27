import { useEffect, useRef } from 'react'

interface PageHeadingProps {
  title: string
  eyebrow?: string
}

/** The page's main heading. Focus starts here so each new screen is announced. */
export function PageHeading({ title, eyebrow }: PageHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = `${title} - Picnic journey permit (pilot)`
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [title])

  return (
    <header className="mb-5">
      {eyebrow !== undefined && <p className="text-sm font-medium text-slate-600">{eyebrow}</p>}
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {title}
      </h1>
    </header>
  )
}
