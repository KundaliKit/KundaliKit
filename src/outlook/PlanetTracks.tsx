import { outlookPlanets, type Outlook } from '../astro/outlook.ts'
import { bandSymbol, factorBand, type Words } from './format.ts'

/** One lane per planet showing how it is read on the 1st of each month, across the whole year. */
export default function PlanetTracks({ outlook, selected, words }: { outlook: Outlook; selected: number; words: Words }) {
  const { copy, number } = words
  const { months } = outlook
  const column = 100 / months.length

  return <div className="outlook-scroll" tabIndex={0} role="region" aria-label={copy.tracks}>
    <div className="outlook-tracks">
      <div className="outlook-track outlook-track-months" aria-hidden="true">
        <span />
        <div>{months.map((month, index) => <span key={month.key} data-column={index === selected || undefined}
          style={{ left: `${index * column}%`, width: `${column}%` }}>
          {words.monthName(month.key)}
        </span>)}</div>
      </div>
      {outlookPlanets.map(planet => {
        // Join neighbouring months that read the same.
        const runs: { from: number; count: number; sign: number; house: number; band: ReturnType<typeof factorBand>; retrograde: boolean }[] = []
        months.forEach((month, index) => {
          const factor = month.transits.find(item => item.id === planet)!
          const band = factorBand(factor.value)
          const retrograde = factor.reasons.some(reason => reason.code === 'retrograde')
          const last = runs.at(-1)
          if (last && last.sign === factor.sign && last.band === band && last.retrograde === retrograde) last.count += 1
          else runs.push({ from: index, count: 1, sign: factor.sign, house: factor.houseFromMoon, band, retrograde })
        })
        return <div className="outlook-track" key={planet}>
          <span>{words.words.planets[planet]}</span>
          <ul>{runs.map(run => {
            const span = [...new Set([run.from, run.from + run.count - 1])].map(index => words.monthName(months[index].key)).join(' – ')
            const label = `${words.words.signs[run.sign]}, ${copy.fromMoon(run.house, number)}, ${span}: ${copy.bands[run.band + 2]}`
            return <li key={run.from} title={label} style={{ left: `${run.from * column}%`, width: `${run.count * column}%` }}
              className={`band${run.band}${run.retrograde ? ' retrograde' : ''}`}>
              <span aria-hidden="true"><i>{bandSymbol(run.band)}</i>{number(run.house)}</span>
              <span className="visually-hidden">{label}</span>
            </li>
          })}</ul>
        </div>
      })}
    </div>
  </div>
}
