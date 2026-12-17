import { messages, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import CalculationAccuracy from './CalculationAccuracy.tsx'
import { conventionMessages, conventionSections, conventionSources } from './conventionLanguage.ts'

export default function CalculationConventions({ language, formatDigits }: { language: Language; formatDigits: (text: string) => string }) {
  const copy = messages[language]
  const conventions = conventionMessages[language]

  return (
    <AppPage title={copy.calculationConventions} description={conventions.intro} className="calculation-page" id="calculations">
      <div className="convention-sections">
        {conventionSections.map(([id, sources]) => {
          const { title, detail } = conventions.sections[id]
          return (
            <section className="panel panel-content" key={id} aria-labelledby={`convention-${id}`}>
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
    </AppPage>
  )
}
