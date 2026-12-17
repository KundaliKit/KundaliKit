import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  description?: ReactNode
  children: ReactNode
  className?: string
  id?: string
  hidden?: boolean
}

export default function AppPage({ title, description, children, className, id, hidden = false }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!hidden) heading.current?.focus({ preventScroll: true })
  }, [hidden])

  return <main className={`shell app-page${className ? ' ' + className : ''}`} id={id}
    aria-labelledby={titleId} hidden={hidden}>
    <header className="page-heading">
      <h1 id={titleId} ref={heading} tabIndex={-1}>{title}</h1>
      {description && <p>{description}</p>}
    </header>
    {children}
  </main>
}
