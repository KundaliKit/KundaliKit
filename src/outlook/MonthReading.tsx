import { lifeAreas, type LifeArea, type Outlook, type OutlookMonth, type OutlookOptions } from '../astro/outlook.ts'
import { scoreBand, type Words } from './format.ts'
import { Pill } from './Parts.tsx'

interface Props {
  outlook: Outlook
  month: OutlookMonth
  options: OutlookOptions
  born: Date
  words: Words
  dateTime: (value: Date) => string
  /** Opens the reasons behind one life area. */
  onArea: (area: LifeArea) => void
}

/** One month in plain words: the verdict, what it suits, and the dates to know. */
export default function MonthReading({ outlook, month, options, born, words, dateTime, onArea }: Props) {
  const { copy } = words
  const overall = scoreBand(month.overall.total)
  const ranked = lifeAreas.map(key => ({ key, band: scoreBand(month.areas[key].total), value: month.areas[key].total }))
    .sort((a, b) => b.value - a.value)
  const favourable = ranked.filter(item => item.band > 0)
  const careful = ranked.filter(item => item.band < 0).reverse()
  const steady = ranked.filter(item => item.band === 0)
  // Only what happens after this month's reading: anything earlier is already in the score.
  const readAt = Math.max(month.asOf.getTime(), born.getTime())
  const changes = [
    ...month.transits.flatMap(factor => factor.segments.slice(1).map(segment => ({
      at: segment.start, text: copy.enters(words.words.planets[factor.id], words.words.signs[segment.sign]),
    }))),
    ...outlook.periods.filter(period => period.start.getTime() > readAt && period.start <= month.until).map(period => ({
      at: period.start, text: copy.periodStarts(copy.levels[period.level], words.words.planets[period.lord]),
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())
  const signals = [options.period ? month.overall.period : null, options.transit ? month.overall.transit : null]
  const disagree = signals[0] !== null && signals[1] !== null && scoreBand(signals[0]) * scoreBand(signals[1]) < 0

  const areaList = (title: string, items: typeof ranked, advice: 0 | 1) => <div>
    <h5>{title}</h5>
    {items.length ? <ul>{items.map(item => <li key={item.key}>
      <button type="button" onClick={() => onArea(item.key)}>{copy.areas[item.key]}</button>
      <span>{copy.advice[item.key][advice]}</span>
    </li>)}</ul> : <p className="hint">{copy.none}</p>}
  </div>

  return <section className={`outlook-reading band${overall}`}>
    <div aria-live="polite">
      <p className="outlook-headline">{copy.headlines[overall + 2]}</p>
      <p><Pill band={overall} words={words} /></p>
    </div>
    <p className="hint">{copy.asOf(words.date(month.asOf))}</p>
    {disagree && <p className="outlook-flag">{copy.disagree}</p>}
    {month.periods.length === 0 && <p className="outlook-flag">{copy.noDasha}</p>}
    {month.sadeSati && <p className="outlook-flag">{copy.sadeSati(words.number(month.sadeSati))}</p>}
    <div className="outlook-advice">
      {areaList(copy.goodFor, favourable, 0)}
      {areaList(copy.careFor, careful, 1)}
    </div>
    {steady.length > 0 && <p className="outlook-steady"><strong>{copy.steady}:</strong> {steady.map(item => copy.areas[item.key]).join(', ')}</p>}
    {month.chandrashtama.length > 0 && <>
      <h5>{copy.chandra}</h5>
      <ul className="outlook-days">{month.chandrashtama.map(({ start, end }) => (
        <li key={start.getTime()}><span>{dateTime(start)}</span> – <span>{dateTime(end)}</span></li>
      ))}</ul>
      <p className="hint">{copy.chandraHint}</p>
    </>}
    {changes.length > 0 && <>
      <h5>{copy.changes}</h5>
      <ul className="outlook-changes">{changes.map(({ at, text }) => (
        <li key={`${at.getTime()}-${text}`}>{dateTime(at)}: {text}</li>
      ))}</ul>
    </>}
    {words.expert && month.doubleTransit.length > 0 && <p className="hint">✦ {copy.doubleTransit(words.list(month.doubleTransit))}</p>}
  </section>
}
