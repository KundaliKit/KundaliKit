import { Temporal } from '@js-temporal/polyfill'
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { clockModes, segmentAt, type ClockMode, type InauspiciousPeriodId, type SegmentTone, type VedicDayClock } from '../astro/day-segments.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import { millisecondsPerGhati, splitVedicTime } from '../astro/ghati-time.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import type { TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import { colors } from '../sky/planetArt.ts'
import { clockMessages } from './clockLanguage.ts'
import { MobileIcon } from './MobileNavigation.tsx'
import { mobileMessages } from './mobileLanguage.ts'

const centre = 200
const ringOuter = 156
const ringInner = 118
const discRadius = 114
const hubRadius = 56
const labelRadius = (ringOuter + ringInner) / 2
const scaleRadius = 173
const periodRadius = 193
const periodColors = { rahu: 'var(--destructive)', yamaganda: 'var(--warning)', gulika: 'var(--timeline-purple)' } as const
const ghatiMarks = Array.from({ length: 60 }, (_, index) => index)

interface Item {
  key: string
  id?: InauspiciousPeriodId
  /** Short text for the ring and the full name for the details. */
  label: string
  name: string
  detail: string
  start: number
  end: number
  tone?: SegmentTone
  lord?: PlanetId
  night?: boolean
}

interface Props {
  language: Language
  clock: VedicDayClock
  now: number
  locale: string
  timeFormat: TimeFormat
  planetHref: string
}

// Angles run clockwise from the bottom, where the day starts at sunrise: 60 ghatis make the full circle.
const angleOf = (clock: VedicDayClock, epoch: number) => Math.min(360, Math.max(0, (epoch - clock.sunrise) / millisecondsPerGhati * 6))

function point(angle: number, radius: number) {
  const radians = angle * Math.PI / 180
  return [centre - radius * Math.sin(radians), centre + radius * Math.cos(radians)] as const
}

const coordinates = (values: readonly (readonly [number, number])[]) => values.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`)

function band(from: number, to: number, outer: number, inner: number) {
  const large = to - from > 180 ? 1 : 0
  const [a, b, c, d] = coordinates([point(from, outer), point(to, outer), point(to, inner), point(from, inner)])
  return `M${a}A${outer} ${outer} 0 ${large} 1 ${b}L${c}A${inner} ${inner} 0 ${large} 0 ${d}Z`
}

function sector(from: number, to: number, radius: number) {
  const large = to - from > 180 ? 1 : 0
  const [a, b] = coordinates([point(from, radius), point(to, radius)])
  return `M${centre} ${centre}L${a}A${radius} ${radius} 0 ${large} 1 ${b}Z`
}

function arc(from: number, to: number, radius: number) {
  const [a, b] = coordinates([point(from, radius), point(to, radius)])
  return `M${a}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${b}`
}

export default function VedicClock({ language, clock, now, locale, timeFormat, planetHref }: Props) {
  const [mode, setMode] = useState<ClockMode>('muhurta')
  const [picked, setPicked] = useState<string | null>(null)
  const words = mobileMessages[language]
  const text = clockMessages[language]
  const ghati = ghatiMessages[language]
  const lunar = terms[language]
  const copy = messages[language]
  const zone = clock.location.timeZone
  const number = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale])
  const padded = useMemo(() => new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }), [locale])
  const formatTime = useMemo(() => (epoch: number) => formatClockTime(
    Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone).toPlainTime(), locale, timeFormat, 'short'), [locale, timeFormat, zone])
  const modeLabels: Record<ClockMode, string> = { muhurta: text.muhurta, hora: words.hora, choghadiya: text.choghadiya, kaala: words.kaala }

  const periods = useMemo<Item[]>(() => clock.periods.map(period => ({
    key: `period:${period.id}`, id: period.id, label: words.periods[period.id], name: words.periods[period.id],
    detail: text.periods, start: period.start, end: period.end,
  })), [clock, words.periods, text.periods])

  const items = useMemo<Item[]>(() => {
    const half = (night: boolean | undefined, index: number, size: number) => `${night ? text.night : text.day} · ${index % size + 1}`
    if (mode === 'muhurta') return clock.muhurta.map(({ index, start, end, night, tone }) => ({
      key: `muhurta:${index}`, label: number.format(index % 15 + 1), name: text.muhurtas[index], tone, night, start, end,
      detail: `${text.muhurta} · ${half(night, index, 15)}`,
    }))
    if (mode === 'hora') return clock.hora.map(({ index, start, end, night, lord }) => ({
      key: `hora:${index}`, label: lunar.planetShort[lord], name: `${lunar.planets[lord]} ${words.hora}`, lord, night, start, end,
      detail: `${words.hora} · ${number.format(index + 1)}`,
    }))
    if (mode === 'choghadiya') return clock.choghadiya.map(({ index, start, end, night, kind, lord, tone }) => ({
      key: `choghadiya:${index}`, label: text.choghadiyas[kind], name: text.choghadiyas[kind], tone, lord, night, start, end,
      detail: `${text.choghadiya} · ${half(night, index, 8)}`,
    }))
    return clock.kaala.map(({ index, start, end, night, lord }) => ({
      key: `kaala:${index}`, label: lunar.planetShort[lord], name: lunar.planets[lord], lord, night, start, end,
      detail: `${words.kaala} · ${half(night, index, 8)}`,
    }))
  }, [clock, mode, number, text, words.hora, words.kaala, lunar])

  const current = segmentAt(items, now)
  const choice = picked && [...items, ...periods].find(item => item.key === picked)
  const shown = choice || current
  const angle = angleOf(clock, now)
  const night = now >= clock.sunset
  const elapsed = splitVedicTime(now - clock.sunrise)
  const sunsetAngle = angleOf(clock, clock.sunset)
  const dayLength = (clock.sunset - clock.sunrise) / millisecondsPerGhati
  const nightLength = (clock.nextSunrise - clock.sunset) / millisecondsPerGhati
  const ghatiLength = (value: number) => `${padded.format(Math.floor(value))}:${padded.format(Math.floor(value % 1 * 60))}`

  const layer = useMemo(() => items.map(item => {
    const from = angleOf(clock, item.start)
    const to = angleOf(clock, item.end)
    const [x, y] = point((from + to) / 2, labelRadius)
    const selected = item.key === picked
    const isCurrent = item.key === current?.key
    const label = `${item.name}, ${formatTime(item.start)} – ${formatTime(item.end)}${item.tone ? `, ${text.tones[item.tone]}` : ''}`
    const choose = () => setPicked(selected ? null : item.key)
    return <g key={item.key} className="clock-segment" role="button" tabIndex={0} aria-label={label} aria-pressed={selected}
      data-tone={item.tone} data-current={isCurrent || undefined} data-selected={selected || undefined}
      style={item.lord && mode !== 'choghadiya' ? { '--segment-tint': colors[item.lord] } as CSSProperties : undefined}
      onClick={choose} onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        choose()
      }}>
      <path d={band(from, to, ringOuter, ringInner)} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" data-long={item.label.length > 3 || undefined}>{item.label}</text>
    </g>
  }), [items, clock, picked, current?.key, mode, formatTime, text.tones, number])

  const [handX, handY] = point(angle, 96)
  const [riseX, riseY] = point(15, 84)
  const [setX, setY] = point(Math.max(15, sunsetAngle - 15), 84)
  const legend = mode === 'hora' || mode === 'kaala'
    ? [...new Set(items.map(item => item.lord!))].map(lord => ({ key: lord, name: lunar.planets[lord], color: colors[lord] }))
    : mode === 'choghadiya'
      ? (['good', 'neutral', 'avoid'] as const).map(tone => ({ key: tone, name: text.tones[tone], tone }))
      : [{ key: 'best', name: `${text.tones.best} (${text.muhurtas[7]}, ${text.muhurtas[28]})`, tone: 'best' as const }]
  const shownDuration = shown && ghatiLength((shown.end - shown.start) / millisecondsPerGhati)

  return <>
    <section className="panel mobile-inset clock-reading">
      <h2>{text.ishtaKaal}</h2>
      <p className="clock-reading-value" aria-label={ghati.reading(number.format(elapsed.ghati), number.format(elapsed.vighati), number.format(elapsed.vipala))}>
        {([['ghati', elapsed.ghati], ['vighati', elapsed.vighati], ['vipala', elapsed.vipala]] as const).map(([unit, value]) =>
          <span key={unit} aria-hidden="true"><strong>{number.format(value)}</strong> <small>{ghati[unit]}</small></span>)}
      </p>
      <p className="clock-chips">
        <span>{text.dayLength} {ghatiLength(dayLength)} {ghati.ghati}</span>
        <span>{text.nightLength} {ghatiLength(nightLength)} {ghati.ghati}</span>
      </p>
      <p className="mobile-note">{ghati.units}</p>
    </section>

    <section className="panel clock-card">
      <svg className="clock-dial" viewBox="0 0 400 400" role="group" aria-label={text.dial}>
        <circle className="clock-scale" cx={centre} cy={centre} r={(ringOuter + 4 + 188) / 2} strokeWidth={188 - ringOuter - 4} aria-hidden="true" />
        <g aria-hidden="true">
          {ghatiMarks.map(mark => {
            const major = mark % 5 === 0
            const [x1, y1] = point(mark * 6, 186)
            const [x2, y2] = point(mark * 6, major ? 178 : 182)
            return <line key={mark} className="clock-tick" data-major={major || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />
          })}
          {ghatiMarks.filter(mark => mark % 5 === 0).map(mark => {
            const [x, y] = point(mark * 6, scaleRadius - 5)
            return <text key={mark} className="clock-scale-number" x={x} y={y} textAnchor="middle" dominantBaseline="central">{number.format(mark)}</text>
          })}
          <path className="clock-day" d={sector(0, sunsetAngle, discRadius)} />
          <path className="clock-night" d={sector(sunsetAngle, 360, discRadius)} />
          <line className="clock-horizon" x1={centre} y1={centre} x2={centre} y2={centre + discRadius} />
          <line className="clock-horizon" x1={centre} y1={centre} x2={point(sunsetAngle, discRadius)[0]} y2={point(sunsetAngle, discRadius)[1]} />
          <text className="clock-horizon-label" x={riseX} y={riseY} textAnchor="middle"><tspan x={riseX}>{copy.sunrise}</tspan><tspan x={riseX} dy="1.25em">{formatTime(clock.sunrise)}</tspan></text>
          <text className="clock-horizon-label" x={setX} y={setY} textAnchor="middle"><tspan x={setX}>{copy.sunset}</tspan><tspan x={setX} dy="1.25em">{formatTime(clock.sunset)}</tspan></text>
        </g>
        {layer}
        {periods.map(period => <g key={period.key} className="clock-period" role="button" tabIndex={0} aria-pressed={period.key === picked}
          aria-label={`${period.name}, ${formatTime(period.start)} – ${formatTime(period.end)}`} data-selected={period.key === picked || undefined}
          style={{ '--period-color': periodColors[period.id!] } as CSSProperties}
          onClick={() => setPicked(period.key === picked ? null : period.key)}
          onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            setPicked(period.key === picked ? null : period.key)
          }}>
          <path className="clock-period-hit" d={arc(angleOf(clock, period.start), angleOf(clock, period.end), periodRadius)} />
          <path className="clock-period-arc" d={arc(angleOf(clock, period.start), angleOf(clock, period.end), periodRadius)} />
        </g>)}
        <g aria-hidden="true" className="clock-hand">
          <line x1={point(angle, hubRadius)[0]} y1={point(angle, hubRadius)[1]} x2={point(angle, ringOuter + 2)[0]} y2={point(angle, ringOuter + 2)[1]} />
          <g transform={`translate(${handX.toFixed(2)} ${handY.toFixed(2)})`}>
            <circle className="clock-halo" r="15" />
            <circle className={night ? 'clock-moon' : 'clock-sun'} r="9" />
            {night && <circle className="clock-moon-shadow" cx="4.5" cy="-3" r="8" />}
          </g>
        </g>
        <g aria-hidden="true">
          <circle className="clock-hub" cx={centre} cy={centre} r={hubRadius} />
          <text className="clock-hub-label" x={centre} y={centre - 27} textAnchor="middle">{text.centerLabel}</text>
          <text className="clock-hub-value" x={centre} y={centre + 2} textAnchor="middle" dominantBaseline="central">
            {padded.format(elapsed.ghati)}:{padded.format(elapsed.vighati)}</text>
          <text className="clock-hub-name" x={centre} y={centre + 28} textAnchor="middle" data-long={(current?.name.length ?? 0) > 9 || undefined}>{current?.name}</text>
        </g>
      </svg>

      <div className="segments clock-modes" role="group" aria-label={words.clock}>
        {clockModes.map(choice => <button type="button" key={choice} aria-pressed={mode === choice}
          onClick={() => { setMode(choice); setPicked(null) }}>{modeLabels[choice]}</button>)}
      </div>

      <ul className="clock-legend">
        {legend.map(entry => <li key={entry.key} data-tone={'tone' in entry ? entry.tone : undefined}
          style={'color' in entry ? { '--dot': entry.color } as CSSProperties : undefined}>{entry.name}</li>)}
        {periods.map(period => <li key={period.key} className="clock-legend-line" style={{ '--dot': periodColors[period.id!] } as CSSProperties}>{period.name}</li>)}
      </ul>

      {shown && <div className="clock-detail" aria-live="polite" data-tone={shown.tone}>
        <div className="clock-detail-head">
          <strong>{shown.name}</strong>
          {shown.key === current?.key && <span className="clock-badge" data-kind="now">{words.now}</span>}
          {shown.tone && shown.tone !== 'neutral' && <span className="clock-badge" data-tone={shown.tone}>{text.tones[shown.tone]}</span>}
        </div>
        <p>{shown.detail}</p>
        <p>{formatTime(shown.start)} – {formatTime(shown.end)} · {text.length} {shownDuration} {ghati.ghati}</p>
        <div className="clock-detail-links">
          {shown.lord && <a href={`${planetHref}&planet=${shown.lord}`}>{copy.positions}<MobileIcon name="right" /></a>}
          {choice && shown !== current && <button type="button" onClick={() => setPicked(null)}>{words.now}</button>}
        </div>
      </div>}
    </section>
  </>
}
