import { Temporal } from '@js-temporal/polyfill'
import { memo } from 'react'
import type { CalendarDay } from '../astro/panchanga-calendar.ts'
import type { TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatHorizonTime } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import { calendarMessages } from './calendarLanguage.ts'
import MoonDisc from './MoonDisc.tsx'

const weekdays = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2026, 0, 4 + index)))
const englishTithiNames = ['Padya', 'Bidige', 'Tadige']
const horizonEvents = ['sunrise', 'sunset', 'moonrise', 'moonset'] as const

interface CalendarDaysProps {
  days: readonly CalendarDay[]
  language: Language
  locale: string
  timeFormat: TimeFormat
  timeZone: string
  today: string
  moonImage: HTMLImageElement | null
}

export default memo(function CalendarDays({ days, language, locale, timeFormat, timeZone, today, moonImage }: CalendarDaysProps) {
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const lexical = terms[language]
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  const shortWeekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })

  function tithiName(tithi: number) {
    const index = tithi === 29 ? 15 : tithi % 15
    return (language === 'en' ? englishTithiNames[index] : undefined) ?? lexical.tithis[index]
  }

  function timeLabel(instant: Date, beforeClockChange = false) {
    const reference = Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(timeZone)
    // At a window ending in a date rollback, display the endpoint on the clock that was just in effect.
    const wall = beforeClockChange ? reference.subtract({ milliseconds: 1 }) : reference
    const local = wall.toPlainDateTime().add({ milliseconds: beforeClockChange ? 1 : 0 })
    const earlierOffset = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' }).offset
    const laterOffset = local.toZonedDateTime(timeZone, { disambiguation: 'later' }).offset
    const time = formatClockTime(local.toPlainTime(), locale, timeFormat, 'medium')
    return earlierOffset !== laterOffset || wall.offset !== reference.offset ? `${time} (${wall.offset})` : time
  }

  return <>
    <div className="calendar-weekdays" aria-hidden="true">
      {weekdays.map(date => <span key={date.getUTCDate()}>{shortWeekday.format(date)}</span>)}
    </div>
    <ol className="calendar-grid" role="list">
      {days.map(({ date, phase, atSunrise, tithis, riseSet }, index) => {
        const isoDate = date.toString()
        const civilDate = new Date(`${isoDate}T12:00:00Z`)
        return <li key={isoDate} className="calendar-day" aria-current={isoDate === today ? 'date' : undefined}
          style={index === 0 ? { gridColumnStart: date.dayOfWeek % 7 + 1 } : undefined}>
          <div className="calendar-day-heading">
            <time dateTime={isoDate} title={fullDate.format(civilDate)}>
              <span className="calendar-day-weekday">{shortWeekday.format(civilDate)} </span>{number.format(date.day)}
            </time>
            {phase && <MoonDisc fraction={phase.illuminated} waxing={phase.waxing} image={moonImage}
              label={`${phase.waxing ? calendar.waxing : calendar.waning} · ${percent.format(phase.illuminated)} ${calendar.illuminated}`} />}
          </div>
          {phase ? <ol className="calendar-tithis" role="list" aria-label={copy.tithi}>
            {tithis.map(({ start, end, tithi }, tithiIndex) => {
              const next = tithis[tithiIndex + 1]
              const containsSample = start <= phase.instant && phase.instant < end
              return <li key={start.getTime()} className={containsSample ? 'calendar-tithi-anchor' : undefined}>
                <div className="calendar-tithi-name">
                  <strong>{tithiName(tithi)}</strong>
                  <small>{lexical.pakshas[Math.floor(tithi / 15)]}</small>
                </div>
                <div className="calendar-tithi-time">
                  {tithis.length === 1 ? calendar.allDay : <>
                    <time dateTime={start.toISOString()}>{timeLabel(start)}</time>
                    {' – '}
                    <time dateTime={end.toISOString()}>{next ? timeLabel(end, next.start > end) : calendar.dayEnd}</time>
                  </>}
                </div>
                {containsSample && <small className="calendar-tithi-sample">{atSunrise ? calendar.atSunrise : calendar.noSunrise}</small>}
              </li>
            })}
          </ol> : <small>{calendar.skippedDate}</small>}
          {phase && <dl className="calendar-horizon">
            {horizonEvents.map(kind => <div key={kind}>
              <dt>{copy[kind]}</dt>
              <dd>{riseSet[kind].length ? riseSet[kind].map(event =>
                <time key={event.getTime()} dateTime={event.toISOString()}>{formatHorizonTime(event, timeZone, locale, timeFormat)}</time>
              ) : <abbr title={copy.noRiseSet} aria-label={copy.noRiseSet}>—</abbr>}</dd>
            </div>)}
          </dl>}
        </li>
      })}
    </ol>
  </>
})
