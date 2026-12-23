import { Temporal } from '@js-temporal/polyfill'
import { lazy, Suspense, useId, useMemo, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { dashaYearDays, type DashaPeriod } from '../astro/dasha.ts'
import { calculateDailyPanchanga, calculatePanchangaMoment } from '../astro/panchanga-moment.ts'
import DailyPanchangaCard from '../mobile/DailyPanchangaCard.tsx'
import DailyPanchangaTimeline from '../mobile/DailyPanchangaTimeline.tsx'
import { MobileIcon } from '../mobile/MobileNavigation.tsx'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { dateFormatPattern, formatDateParts } from '../shared/dateFormat.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { localizeDigits } from '../shared/digits.ts'
import { formatCivilTime } from '../shared/horizonTime.ts'
import { chartDegreeWithinSign, longitudeWithinSign, northChartHouses, northChartSigns } from './northChart.ts'
import { birthFacts } from './birthFacts.tsx'
import { bhavaPlacementsBySign, houseInSignCell } from './bhavaChart.ts'
import type { ChartPlacement, DivisionalChart, ReportData } from '../astro/horoscope.ts'
import { messages, terms, type HoroscopeTerms, type Language } from '../shared/language.ts'
import type { ChartStyle, DateFormat, Digits, TimeFormat } from '../settings/settings.ts'

const chartCells = [11, 0, 1, 2, 10, null, null, 3, 9, null, null, 4, 8, 7, 6, 5]
// Rectangles within the houses of the 400 by 400 chart.
const northBoxes = [
  [138, 64, 124, 72], [50, 4, 100, 44], [4, 60, 54, 80], [38, 164, 124, 72],
  [4, 260, 54, 80], [50, 352, 100, 44], [138, 264, 124, 72], [250, 352, 100, 44],
  [342, 260, 54, 80], [238, 164, 124, 72], [342, 60, 54, 80], [250, 4, 100, 44],
] as const
const SkyExplorer = lazy(() => import('../sky/SkyExplorer.tsx'))
const Outlook = lazy(() => import('../outlook/Outlook.tsx'))
const sections = ['summary', 'charts', 'tables', 'strengths', 'periods', 'outlook', 'explorer'] as const
type ReportSection = (typeof sections)[number]

interface ChartProps {
  title?: string
  note?: string
  division?: DivisionalChart['division']
  placements: ChartPlacement[]
  labels: string[]
  shortLabels?: string[]
  words: HoroscopeTerms
  degrees?: Partial<Record<ChartPlacement['id'], string>>
  style: ChartStyle
  formatNumber: (value: number) => string
  houseLabel: string
  /** Name each South Indian sign cell by its house from the Lagna, as in the Bhava Chalit chart. */
  houseNumbers?: boolean
}

interface DataTableProps {
  title: string
  headings: ReactNode[]
  rows: ReactNode[][]
  footer?: ReactNode[]
  numeric?: number[]
}

interface ReportProps {
  report: ReportData
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
  chartStyle: ChartStyle
  reportRef: Ref<HTMLElement>
}

type Fact = [label: string, value: ReactNode]

function NorthChartOutline() {
  return <svg viewBox="0 0 400 400" aria-hidden="true">
    <rect x="1" y="1" width="398" height="398" className="north-chart-background" />
    <path className="north-chart-lines" d="M0 0L400 400M400 0L0 400M200 0L400 200L200 400L0 200Z" />
  </svg>
}

function Chart({ title, note, division, placements, labels, shortLabels, words, degrees, style, formatNumber, houseLabel, houseNumbers = false }: ChartProps) {
  const ascendant = placements.find(({ id }) => id === 'ascendant')?.cell
  if (style === 'north' && ascendant !== undefined) {
    const houses = northChartHouses(placements)
    const description = houses.map(({ house, cell, placements: points }) =>
      `${houseLabel} ${formatNumber(house)}${houseNumbers ? '' : `, ${labels[cell]}`}: ${points.map(({ id }) => `${words.planets[id]}${degrees?.[id] ? ` ${degrees[id]}` : ''}`).join(', ')}`).join('; ')
    return <figure className="chart" data-division={division}>
      {title && <figcaption>{title}</figcaption>}
      <div className="north-chart" role="img" aria-label={description}>
        <NorthChartOutline />
        {houses.map(({ house, cell, placements: points }, index) => {
          const [x, y, boxWidth, boxHeight] = northBoxes[index]
          // In a side triangle, one planet can use a wider, shorter area around the center.
          const extraWidth = boxWidth < 100 && points.length === 1 ? 10 : 0
          const width = boxWidth + extraWidth
          const height = boxHeight - extraWidth * 2
          const columns = boxWidth < 100 || (degrees && boxWidth > 100 && points.length <= 3)
            ? 1 : Math.min(degrees ? 2 : 3, Math.max(1, Math.ceil(points.length / 2)))
          const stackedDegrees = degrees !== undefined && (width < 100 || columns > 1)
          const lines = Math.max(1, Math.ceil(points.length / columns)) * (stackedDegrees ? 2 : 1)
          // Match the South Indian chart's type size, with room for dense houses and stacked degrees.
          const lineWidthEm = stackedDegrees ? 3.8 : degrees ? 5.6 : 2.5
          const fontSize = `min(var(--chart-planet-size), ${width / (4 * columns * lineWidthEm)}cqw, calc((${height / 4}cqw - var(--chart-sign-size)) / ${lines * 1.05}))`
          return <div key={house} className="north-house" aria-hidden="true"
            style={{ left: `${(x > 200 ? x - extraWidth : x) / 4}%`, top: `${(y + extraWidth) / 4}%`, width: `${width / 4}%`, height: `${height / 4}%` }}>
            <span className="north-sign">{formatNumber(cell + 1)}</span>
            <span className={`north-planets${stackedDegrees ? ' stacked-degrees' : ''}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, fontSize }}>
              {points.map(({ id }) => <abbr key={id} title={`${words.planets[id]}${degrees?.[id] ? ` · ${degrees[id]}` : ''}`}>
                {words.planetShort[id]}{degrees?.[id] && <span>{stackedDegrees ? '' : ' '}{degrees[id]}</span>}
              </abbr>)}
            </span>
          </div>
        })}
      </div>
      {note && <p className="chart-note">{note}</p>}
    </figure>
  }
  return (
    <figure className="chart" data-division={division}>
      {title && <figcaption>{title}</figcaption>}
      <div className="chart-grid">
        {chartCells.map((cell, index) => {
          if (cell === null) return null
          const house = houseNumbers && ascendant !== undefined ? `${houseLabel} ${formatNumber(houseInSignCell(cell, ascendant))}` : null
          return (
            <div key={cell} className={`chart-cell${cell === ascendant ? ' rising' : ''}`}
              style={{ gridRow: Math.floor(index / 4) + 1, gridColumn: index % 4 + 1 }}>
              <span className="chart-sign" title={house ?? labels[cell]}>
                {house ? house : shortLabels ? <>
                  <span className="chart-sign-full">{labels[cell]}</span>
                  <span className="chart-sign-short" aria-label={labels[cell]}>{shortLabels[cell]}</span>
                </> : labels[cell]}
              </span>
              <span className="chart-planets">{placements.filter((placement) => placement.cell === cell).map(({ id }) => (
                <abbr key={id} title={`${words.planets[id]}${degrees?.[id] ? ` · ${degrees[id]}` : ''}`} aria-label={`${words.planets[id]}${degrees?.[id] ? ` ${degrees[id]}` : ''}`}>{words.planetShort[id]}{degrees?.[id] && ` ${degrees[id]}`}</abbr>
              ))}</span>
            </div>
          )
        })}
        <span className="chart-center" aria-hidden="true"><span>✦</span></span>
      </div>
      {note && <p className="chart-note">{note}</p>}
    </figure>
  )
}

function AshtakavargaChart({ title, scores, ascendant, words, style, formatNumber, totalLabel }: {
  title: string
  scores: number[]
  ascendant: number
  words: HoroscopeTerms
  style: ChartStyle
  formatNumber: (value: number) => string
  totalLabel: string
}) {
  const total = `${totalLabel} ${formatNumber(scores.reduce((sum, score) => sum + score, 0))}`
  const north = style === 'north'
  const signs = north ? northChartSigns(ascendant) : chartCells.filter(cell => cell !== null)
  const description = signs.map(sign => `${words.signs[sign]} ${formatNumber(scores[sign])}`).join(', ')
  return <figure className="chart score-chart">
    <figcaption>{title}{north && <span>{total}</span>}</figcaption>
    {north ? <div className="north-chart" role="img" aria-label={description}>
      <NorthChartOutline />
      {signs.map((sign, house) => {
        const [x, y, width, height] = northBoxes[house]
        return <div key={sign} className="north-house" aria-hidden="true"
          style={{ left: `${x / 4}%`, top: `${y / 4}%`, width: `${width / 4}%`, height: `${height / 4}%` }}>
          <span className="north-sign" title={words.signs[sign]}>{formatNumber(sign + 1)}</span>
          <span className="chart-score">{formatNumber(scores[sign])}</span>
        </div>
      })}
    </div> : <div className="chart-grid" role="img" aria-label={`${total}. ${description}`}>
      {chartCells.map((sign, index) => sign !== null && <div key={sign} aria-hidden="true"
        className={`chart-cell${sign === ascendant ? ' rising' : ''}`}
        style={{ gridRow: Math.floor(index / 4) + 1, gridColumn: index % 4 + 1 }}>
        <span className="chart-sign" title={words.signs[sign]}>{words.signShort[sign]}</span>
        <span className="chart-score">{formatNumber(scores[sign])}</span>
      </div>)}
      <div className="chart-center score-chart-total" aria-hidden="true">{total}</div>
    </div>}
  </figure>
}

function DataTable({ title, headings, rows, footer, numeric = [] }: DataTableProps) {
  const alignment = (column: number) => numeric.includes(column) ? 'numeric' : undefined
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={title}>
      <table aria-label={title}>
        <thead><tr>{headings.map((heading, index) => <th key={index} scope="col" className={alignment(index)}>{heading}</th>)}</tr></thead>
        <tbody>{rows.map(([first, ...cells], index) => (
          <tr key={index}><th scope="row">{first}</th>{cells.map((cell, column) => <td key={column} className={alignment(column + 1)}>{cell}</td>)}</tr>
        ))}</tbody>
        {footer && <tfoot><tr><th scope="row">{footer[0]}</th>{footer.slice(1).map((cell, index) => <td key={index} className={alignment(index + 1)}>{cell}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}

function DashaSchedule({ title, periods, language, visible, dateDisplay, dateTime }: {
  title: string; periods: readonly DashaPeriod[]; language: Language; visible: boolean
  dateDisplay: (value: Date) => ReactNode; dateTime: (value: Date, precision?: 'short' | 'medium') => string
}) {
  const [expanded, setExpanded] = useState<number | null>(0)
  const scheduleId = useId()
  const copy = messages[language]
  const { planets } = terms[language]
  return <div className="dasha-schedule" data-screen-hidden={!visible || undefined}>
    <h3>{title}</h3>
    <div className="dasha-list">
      {periods.map(({ lord, start, end, subperiods }, index) => {
        const panelId = `${scheduleId}-${index}`
        const open = expanded === index
        return <section className="dasha" key={start.getTime()}>
          <h4>
            <button className="dasha-toggle" type="button" aria-expanded={open} aria-controls={panelId}
              onClick={() => setExpanded(open ? null : index)}><span>{planets[lord]} {copy.mahadasha}</span>
              <small>{dateTime(start)} – {dateTime(end)}</small>
            </button>
            <span className="dasha-print-heading">{planets[lord]} <small>{dateTime(start, 'short')} – {dateTime(end, 'short')}</small></span>
          </h4>
          <div id={panelId} className="dasha-panel" data-collapsed={!open || undefined}>
            <DataTable title={`${planets[lord]} · ${copy.subperiod}`} headings={[copy.subperiod, copy.from, copy.until]}
              rows={subperiods.map(period => [planets[period.lord], dateDisplay(period.start), dateDisplay(period.end)])} />
          </div>
        </section>
      })}
    </div>
  </div>
}

function Facts({ entries, className = '', printEntries = [] }: { entries: Fact[]; className?: string; printEntries?: Fact[] }) {
  return <dl className={`facts${className ? ` ${className}` : ''}`}>{[...entries, ...printEntries].map(([label, value], index) => (
    <div key={label} className={index >= entries.length ? 'print-fact' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
  ))}</dl>
}

export default function Report({ report, language, digits, dateFormat, timeFormat, chartStyle, reportRef }: ReportProps) {
  const [section, setSection] = useState<ReportSection>('summary')
  const [showAshtottari, setShowAshtottari] = useState(false)
  const reportId = useId()
  const copy = messages[language]
  const words = terms[language]
  const birthWords = birthPanchangaWords[language]
  const sunriseCopy = birthWords.sunriseNote
  const { input, birth } = report
  const isHoroscope = report.mode === 'horoscope'
  const locale = `${language}-IN-u-nu-${digits}`
  const number = new Intl.NumberFormat(locale)
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const angle = (value: number) => `${decimal.format(value)}°`
  const date = Temporal.PlainDate.from(input.date)
  const localTime = Temporal.PlainTime.from(input.time)
  const atReportLocation = (value: Date) => Temporal.Instant.fromEpochMilliseconds(value.getTime()).toZonedDateTimeISO(birth.timeZone)
  const dateFormatNote = `${copy.dateFormat}: ${dateFormatPattern(dateFormat, locale)}`
  const dayDetails = useMemo(() => {
    if (report.mode !== 'panchanga') return null
    const location = { latitude: report.birth.latitude, longitude: report.birth.longitude }
    return {
      moment: calculatePanchangaMoment(report.birth.instant, report.input.method, Temporal.PlainDate.from(report.input.date).dayOfWeek % 7),
      day: calculateDailyPanchanga(Temporal.PlainDate.from(report.input.date), report.birth.timeZone, report.input.method, location),
      location,
    }
  }, [report])
  // A wall time that occurs twice when clocks go back carries its UTC offset.
  const dashaDate = (value: Date, precision: 'short' | 'medium' = 'medium') =>
    `${formatDateParts(atReportLocation(value), dateFormat, locale)} ${formatCivilTime(value.getTime(), birth.timeZone, locale, timeFormat, false, precision)}`
  const printDate = (value: Date) => formatDateParts(atReportLocation(value), dateFormat, locale)
  const dashaDateDisplay = (value: Date) => <><span className="screen-date">{dashaDate(value)}</span><span className="print-date">{printDate(value)}</span></>
  const active = (key: ReportSection) => `report-section${section === key ? '' : ' inactive'}`
  const reportSections = isHoroscope ? sections : ['summary', 'explorer'] as const
  const tabId = (key: ReportSection) => `${reportId}-${key}-tab`
  const panelProps = (key: ReportSection) => ({
    id: `${reportId}-${key}`, role: 'tabpanel', tabIndex: 0, 'aria-labelledby': tabId(key),
  })
  const title = isHoroscope ? input.name || copy.yourReport : copy.panchangaReport
  const [gender, father, mother, gotra]: [Fact, Fact, Fact, Fact] = [
    [copy.sex, input.sex ? copy[input.sex] : undefined], [copy.father, input.father], [copy.mother, input.mother], [copy.gotra, input.gotra],
  ]
  const filledFamily = [gender, father, mother, gotra].filter(([, value]) => value)
  const printFamily = [[gender], [], [], [father, mother, gotra]].map(entries => entries.filter(([, value]) => value))
  const familyDetails = isHoroscope && filledFamily.length > 0 && <><h3>{copy.familyDetails}</h3><Facts className="family-facts" entries={filledFamily} /></>

  const placements = isHoroscope ? [...report.positions, ...report.upagrahas] : []
  const degrees = Object.fromEntries(placements.map(({ id, longitude }) => [id, angle(chartDegreeWithinSign(longitude))]))
  // Draw the Bhava chart on the signs like the other charts, with the first house in the Lagna sign.
  const lagnaSign = placements.find(({ id }) => id === 'ascendant')?.sign ?? 0
  const bhavaChart = isHoroscope && <Chart title={copy.chartBhava} placements={bhavaPlacementsBySign(report.bhavaChart, lagnaSign)}
    labels={words.signs} words={words} degrees={degrees} style={chartStyle} formatNumber={number.format} houseLabel={copy.house} houseNumbers note={copy.chartBhavaNote} />

  function vargaChart({ division, placements }: DivisionalChart) {
    const sensitivity = report.mode === 'horoscope' && division === 9 ? report.navamsaTimeSensitivity : null
    const note = sensitivity ? birthWords.navamsaTimeSensitivity(
      number.format(sensitivity.minutes), words.signs[sensitivity.earlierSign], words.signs[sensitivity.laterSign],
    ) : undefined
    return <Chart key={division} title={`${words.vargas[division]} · D${number.format(division)}`} placements={placements}
      note={note}
      division={division} labels={words.signs} shortLabels={words.signShort} words={words} degrees={division === 1 ? degrees : undefined} style={chartStyle} formatNumber={number.format} houseLabel={copy.house} />
  }

  async function printReport() {
    if (input.name) await Promise.allSettled([
      document.fonts.load('400 12px "Noto Sans Kannada Variable"', input.name),
      document.fonts.load('400 12px "Noto Sans Devanagari Variable"', input.name),
    ])
    await document.fonts.ready
    const style = document.createElement('style')
    style.textContent = `@media print {
      @page { @top-left { content: ${JSON.stringify(input.name || '')}; } }
      .report-heading[data-has-name] { display: none; }
    }`
    document.head.append(style)
    const previousTitle = document.title
    const name = (input.name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, '').trim()
    const now = new Date()
    const two = (value: number) => String(value).padStart(2, '0')
    const timestamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`
    document.title = name ? `${name} - KundaliKit` : `KundaliKit - ${timestamp}`
    try { window.print() } finally { document.title = previousTitle; style.remove() }
  }

  function navigateSections(event: KeyboardEvent<HTMLDivElement>) {
    const index = reportSections.findIndex(key => key === section)
    const last = reportSections.length - 1
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? last
      : event.key === 'ArrowLeft' ? (index + last) % reportSections.length
        : event.key === 'ArrowRight' ? (index + 1) % reportSections.length : null
    if (nextIndex === null) return
    event.preventDefault()
    const next = reportSections[nextIndex]
    setSection(next)
    document.getElementById(tabId(next))?.focus()
  }

  return (
    <article className="panel report" data-digits={digits} ref={reportRef} tabIndex={-1}>
      <div className={isHoroscope ? 'report-first-page' : undefined}>
        <div className="report-heading" data-has-name={isHoroscope && input.name ? '' : undefined}>
          <div>
            <h2>{title}</h2>
            {!isHoroscope && <p>{formatDateParts(date, dateFormat, locale)} · {formatClockTime(localTime, locale, timeFormat, input.time.length > 5 ? 'medium' : 'short')}{input.place && ` · ${input.place}`}</p>}
            {!isHoroscope && <p className="report-date-format">{dateFormatNote}</p>}
          </div>
          {section !== 'explorer' && <button className="button secondary" type="button" onClick={printReport}>{copy.print}</button>}
        </div>
        <div className="report-nav" role="tablist" aria-label={copy.yourReport} onKeyDown={navigateSections}>
          {reportSections.map(key => (
            <button type="button" role="tab" id={tabId(key)} key={key} aria-controls={`${reportId}-${key}`}
              aria-selected={section === key} tabIndex={section === key ? 0 : -1}
              onClick={() => setSection(key)}>{copy[key]}</button>
          ))}
        </div>

        <section className={`${active('summary')}${isHoroscope ? ' report-overview' : ''}`} {...panelProps('summary')}>
          {report.mode === 'horoscope' ? <div className="birth-basics">
            <h3>{birthWords.title}</h3>
            <div className="birth-facts">{birthFacts(report, language, locale, dateFormat, timeFormat).map((entries, index) =>
              <Facts key={entries[0][0]} entries={entries} printEntries={printFamily[index]} />)}
            </div>
          </div> : <>
          {dayDetails && <>
            <DailyPanchangaCard language={language} digits={digits} timeFormat={timeFormat} date={date} zone={birth.timeZone}
              location={dayDetails.location} moment={dayDetails.moment} epoch={birth.instant.getTime()}
              riseSet={report.riseSet} now={null} open className="report-day-card"
              place={input.place && <span className="mobile-hero-place-name"><MobileIcon name="pin" />{input.place}</span>} />
            <DailyPanchangaTimeline day={dayDetails.day} date={date} timeZone={birth.timeZone} language={language}
              locale={locale} timeFormat={timeFormat} now={null} />
          </>}
          </>}
          {familyDetails && <div className="screen-family">{familyDetails}</div>}
          {isHoroscope && <div className="charts chart-preview">{report.charts.filter(({ division }) => division === 1 || division === 9).map(vargaChart)}</div>}
          {isHoroscope && <aside className="report-info">
            <h3>{birthWords.information}</h3>
            <p>{dateFormatNote}</p>
            <p><strong>{copy.sunrise}</strong> {sunriseCopy.apparent}</p>
            <p><strong>{birthWords.geometricSunrise}</strong> {sunriseCopy.geometric} {sunriseCopy.zeroLead} <strong>{sunriseCopy.zero}</strong></p>
          </aside>}
        </section>
      </div>

      <section className={section === 'explorer' ? 'sky-explorer' : 'sky-explorer inactive'} {...panelProps('explorer')}>
        {section === 'explorer' && <Suspense fallback={<p className="hint">{copy.working}</p>}>
          <SkyExplorer report={report} language={language} locale={locale} dateFormat={dateFormat} timeFormat={timeFormat} />
        </Suspense>}
      </section>
      {report.mode === 'horoscope' && <>
        <section className={`${active('outlook')} report-outlook`} {...panelProps('outlook')}>
          {section === 'outlook' && <Suspense fallback={<p className="hint">{copy.working}</p>}>
            <Outlook report={report} language={language} locale={locale} dateFormat={dateFormat} timeFormat={timeFormat}
              renderChart={(title, placements) => <Chart title={title} placements={placements} labels={words.signs} shortLabels={words.signShort}
                words={words} style={chartStyle} formatNumber={number.format} houseLabel={copy.house} />} />
          </Suspense>}
        </section>
        <section className={`${active('tables')} report-tables`} {...panelProps('tables')}>
          <div className="planetary-positions">
            <h3>{copy.positions}</h3>
            <DataTable title={copy.positions} numeric={[2, 4, 6]} headings={[copy.planet, copy.sign, copy.position, copy.nakshatra, copy.pada, copy.motion, copy.house]}
              rows={placements.map(({ id, sign, longitude, nakshatra, pada, retrograde, house }) => [
                words.planets[id], words.signs[sign], angle(longitudeWithinSign(longitude)), words.nakshatras[nakshatra], number.format(pada),
                id === 'ascendant' || retrograde === null ? '—' : (retrograde ? copy.retrograde : copy.direct), number.format(house),
              ])} />
          </div>
          <div className="report-bhavas">
            <h3>{copy.bhavas}</h3>
            <div className="bhava-layout">
              <div>
                <Facts entries={[[copy.siderealTime, decimal.format(report.bhavas.siderealTime)], [copy.obliquity, angle(report.bhavas.obliquity)]]} />
                <DataTable title={copy.bhavas} numeric={[2, 3]} headings={[copy.house, copy.name, copy.beginning, copy.midpoint]}
                  rows={report.bhavas.houses.map((house) => [number.format(house.number), words.bhavas[house.number - 1], angle(house.start), angle(house.midpoint)])} />
              </div>
              <div className="print-bhava-chart">{bhavaChart}</div>
            </div>
          </div>
          <div className="divisional-placements">
            <h3>{copy.vargas}</h3>
            <DataTable title={copy.vargas} headings={[copy.planet, ...report.charts.map(({ division }) => `D${number.format(division)}`)]}
              rows={placements.map(({ id, vargas }) => [words.planets[id], ...vargas.map((sign) => (
                <abbr title={words.signs[sign]}>{words.signShort[sign]}</abbr>
              ))])} />
          </div>
        </section>

        <section className={active('charts') + ' report-charts'} {...panelProps('charts')}>
          <h3>{copy.charts}</h3>
          <div className="charts">
            {report.charts.map(vargaChart)}
            <div className="screen-bhava-chart">{bhavaChart}</div>
          </div>
        </section>

        <section className={active('strengths') + ' report-strengths'} {...panelProps('strengths')}>
          <div className="ashtaka-table">
            <h3>{copy.ashtakaTitle}</h3>
            <DataTable title={copy.ashtakaTitle} numeric={words.signShort.map((_, index) => index + 1)} headings={[copy.planet, ...words.signShort.map((abbr, index) => (
              <abbr title={words.signs[index]}>{abbr}</abbr>
            ))]} rows={report.ashtakavarga.rows.map(({ planet, scores }) => [words.planets[planet], ...scores.map((score) => number.format(score))])}
            footer={[copy.totals, ...report.ashtakavarga.totals.map((total) => number.format(total))]} />
          </div>
          <div className="score-charts">
            {[
              { title: copy.sarvashtakavarga, scores: report.ashtakavarga.totals },
              ...report.ashtakavarga.rows.map(({ planet, scores }) => ({ title: words.planets[planet], scores })),
              { title: words.planets.ascendant, scores: report.ashtakavarga.ascendantScores },
            ].map(({ title, scores }) => <AshtakavargaChart key={title} title={title} scores={scores}
              ascendant={lagnaSign} words={words} style={chartStyle} formatNumber={number.format} totalLabel={copy.totals} />)}
          </div>
        </section>

        <section className={active('periods') + ' report-periods'} {...panelProps('periods')}>
          {report.ashtottariDashas && <div className="dasha-system">
            <label htmlFor={`${reportId}-dasha-system`}>{copy.dashaSystem}</label>
            <select id={`${reportId}-dasha-system`} value={showAshtottari ? 'ashtottari' : 'vimshottari'}
              onChange={event => setShowAshtottari(event.target.value === 'ashtottari')}>
              <option value="vimshottari">{copy.dashaTitle}</option>
              <option value="ashtottari">{copy.ashtottariTitle}</option>
            </select>
          </div>}
          <p className="hint dasha-convention">{number.format(dashaYearDays)} {copy.dashaDaysPerYear} · {copy.dashaTimeZone} {/^[+-]\d{2}:\d{2}$/.test(birth.timeZone) ? localizeDigits(birth.timeZone, locale) : birth.timeZone}</p>
          <DashaSchedule title={copy.dashaTitle} periods={report.dashas} language={language}
            visible={!showAshtottari || !report.ashtottariDashas} dateDisplay={dashaDateDisplay} dateTime={dashaDate} />
          {report.ashtottariDashas && <DashaSchedule title={copy.ashtottariTitle} periods={report.ashtottariDashas}
            language={language} visible={showAshtottari} dateDisplay={dashaDateDisplay} dateTime={dashaDate} />}
        </section>
      </>}
    </article>
  )
}
