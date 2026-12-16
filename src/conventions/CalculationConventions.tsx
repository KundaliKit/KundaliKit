import { useEffect, useRef } from 'react'
import { messages, type Language } from '../shared/language.ts'
import CalculationAccuracy from './CalculationAccuracy.tsx'
import { conventionMessages, conventionSections, conventionSources } from './conventionLanguage.ts'

export default function CalculationConventions({ language, formatDigits }: { language: Language; formatDigits: (text: string) => string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const copy = messages[language]
  const conventions = conventionMessages[language]

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  return (
    <main className="shell calculation-page" id="calculations" aria-labelledby="calculation-title">
      <div className="intro">
        <div>
          <a className="settings-back" href="#"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m7-7-7 7 7 7" /></svg><span>{copy.backToCalculator}</span></a>
          <h1 id="calculation-title" ref={heading} tabIndex={-1}>{copy.calculationConventions}</h1>
          <p>{conventions.intro}</p>
        </div>
      </div>
      <div className="convention-sections">
        {conventionSections.map(([id, sources]) => {
          const { title, detail } = conventions.sections[id]
          return (
            <section key={id} aria-labelledby={`convention-${id}`}>
              <h2 id={`convention-${id}`}>{title}</h2>
              <p>{formatDigits(detail)}</p>
              {id === 'validation' && <CalculationAccuracy language={language} formatDigits={formatDigits} />}
              <ul>
                {sources.map(source => <li key={source}>
                  <a href={conventionSources[source]} target="_blank" rel="noopener noreferrer">
                    {formatDigits(conventions.sources[source])}<span className="visually-hidden"> ({conventions.opensInNewTab})</span>
                  </a>
                </li>)}
              </ul>
            </section>
          )
        })}
      </div>
    </main>
  )
}
