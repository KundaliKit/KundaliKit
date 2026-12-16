import type { Language } from '../shared/language.ts'
import { accuracyMessages, accuracySources, type AccuracySummary } from './accuracyLanguage.ts'
import { conventionMessages } from './conventionLanguage.ts'

declare const __CALCULATION_ACCURACY__: AccuracySummary

export default function CalculationAccuracy({ language, formatDigits }: { language: Language; formatDigits: (text: string) => string }) {
  const { rows, count, passed } = __CALCULATION_ACCURACY__
  const copy = accuracyMessages[language]
  const numbers = new Intl.NumberFormat(language, { numberingSystem: 'latn', maximumFractionDigits: 3 })
  const number = (value: number) => formatDigits(numbers.format(value))

  function measure(value: number, unit: AccuracySummary['rows'][number]['unit']) {
    if (unit === 'minutes') return `${number(Math.round(value * 600) / 10)} ${copy.seconds}`
    return `${number(value)}${unit === 'arcmin' ? '′' : '″'}`
  }

  return (
    <>
      <p>{copy.coverage(number(passed), number(count))}</p>
      <div className="table-wrap accuracy-table">
        <table aria-labelledby="convention-validation" aria-describedby="accuracy-note">
          <thead><tr>
            <th scope="col">{copy.check}</th>
            <th scope="col" className="numeric">{copy.measured}</th>
            <th scope="col" className="numeric">{copy.tolerance}</th>
          </tr></thead>
          <tbody>
            {rows.map(({ id, source, unit, count, maxError, tolerance }) => <tr key={id}>
              <th scope="row">
                {copy.benchmarks[id]}
                <small>
                  <a href={accuracySources[source]} target="_blank" rel="noopener noreferrer">
                    {copy.sources[source]}<span className="visually-hidden"> ({conventionMessages[language].opensInNewTab})</span>
                  </a>
                  {' · '}{number(count)} {copy.checks}
                </small>
              </th>
              <td className="numeric">{maxError === null ? copy.unavailable : measure(maxError, unit)}</td>
              <td className="numeric">{!tolerance ? copy.unavailable : tolerance.min === tolerance.max
                ? measure(tolerance.max, unit) : `${measure(tolerance.min, unit)}–${measure(tolerance.max, unit)}`}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p id="accuracy-note">{copy.note}</p>
    </>
  )
}
