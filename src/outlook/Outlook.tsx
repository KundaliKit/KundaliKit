import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { maxBirthYear } from '../astro/birth.ts'
import type { Graha } from '../astro/gochara.ts'
import type { ChartPlacement, ChartPoint, HoroscopeReport } from '../astro/horoscope.ts'
import { MobileIcon } from '../mobile/MobileNavigation.tsx'
import {
  allLayers, calculateOutlook, outlookPlanets, sampleSky, type LifeArea, type OutlookOptions,
} from '../astro/outlook.ts'
import type { DateFormat, TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { terms, type Language } from '../shared/language.ts'
import type { Words } from './format.ts'
import MonthReading from './MonthReading.tsx'
import { outlookMessages } from './outlookLanguage.ts'
import PlanetTracks from './PlanetTracks.tsx'
import RashiMotion from './RashiMotion.tsx'
import SkyWheel from './SkyWheel.tsx'
import WhyPanel from './WhyPanel.tsx'
import YearMap from './YearMap.tsx'
import './outlook.css'

const monthCount = 12
const optionKeys = ['promise', 'period', 'transit', 'vedha', 'ashtakavarga'] as const
// The year first, then one month (with its sky and reasons inside), then the method.
const sections = ['year', 'month', 'sky', 'why', 'about'] as const
type Section = (typeof sections)[number]
const everySection = (open: boolean) => Object.fromEntries(sections.map(key => [key, open])) as Record<Section, boolean>

interface Props {
  report: HoroscopeReport
  language: Language
  locale: string
  dateFormat: DateFormat
  timeFormat: TimeFormat
  renderChart: (title: string, placements: ChartPlacement[], highlight?: ChartPoint) => ReactNode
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
  const id = useId()
  const [open, setOpen] = useState(() => everySection(true))
  const [jumpTo, setJumpTo] = useState<{ section: Section } | null>(null)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(0)
  const [area, setArea] = useState<LifeArea | null>(null)
  const [planet, setPlanet] = useState<Graha>('saturn')
  const [expert, setExpert] = useState(false)
  const [view, setView] = useState<'motion' | 'wheel' | 'chart'>('motion')
  const [options, setOptions] = useState<OutlookOptions>(allLayers)

  // Earlier pages let past months be checked against what happened, back to the birth month.
  const from = useMemo(() => {
    const start = firstMonth.add({ months: page * monthCount })
    return Temporal.PlainYearMonth.compare(start, born) < 0 ? born : start
  }, [born, firstMonth, page])
  const sky = useMemo(() => sampleSky(from, monthCount, timeZone, report.input.method), [from, timeZone, report])
  const outlook = useMemo(() => calculateOutlook(report, sky, options), [report, sky, options])

  // The sticky header is taller on phones and while an update notice shows, so measure it.
  const [headerHeight, setHeaderHeight] = useState<number>()
  useEffect(() => {
    const header = document.querySelector('.site-header')
    if (!header) return
    const observer = new ResizeObserver(() => setHeaderHeight(header.getBoundingClientRect().height))
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  // Runs after the section has opened, so the scroll lands on its final position.
  useEffect(() => {
    if (!jumpTo) return
    const button = document.getElementById(`${id}-${jumpTo.section}-toggle`)
    button?.focus({ preventScroll: true })
    button?.closest('section')?.scrollIntoView({ block: 'start' })
  }, [id, jumpTo])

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
  // Sky and Why sit inside the month section, so only the outer three decide what is visibly open.
  const anyOpen = open.year || open.month || open.about
  const toggle = (key: Section) => setOpen(value => ({ ...value, [key]: !value[key] }))
  // For choices that lead to the month or its reasons: open it, then move focus and view there.
  const goTo = (key: 'month' | 'sky' | 'why') => {
    setOpen(value => ({ ...value, month: true, [key]: true }))
    setJumpTo({ section: key })
  }
  const showArea = (key: LifeArea) => {
    setArea(key)
    goTo('why')
  }
  const turnPage = (step: number) => {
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
    onClick={() => setSelected(selected + step)}><MobileIcon name={step < 0 ? 'left' : 'right'} /></button>
  const titles: Record<Section, string> = { year: copy.yearMap, ...copy.sections }
  const section = (key: Section, children: ReactNode) => {
    const Heading = key === 'sky' || key === 'why' ? 'h5' : 'h4'
    return <section className="outlook-section" aria-labelledby={`${id}-${key}-toggle`}>
      <Heading className="outlook-section-title"><button type="button" id={`${id}-${key}-toggle`} aria-expanded={open[key]}
        aria-controls={`${id}-${key}`} onClick={() => toggle(key)}>{titles[key]}</button></Heading>
      <div id={`${id}-${key}`} className="outlook-section-body" hidden={!open[key]}>{children}</div>
    </section>
  }

  return <div className="outlook" style={headerHeight ? { '--outlook-top': `${headerHeight}px` } as CSSProperties : undefined}>
    <div className="outlook-head">
      <h3>{copy.title}</h3>
      <div className="outlook-controls">
        <button type="button" className="button secondary" onClick={() => { setView('motion'); goTo('sky') }}>
          <span aria-hidden="true">▷</span>{copy.motion}
        </button>
        <button type="button" className="button secondary" onClick={() => setOpen(everySection(!anyOpen))}>{anyOpen ? copy.collapseAll : copy.expandAll}</button>
        <div className="segments" role="group" aria-label={copy.detail}>
          <button type="button" aria-pressed={!expert} onClick={() => setExpert(false)}>{copy.simple}</button>
          <button type="button" aria-pressed={expert} onClick={() => setExpert(true)}>{copy.expert}</button>
        </div>
      </div>
    </div>
    {expert && <fieldset className="outlook-options">
      <legend>{copy.include}</legend>
      {optionKeys.map(key => <label key={key}>
        <input type="checkbox" checked={options[key]} onChange={event => setOptions(value => ({ ...value, [key]: event.target.checked }))} />
        {copy.options[key]}
      </label>)}
    </fieldset>}

    {section('year', <>
      <div className="outlook-range">
        <button type="button" className="button secondary" disabled={Temporal.PlainYearMonth.compare(from, born) <= 0} onClick={() => turnPage(-1)}><MobileIcon name="left" />{copy.previous}</button>
        <strong>{words.monthName(outlook.months[0].key, true)} – {words.monthName(outlook.months.at(-1)!.key, true)}</strong>
        <button type="button" className="button secondary" disabled={from.add({ months: 2 * monthCount - 1 }).year > maxBirthYear} onClick={() => turnPage(1)}>{copy.next}<MobileIcon name="right" /></button>
      </div>
      <p className="hint">{copy.yearHint}</p>
      <YearMap outlook={outlook} selected={selected} area={area} words={words} onSelect={(index, key) => {
        setSelected(index)
        setArea(key)
        goTo(key ? 'why' : 'month')
      }} />
      <h5>{copy.tracks}</h5>
      <p className="hint">{copy.tracksHint}</p>
      <PlanetTracks outlook={outlook} selected={selected} words={words} />
    </>)}

    {section('month', <>
      <div className="outlook-month-bar">
        {monthStep(-1)}
        <strong aria-live="polite">{words.monthName(month.key, true)}</strong>
        {monthStep(1)}
      </div>
      <MonthReading outlook={outlook} month={month} options={options} born={report.birth.instant}
        words={words} dateTime={dateTime} onArea={showArea} />

      {section('sky', <>
        <div className="segments outlook-sky-view" role="group" aria-label={copy.sky}>
          {(['motion', 'wheel', 'chart'] as const).map(key => <button type="button" key={key}
            aria-pressed={view === key} onClick={() => setView(key)}>{copy[key]}</button>)}
        </div>
        {view === 'motion' && open.month && open.sky && <RashiMotion key={month.key} month={month} report={report}
          language={language} locale={locale} timeFormat={timeFormat} words={words} renderChart={renderChart} />}
        {view === 'chart' && <div className="outlook-kundali">{renderChart(`${copy.transitChart} · ${words.monthName(month.key, true)}`, transitPlacements)}</div>}
        {view === 'wheel' && <>
          <SkyWheel outlook={outlook} month={month} planet={planet} onSelect={setPlanet} words={words} vedha={options.vedha} />
          <p className="hint">{copy.wheelHint} {copy.wheelKey}</p>
        </>}
      </>)}

      {section('why', <WhyPanel outlook={outlook} month={month} area={area} onArea={setArea} options={options} words={words} />)}
    </>)}

    {section('about', <>
      <ol className="outlook-layers">{copy.layers.map(([name, meaning]) => <li key={name}><strong>{name}</strong><span>{meaning}</span></li>)}</ol>
      <ul className="outlook-method">{copy.methodPoints.map(point => <li key={point}>{point}</li>)}</ul>
    </>)}
  </div>
}
