import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { maxBirthYear } from '../astro/birth.ts'
import type { Graha } from '../astro/gochara.ts'
import type { ChartPlacement, HoroscopeReport } from '../astro/horoscope.ts'
import {
  allLayers, calculateOutlook, drivers, lifeAreas, outlookPlanets, sampleSky, type LifeArea, type OutlookOptions,
} from '../astro/outlook.ts'
import type { DateFormat, TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { terms, type Language } from '../shared/language.ts'
import { reasonText, scoreBand, type Words } from './format.ts'
import { outlookMessages } from './outlookLanguage.ts'
import { Pill } from './Parts.tsx'
import PlanetTracks from './PlanetTracks.tsx'
import SkyWheel from './SkyWheel.tsx'
import WhyTree from './WhyTree.tsx'
import YearMap from './YearMap.tsx'
import './outlook.css'

const monthCount = 12
const optionKeys = ['promise', 'period', 'transit', 'vedha', 'ashtakavarga'] as const

interface Props {
  report: HoroscopeReport
  language: Language
  locale: string
  dateFormat: DateFormat
  timeFormat: TimeFormat
  renderChart: (title: string, placements: ChartPlacement[]) => ReactNode
  /** The month to open on, as YYYY-MM. Defaults to the current month at the birthplace. */
  initialMonth?: string
}

export default function Outlook({ report, language, locale, dateFormat, timeFormat, renderChart, initialMonth }: Props) {
  const copy = outlookMessages[language]
  const { timeZone } = report.birth
  const born = useMemo(() => Temporal.PlainDate.from(report.input.date).toPlainYearMonth(), [report])
  const firstMonth = useMemo(() => {
    const current = initialMonth ? Temporal.PlainYearMonth.from(initialMonth) : Temporal.Now.plainDateISO(timeZone).toPlainYearMonth()
    return Temporal.PlainYearMonth.compare(current, born) < 0 ? born : current
  }, [born, timeZone, initialMonth])
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(0)
  const [area, setArea] = useState<LifeArea | null>(null)
  const [planet, setPlanet] = useState<Graha>('saturn')
  const [expert, setExpert] = useState(false)
  const [kundali, setKundali] = useState(false)
  const [playing, setPlaying] = useState(false)
  // Null keeps the tree's own default: the Dasha and transit layers open.
  const [treeOpen, setTreeOpen] = useState<boolean | null>(null)
  const [options, setOptions] = useState<OutlookOptions>(allLayers)

  // Earlier pages let past months be checked against what happened, back to the birth month.
  const from = useMemo(() => {
    const start = firstMonth.add({ months: page * monthCount })
    return Temporal.PlainYearMonth.compare(start, born) < 0 ? born : start
  }, [born, firstMonth, page])
  const sky = useMemo(() => sampleSky(from, monthCount, timeZone, report.input.method), [from, timeZone, report])
  const outlook = useMemo(() => calculateOutlook(report, sky, options), [report, sky, options])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setSelected(index => (index + 1) % monthCount), 1100)
    return () => window.clearInterval(timer)
  }, [playing])

  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const zoned = (value: Date) => Temporal.Instant.fromEpochMilliseconds(value.getTime()).toZonedDateTimeISO(timeZone)
  const words: Words = {
    copy, expert, words: terms[language],
    number: value => number.format(value),
    list: values => values.map(value => number.format(value)).join(', '),
    date: value => formatDateParts(zoned(value), dateFormat, locale),
    monthName: (key, long = false) => {
      const [year, month] = key.split('-').map(Number)
      return new Intl.DateTimeFormat(locale, { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit', timeZone: 'UTC' })
        .format(Date.UTC(year, month - 1, 15))
    },
  }
  const month = outlook.months[selected]
  const dateTime = (value: Date) => `${words.date(value)} ${formatClockTime(zoned(value).toPlainTime(), locale, timeFormat)}`
  const overall = scoreBand(month.overall.total)
  const ranked = lifeAreas.map(key => ({ key, band: scoreBand(month.areas[key].total), value: month.areas[key].total }))
    .sort((a, b) => b.value - a.value)
  const favourable = ranked.filter(item => item.band > 0)
  const careful = ranked.filter(item => item.band < 0).reverse()
  const steady = ranked.filter(item => item.band === 0)
  const driving = drivers(outlook.natal, month, area ?? undefined, options).filter(driver => Math.abs(driver.push) > 0.005).slice(0, 4)
  // Only what happens after this month's reading: anything earlier is already in the score.
  const readAt = Math.max(month.asOf.getTime(), report.birth.instant.getTime())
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
  const select = (index: number, key: LifeArea | null) => {
    setPlaying(false)
    setSelected(index)
    setArea(key)
  }
  const turnPage = (step: number) => {
    setPlaying(false)
    setSelected(0)
    setPage(value => value + step)
  }
  const transitPlacements: ChartPlacement[] = [
    { id: 'ascendant', cell: outlook.ascendantSign },
    ...month.sky.filter(({ id }) => outlookPlanets.includes(id)).map(({ id, sign }) => ({ id, cell: sign })),
  ]

  const monthStep = (step: -1 | 1) => <button type="button" className="outlook-step"
    aria-label={step < 0 ? copy.previousMonth : copy.nextMonth}
    disabled={step < 0 ? selected === 0 : selected === monthCount - 1}
    onClick={() => select(selected + step, area)}>{step < 0 ? '‹' : '›'}</button>

  const areaList = (title: string, items: typeof ranked, advice: 0 | 1) => <div>
    <h4>{title}</h4>
    {items.length ? <ul>{items.map(item => <li key={item.key}>
      <button type="button" onClick={() => setArea(item.key)} aria-pressed={area === item.key}>{copy.areas[item.key]}</button>
      <span>{copy.advice[item.key][advice]}</span>
    </li>)}</ul> : <p className="hint">{copy.none}</p>}
  </div>

  return <div className="outlook">
    <div className="outlook-head">
      <h3>{copy.title}</h3>
      <div className="segments" role="group" aria-label={copy.detail}>
        <button type="button" aria-pressed={!expert} onClick={() => setExpert(false)}>{copy.simple}</button>
        <button type="button" aria-pressed={expert} onClick={() => setExpert(true)}>{copy.expert}</button>
      </div>
    </div>
    <ol className="outlook-layers">{copy.layers.map(([name, meaning]) => <li key={name}><strong>{name}</strong><span>{meaning}</span></li>)}</ol>
    {expert && <fieldset className="outlook-options">
      <legend>{copy.include}</legend>
      {optionKeys.map(key => <label key={key}>
        <input type="checkbox" checked={options[key]} onChange={event => setOptions(value => ({ ...value, [key]: event.target.checked }))} />
        {copy.options[key]}
      </label>)}
    </fieldset>}

    <div className="outlook-group">
      <h3>{copy.wholeYear}</h3>
      <p>{copy.wholeYearHint}</p>
    </div>
    <div className="outlook-range">
      <button type="button" className="button secondary" disabled={Temporal.PlainYearMonth.compare(from, born) <= 0} onClick={() => turnPage(-1)}>‹ {copy.previous}</button>
      <strong>{words.monthName(outlook.months[0].key, true)} – {words.monthName(outlook.months.at(-1)!.key, true)}</strong>
      <button type="button" className="button secondary" disabled={from.add({ months: 2 * monthCount - 1 }).year > maxBirthYear} onClick={() => turnPage(1)}>{copy.next} ›</button>
    </div>
    <h4>{copy.yearMap}</h4>
    <p className="hint">{copy.yearHint}</p>
    <YearMap outlook={outlook} selected={selected} area={area} onSelect={select} words={words} />

    <h4>{copy.tracks}</h4>
    <p className="hint">{copy.tracksHint}</p>
    <PlanetTracks outlook={outlook} selected={selected} words={words} />

    <div className="outlook-group">
      <h3>{copy.oneMonth}: {words.monthName(month.key, true)}</h3>
      <p>{copy.oneMonthHint}</p>
    </div>
    <section className={`outlook-reading band${overall}`}>
      {/* Only the verdict is announced, and not while the year is playing. */}
      <div aria-live={playing ? 'off' : 'polite'}>
        <div className="outlook-month-nav">
          {monthStep(-1)}
          <h3>{words.monthName(month.key, true)}</h3>
          {monthStep(1)}
        </div>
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
      <h4>{copy.driving}{area && `: ${copy.areas[area]}`}</h4>
      <ul className="outlook-drivers">{driving.map(driver => {
        const period = driver.level
          ? month.periods.find(item => item.level === driver.level && item.id === driver.id && item.parent === driver.parent)! : null
        const relation = period?.reasons.filter(item => item.code === 'relation') ?? []
        // Overall averages every area, so their reasons stand behind it too.
        const candidates = !period ? month.transits.find(item => item.id === driver.id)!.reasons
          : area ? [...period.areas[area].reasons, ...relation, ...period.reasons]
            : [...relation, ...period.reasons, ...lifeAreas.flatMap(key => period.areas[key].reasons)]
        // Show a reason that points the same way as the result.
        const reason = candidates.find(item => item.effect === Math.sign(driver.push)) ?? candidates[0]
        return <li key={`${driver.level ?? 'transit'}-${driver.parent}-${driver.id}`} data-effect={Math.sign(driver.push)}>
          <span className="outlook-effect"><span aria-hidden="true">{driver.push > 0 ? '▲' : '▼'}</span> {driver.push > 0 ? copy.helps : copy.holds}</span>
          <strong>{words.words.planets[driver.id]}{driver.level && ` (${copy.levels[driver.level]})`}</strong>
          <span>{reasonText(reason, words)}</span>
        </li>
      })}</ul>
      {month.chandrashtama.length > 0 && <>
        <h4>{copy.chandra}</h4>
        <ul className="outlook-days">{month.chandrashtama.map(({ start, end }) => (
          <li key={start.getTime()}><span>{dateTime(start)}</span> – <span>{dateTime(end)}</span></li>
        ))}</ul>
        <p className="hint">{copy.chandraHint}</p>
      </>}
      {changes.length > 0 && <>
        <h4>{copy.changes}</h4>
        <ul className="outlook-changes">{changes.map(({ at, text }) => (
          <li key={`${at.getTime()}-${text}`}>{dateTime(at)}: {text}</li>
        ))}</ul>
      </>}
      {expert && month.doubleTransit.length > 0 && <p className="hint">✦ {copy.doubleTransit(words.list(month.doubleTransit))}</p>}
    </section>

    <div className="outlook-head">
      <h4>{copy.sky}</h4>
      <div className="segments" role="group" aria-label={copy.sky}>
        <button type="button" aria-pressed={!kundali} onClick={() => setKundali(false)}>{copy.wheel}</button>
        <button type="button" aria-pressed={kundali} onClick={() => setKundali(true)}>{copy.chart}</button>
      </div>
    </div>
    {!kundali && <p className="hint">{copy.wheelHint} {copy.wheelKey}</p>}
    <div className="outlook-stepper">
      {monthStep(-1)}
      <strong>{words.monthName(month.key, true)}</strong>
      {monthStep(1)}
      <button type="button" className="button secondary" aria-pressed={playing} onClick={() => setPlaying(value => !value)}>
        {playing ? copy.pause : copy.play}
      </button>
    </div>
    {kundali ? <div className="outlook-kundali">{renderChart(`${copy.transitChart} · ${words.monthName(month.key, true)}`, transitPlacements)}</div>
      : <SkyWheel outlook={outlook} month={month} planet={planet} onSelect={setPlanet} words={words} announce={!playing} vedha={options.vedha} />}

    <h4>{copy.why}</h4>
    <div className="outlook-area-picker">
      <label>{copy.whyFor} <select value={area ?? ''} onChange={event => setArea((event.target.value || null) as LifeArea | null)}>
        <option value="">{copy.overall}</option>
        {lifeAreas.map(key => <option key={key} value={key}>{copy.areas[key]}</option>)}
      </select></label>
      <button type="button" className="button secondary" onClick={() => setTreeOpen(value => value !== true)}>
        {treeOpen ? copy.collapseAll : copy.expandAll}
      </button>
    </div>
    <WhyTree key={String(treeOpen)} outlook={outlook} month={month} area={area} options={options} words={words} open={treeOpen} />

    <div className="outlook-method">
      <h3>{copy.method}</h3>
      <ul>{copy.methodPoints.map(point => <li key={point}>{point}</li>)}</ul>
    </div>
  </div>
}
