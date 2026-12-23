import { Temporal } from '@js-temporal/polyfill'
import { memo, useMemo, useState } from 'react'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import type { CivilWindow } from '../astro/civil-days.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import type { DailyLocation } from '../astro/panchanga-moment.ts'
import { nextRashiChanges, type rashiChanges, rashiFrame } from '../astro/rashi.ts'
import { hour, RashiControls, useRashiPlayback } from '../rashi/RashiControls.tsx'
import RashiWheel from '../rashi/RashiWheel.tsx'
import { Chart } from '../report/Report.tsx'
import { chartDegreeWithinSign } from '../report/northChart.ts'
import type { ChartStyle, DateFormat, TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { localizeDigits } from '../shared/digits.ts'
import { formatCivilTime } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import { skyMessages } from '../sky/skyLanguage.ts'
import { mobileMessages } from './mobileLanguage.ts'
import '../rashi/rashiMotion.css'

interface Props {
  window: CivilWindow
  changes: ReturnType<typeof rashiChanges>
  location: DailyLocation & { timeZone: string }
  place: string
  method: AyanamsaSelection
  language: Language
  locale: string
  dateFormat: DateFormat
  timeFormat: TimeFormat
  chartStyle: ChartStyle
}

type Change = ReturnType<typeof nextRashiChanges>['rising']

// Keep civil time formatting out of the animation loop between crossings.
const NextChange = memo(function NextChange({ event, names, end, zone, locale, dateFormat, timeFormat }: {
  event: Change; names: string[]; end: number; zone: string; locale: string; dateFormat: DateFormat; timeFormat: TimeFormat
}) {
  if (!event) return <>—</>
  const epoch = event.instant.getTime()
  const local = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone)
  return <>{names[event.phase]}<small>
    {epoch >= end && <span>{formatDateParts(local, dateFormat, locale)}</span>}
    <time dateTime={event.instant.toISOString()}>{formatCivilTime(epoch, zone, locale, timeFormat)}</time>
  </small></>
})

export default function LiveRashiChakra({ window: { start, end }, changes, location, place, method, language, locale, dateFormat, timeFormat, chartStyle }: Props) {
  const copy = mobileMessages[language].chakra
  const labels = messages[language]
  const words = terms[language]
  const zone = location.timeZone
  const clock = useRashiPlayback(start, end - 1, start, hour)
  const { time, mode } = clock
  const live = mode === 'live'
  const [selected, setSelected] = useState<PlanetId>('moon')
  const next = nextRashiChanges(changes, time)
  const { planets, rising } = useMemo(() => rashiFrame(new Date(time), location, method), [time, location, method])
  const moon = planets.find(planet => planet.id === 'moon')!
  const focus = planets.find(planet => planet.id === selected)!
  const local = Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(zone)
  const stamp = formatClockTime(local.toPlainTime(), locale, timeFormat, 'medium')
  const offset = `UTC${localizeDigits(local.offset, locale)}`
  const number = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }).format, [locale])
  const degree = useMemo(() => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format, [locale])
  const rows = [
    { label: copy.lagna, current: words.signs[rising.sign], event: next.rising, names: words.signs },
    { label: labels.moonSign, current: words.signs[moon.sign], event: next.moonSign, names: words.signs },
    { label: labels.nakshatra, current: words.nakshatras[moon.nakshatra], event: next.nakshatra, names: words.nakshatras,
      detail: `${labels.pada} ${number(moon.pada)}` },
  ]
  const placements = [
    { id: 'ascendant' as const, cell: rising.sign },
    ...planets.map(({ id, sign }) => ({ id, cell: sign })),
  ]

  return <section className="home-chakra" aria-label={copy.title}>
    <div className="rashi-motion" ref={clock.panel}>
      <header className="chakra-heading">
        <h2>{copy.title}</h2>
        <span>{place || zone}</span>
      </header>
      <RashiWheel planets={planets} base={rising.sign} origin={rising.longitude} selected={selected}
        onSelect={setSelected} words={words} number={number} label={copy.title} />
      <div className="rashi-panel">
        <div className="rashi-clock">
          <div>
            <strong>{stamp}</strong>
            <span className={live ? 'chakra-live' : 'chakra-simulation'}>{live ? mobileMessages[language].live : copy.simulation}</span>
            <small>{formatDateParts(local, dateFormat, locale)} · {offset}</small>
          </div>
          <button type="button" aria-expanded={!live} onClick={() => {
            if (!live) clock.live()
            else if (matchMedia('(prefers-reduced-motion: reduce)').matches) clock.seek(start)
            else clock.playFromStart()
          }}>
            {live && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l15-9z" /></svg>}
            {live ? copy.explore : copy.back}
          </button>
        </div>
        {!live && <RashiControls clock={clock} language={language} locale={locale} second={copy.second} stamp={`${stamp} ${offset}`} rising />}
        <table className="chakra-changes">
          <thead><tr><th /><th scope="col">{copy.position}</th><th scope="col">{copy.next}</th></tr></thead>
          <tbody>{rows.map(({ label, current, detail, event, names }) =>
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{current}{detail && <small>{detail}</small>}</td>
              <td><NextChange event={event} names={names} end={end} zone={zone} locale={locale} dateFormat={dateFormat} timeFormat={timeFormat} /></td>
            </tr>)}</tbody>
        </table>
        <div className="rashi-detail">
          <select aria-label={skyMessages[language].details} value={selected} onChange={event => setSelected(event.target.value as PlanetId)}>
            {planets.map(({ id }) => <option key={id} value={id}>{words.planets[id]}</option>)}
          </select>
          <strong>{words.signs[focus.sign]} · {degree(chartDegreeWithinSign(focus.longitude))}°</strong>
        </div>
        <p>{labels.house} {number(focus.houseFromRising)} · {focus.retrograde ? labels.retrograde : labels.direct}</p>
        <div className="rashi-chart" role="group" aria-label={`${copy.kundali} · ${stamp}`}>
          <Chart placements={placements} highlight={selected} style={chartStyle} labels={words.signs} shortLabels={words.signShort}
            words={words} formatNumber={number} houseLabel={labels.house} />
        </div>
      </div>
    </div>
  </section>
}
