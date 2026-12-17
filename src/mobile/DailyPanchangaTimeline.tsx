import { Temporal } from '@js-temporal/polyfill'
import type { CSSProperties } from 'react'
import type { calculateDailyPanchanga } from '../astro/panchanga-moment.ts'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import type { TimeFormat } from '../settings/settings.ts'
import { formatCivilTime } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import { mobileMessages } from './mobileLanguage.ts'

const phases = ['tithi', 'nakshatra', 'yoga', 'karana', 'pada'] as const
const colors = ['var(--accent)', 'var(--timeline-gold)', 'var(--timeline-green)', 'var(--timeline-purple)']

interface Props {
  day: ReturnType<typeof calculateDailyPanchanga>
  date: Temporal.PlainDate
  timeZone: string
  language: Language
  locale: string
  timeFormat: TimeFormat
  now: number | null
}

export default function DailyPanchangaTimeline({ day, date, timeZone, language, locale, timeFormat, now }: Props) {
  if (!day.windows.length) return null
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const words = mobileMessages[language]
  const lunar = terms[language]
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const start = day.windows[0].start
  const end = day.windows.at(-1)!.end
  const noon = date.toPlainDateTime({ hour: 12 }).toZonedDateTime(timeZone)
  const noonAt = noon.epochMilliseconds
  const hasNoon = noon.hour === 12 && noon.minute === 0 && day.windows.some(window => window.start <= noonAt && noonAt < window.end)
  const position = (epoch: number) => (epoch - start) / (end - start) * 100
  const clock = (epoch: number, beforeClockChange = false) => formatCivilTime(epoch, timeZone, locale, timeFormat, beforeClockChange)
  const name = {
    tithi: (value: number) => lunar.tithis[value === 29 ? 15 : value % 15],
    nakshatra: (value: number) => lunar.nakshatras[value],
    yoga: (value: number) => lunar.yogas[value],
    karana: (value: number) => lunar.karanas[value],
    pada: (value: number) => `${copy.pada} ${number.format(value)}`,
  }

  return <section className="panel mobile-day-timeline" aria-labelledby="daily-panchanga-timeline"
    style={hasNoon ? { '--noon': `${position(noonAt)}%` } as CSSProperties : undefined}>
    <h2 id="daily-panchanga-timeline">{words.dayTimeline}</h2>
    <div className="mobile-timeline-axis">
      <span>{formatCivilTime(start, timeZone, locale, timeFormat, false, 'short')}</span>
      {hasNoon && <span className="mobile-timeline-noon-label">{words.noon}</span>}
      <span>{calendar.dayEnd}</span>
    </div>
    {phases.map(phase => <section className="mobile-timeline-phase" key={phase}>
      <h3>{phase === 'tithi' ? words.tithi : copy[phase]}</h3>
      <div className="mobile-timeline-track" aria-hidden="true">
        {day[phase].map((interval, index) => <span className="mobile-timeline-segment" key={interval.start}
          style={{ left: `${position(interval.start)}%`, width: `${position(interval.end) - position(interval.start)}%`,
            backgroundColor: colors[index % colors.length] }} />)}
        {hasNoon && <span className="mobile-timeline-noon-mark" />}
      </div>
      <ol className="mobile-timeline-intervals" role="list">
        {day[phase].map((interval, index, series) => {
          const active = now !== null && interval.start <= now && now < interval.end
          const next = series[index + 1]
          const beforeClockChange = next !== undefined && next.start > interval.end
          return <li key={interval.start} aria-current={active ? 'time' : undefined}
            style={{ '--phase-color': colors[index % colors.length] } as CSSProperties}>
            <div className="mobile-timeline-name">
              <strong>{name[phase](interval.value)}</strong>
              {phase === 'tithi' && <small>{lunar.pakshas[Math.floor(interval.value / 15)]}</small>}
              {active && <span className="mobile-timeline-current">{words.now}</span>}
            </div>
            <span className="mobile-timeline-times">
              {series.length === 1 ? calendar.allDay : <>
                <time dateTime={new Date(interval.start).toISOString()}>{clock(interval.start)}</time>
                {' – '}
                {interval.end === end ? calendar.dayEnd
                  : <time dateTime={new Date(interval.end).toISOString()}>{clock(interval.end, beforeClockChange)}</time>}
              </>}
            </span>
          </li>
        })}
      </ol>
    </section>)}
  </section>
}
