import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import { calculateDailyPeriods, calculatePanchangaMoment } from '../astro/panchanga-moment.ts'
import type { calculateRiseSet } from '../astro/rise-set.ts'
import MoonDisc from '../calendar/MoonDisc.tsx'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import type { DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { dailyPanchangaRows } from '../shared/dailyPanchangaSummary.ts'
import { formatHorizonTime, formatHorizonTimes } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import DailyPanchangaSummary from './DailyPanchangaSummary.tsx'
import { MobileIcon } from './MobileNavigation.tsx'
import { mobileMessages } from './mobileLanguage.ts'

const horizonEvents = ['sunrise', 'sunset', 'moonrise', 'moonset'] as const
const periodColors = {
  rahu: 'var(--destructive, #d9534f)',
  yamaganda: 'var(--warning, #f0ad4e)',
  gulika: 'var(--timeline-purple)',
  brahma: 'var(--timeline-green)',
  abhijit: 'var(--timeline-gold)',
} as const
// The traditional daily Panchanga is read at sunrise, which also fixes the weekday.
const shownAbove = new Set<string>(['samvatsara', 'masa', 'paksha', 'tithi', 'vara'])

interface Props {
  language: Language
  digits: Digits
  timeFormat: TimeFormat
  // When given, the date is shown beside the weekday.
  dateFormat?: DateFormat
  date: Temporal.PlainDate
  zone: string
  location: { latitude: number; longitude: number }
  method: AyanamsaSelection
  moment: ReturnType<typeof calculatePanchangaMoment>
  // The instant the headline Tithi describes.
  epoch: number
  riseSet: ReturnType<typeof calculateRiseSet>
  // Current time, to highlight the running period; null for other days.
  now: number | null
  // The place, shown beside the time.
  place?: ReactNode
  // Starts with every detail visible, as on a printed report.
  open?: boolean
  className?: string
}

export default function DailyPanchangaCard({ language, digits, timeFormat, dateFormat, date, zone, location, method, moment, epoch, riseSet, now, place, open, className }: Props) {
  const [moonImage, setMoonImage] = useState<HTMLImageElement | null>(null)
  const words = mobileMessages[language]
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const labels = birthPanchangaWords[language]
  const lunar = terms[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const localAt = (value: number) => Temporal.Instant.fromEpochMilliseconds(value).toZonedDateTimeISO(zone)
  const clockTime = (time: Temporal.ZonedDateTime) => formatClockTime(time.toPlainTime(), locale, timeFormat, 'short')
  const dateKey = date.toString()

  useEffect(() => {
    const image = new Image()
    image.onload = () => setMoonImage(image)
    image.src = `${import.meta.env.BASE_URL}calendar/moon.jpg`
    return () => { image.onload = null }
  }, [])

  const { phase, lunarCalendar } = moment
  const tithi = lunar.tithis[phase.tithi === 29 ? 15 : phase.tithi % 15]
  const month = `${lunarCalendar.kind === 'regular' ? '' : labels[lunarCalendar.kind] + ' '}${labels.months[lunarCalendar.month]}`
  const periods = useMemo(() => calculateDailyPeriods(Temporal.PlainDate.from(dateKey), zone, location),
    [dateKey, location.latitude, location.longitude, zone])
  const periodItems = periods.map(period => ({
    id: period.id, name: words.periods[period.id], color: periodColors[period.id],
    start: formatHorizonTime(new Date(period.start), zone, locale, timeFormat),
    end: formatHorizonTime(new Date(period.end), zone, locale, timeFormat),
    active: now !== null && period.start <= now && now < period.end,
  }))
  const sunrise = riseSet.sunrise[0]
  const sunriseMoment = useMemo(() => sunrise
    ? calculatePanchangaMoment(sunrise, method, Temporal.PlainDate.from(dateKey).dayOfWeek % 7) : null, [dateKey, method, sunrise])
  const summaryMoment = sunriseMoment ?? moment
  const summaryTime = sunrise ?? new Date(epoch)
  const rows = dailyPanchangaRows(summaryMoment, language, date.toLocaleString(locale, { weekday: 'long' }), number.format)
  const vara = rows.find(row => row.id === 'vara')?.value

  return <section className={`mobile-hero${className ? ' ' + className : ''}`}>
    <div className="mobile-hero-content">
      <div className="mobile-hero-heading">
        <div>
          <span className="mobile-hero-kicker">{lunar.pakshas[phase.paksha]}</span>
          <strong>{tithi}</strong><span>{words.monthYear(month, labels.years[lunarCalendar.year])}</span>
          <div className="mobile-hero-meta">
            {vara && <span className="mobile-hero-vara">{vara}</span>}
            {dateFormat && <span className="mobile-hero-date">{formatDateParts(date, dateFormat, locale)}</span>}
            <span className="mobile-hero-sample">{words.atTime(clockTime(localAt(epoch)))}</span>
            {place}
          </div>
        </div>
        <div className="mobile-moon"><MoonDisc fraction={moment.illuminated} waxing={phase.paksha === 0} image={moonImage}
          label={`${phase.paksha === 0 ? calendar.waxing : calendar.waning} · ${new Intl.NumberFormat(locale, { style: 'percent' }).format(moment.illuminated)} ${calendar.illuminated}`} /></div>
      </div>
      <dl className="mobile-hero-events">
        {horizonEvents.map(key => <div key={key}>
          <dt><MobileIcon name={key} />{copy[key]}</dt>
          <dd>{formatHorizonTimes(riseSet[key], zone, locale, timeFormat, copy.noRiseSet)}</dd>
        </div>)}
      </dl>
    </div>
    <DailyPanchangaSummary language={language} periods={periodItems} open={open}
      rows={rows.filter(row => !shownAbove.has(row.id))}
      heading={sunrise ? words.sunriseSummary : words.panchanga} time={clockTime(localAt(summaryTime.getTime()))} />
  </section>
}
