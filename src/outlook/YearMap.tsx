import { areaRules, lifeAreas, periodLevels, type LifeArea, type Outlook, type OutlookMonth } from '../astro/outlook.ts'
import { bandSymbol, monthScale, points, scoreBand, type Words } from './format.ts'

interface Props {
  outlook: Outlook
  selected: number
  area: LifeArea | null
  onSelect: (month: number, area: LifeArea | null) => void
  words: Words
}

/** Life areas against months, with the running Dasha periods drawn to the same time scale. */
export default function YearMap({ outlook, selected, area, onSelect, words }: Props) {
  const { copy } = words
  const { months } = outlook
  const percent = monthScale(months)

  const cell = (month: OutlookMonth, index: number, key: LifeArea | null) => {
    const value = (key ? month.areas[key] : month.overall).total
    const band = scoreBand(value)
    const activated = key && Object.entries(areaRules[key].houses)
      .some(([house, weight]) => weight === 1 && month.doubleTransit.includes(Number(house)))
    const label = `${key ? copy.areas[key] : copy.overall}, ${words.monthName(month.key, true)}: ${copy.bands[band + 2]}`
    return <td key={month.key}>
      <button type="button" className={`outlook-cell band${band}`} aria-label={label} title={label}
        aria-pressed={selected === index && area === key} data-column={selected === index || undefined}
        onClick={() => onSelect(index, key)}>
        <span aria-hidden="true">{bandSymbol(band)}</span>
        {words.expert && <small aria-hidden="true">{points(value, words)}</small>}
        {activated && <span aria-hidden="true" className="outlook-star">✦</span>}
      </button>
    </td>
  }

  return <>
    <div className="outlook-scroll" tabIndex={0} role="region" aria-label={copy.yearMap} onFocus={event => {
      // Browsers leave a focused month where it is, even under the row names; this honours the scroll padding.
      if (event.target !== event.currentTarget && event.target.matches(':focus-visible')) event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }}>
      <table className="outlook-map">
        <thead>
          <tr><td />{months.map((month, index) => <th key={month.key} scope="col">
            <button type="button" aria-pressed={selected === index} onClick={() => onSelect(index, null)}>
              {words.monthName(month.key)}
            </button>
          </th>)}</tr>
        </thead>
        <tbody>
          {periodLevels.filter(level => words.expert || level !== 'pratyantar').map(level => (
            <tr key={level} className="outlook-ribbon-row">
              <th scope="row">{copy.levels[level]}</th>
              <td colSpan={months.length}><div className="outlook-ribbon">
                {outlook.periods.filter(period => period.level === level && percent(period.end.getTime()) > percent(period.start.getTime())).map(period => {
                  const left = percent(period.start.getTime())
                  const width = percent(period.end.getTime()) - left
                  const label = `${words.words.planets[period.lord]}: ${words.date(period.start)} – ${words.date(period.end)}`
                  return <span key={period.start.getTime()} style={{ left: `${left}%`, width: `${width}%` }} title={label}>
                    {width > 7 ? words.words.planets[period.lord] : width > 3 ? words.words.planetShort[period.lord] : ''}
                    <span className="visually-hidden">{label}</span>
                  </span>
                })}
              </div></td>
            </tr>
          ))}
          <tr className="outlook-overall"><th scope="row">{copy.overall}</th>{months.map((month, index) => cell(month, index, null))}</tr>
          {lifeAreas.map(key => <tr key={key}>
            <th scope="row">{copy.areas[key]}</th>
            {months.map((month, index) => cell(month, index, key))}
          </tr>)}
        </tbody>
      </table>
    </div>
    <ul className="outlook-legend">
      {([2, 1, 0, -1, -2] as const).map(band => <li key={band}>
        <span className={`outlook-swatch band${band}`} aria-hidden="true">{bandSymbol(band)}</span>{copy.bands[band + 2]}
      </li>)}
      <li><span aria-hidden="true">✦</span>{copy.starKey}</li>
    </ul>
  </>
}
