import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { calculateDailyPeriods, type calculatePanchangaMoment } from '../astro/panchanga-moment.ts'
import { splitVedicTime } from '../astro/ghati-time.ts'
import { calculateRiseSet } from '../astro/rise-set.ts'
import MoonDisc from '../calendar/MoonDisc.tsx'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import type { DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { birthPanchangaWords, lunarMonthParts } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import { dailyPanchangaRows } from '../shared/dailyPanchangaSummary.ts'
import { formatHorizonTime, formatHorizonTimes } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import DailyPanchangaSummary from './DailyPanchangaSummary.tsx'
import { mobileMessages } from './mobileLanguage.ts'

const horizonEvents = ['sunrise', 'sunset', 'moonrise', 'moonset'] as const
const periodColors = {
  rahu: 'var(--destructive, #d9534f)',
  yamaganda: 'var(--warning, #f0ad4e)',
  gulika: 'var(--timeline-purple)',
  brahma: 'var(--timeline-green)',
  abhijit: 'var(--timeline-gold)',
} as const
// Already shown in the heading above.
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

export default function DailyPanchangaCard({ language, digits, timeFormat, dateFormat, date, zone, location, moment, epoch, riseSet, now, place, open, className }: Props) {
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
  const month = lunarMonthParts(lunarCalendar, language)
  const periods = useMemo(() => calculateDailyPeriods(Temporal.PlainDate.from(dateKey), zone, location),
    [dateKey, location.latitude, location.longitude, zone])
  // Ghatis count from the apparent sunrise that starts the period's own Vedic day, so a pre-dawn period such as Brahma Muhurta
  // belongs to the day before.
  const sunrise = riseSet.sunrise[0]?.getTime()
  const previousSunrise = useMemo(() => calculateRiseSet(date.subtract({ days: 1 }).toString(), { ...location, timeZone: zone }).sunrise.at(-1)?.getTime(),
    [dateKey, location.latitude, location.longitude, zone])
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const ghatiAt = (elapsed: number) => {
    const { ghati, vighati } = splitVedicTime(elapsed)
    return `${padded.format(ghati)}:${padded.format(vighati)}`
  }
  const ghatiRange = (start: number, end: number) => {
    const origin = sunrise === undefined || start >= sunrise ? sunrise : previousSunrise
    return origin === undefined ? undefined : `${ghatiAt(start - origin)} – ${ghatiAt(end - origin)} ${ghatiMessages[language].ghati}`
  }
  const periodItems = periods.map(period => ({
    id: period.id, name: words.periods[period.id], color: periodColors[period.id], ghati: ghatiRange(period.start, period.end),
    start: formatHorizonTime(new Date(period.start), zone, locale, timeFormat),
    end: formatHorizonTime(new Date(period.end), zone, locale, timeFormat),
    active: now !== null && period.start <= now && now < period.end,
  }))
  const rows = dailyPanchangaRows(moment, language, date.toLocaleString(locale, { weekday: 'long' }), number.format)
  // The sunset that follows the sunrise: near the poles, the first one on the civil date can belong to the day before.
  const sunset = sunrise === undefined ? undefined : riseSet.sunset.find(event => event.getTime() > sunrise)?.getTime()
  const events = horizonEvents.map(id => ({
    id, label: copy[id], value: formatHorizonTimes(riseSet[id], zone, locale, timeFormat, copy.noRiseSet),
    // The sunset, in ghatis since sunrise, is the Dinamana.
    detail: id === 'sunset' && sunrise !== undefined && sunset !== undefined
      ? `${ghatiAt(sunset - sunrise)} ${ghatiMessages[language].ghati}` : undefined,
  }))
  const vara = rows.find(row => row.id === 'vara')?.value

  return <section className={`mobile-hero${className ? ' ' + className : ''}`}>
    <div className="mobile-hero-content">
      <div className="mobile-hero-heading">
        <div>
          <span className="mobile-hero-kicker">{lunar.pakshas[phase.paksha]}</span>
          <strong>{tithi}</strong><span>{words.monthYear(month.name, labels.years[lunarCalendar.year], month.lost)}</span>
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
    </div>
    <DailyPanchangaSummary language={language} periods={periodItems} events={events} open={open}
      rows={rows.filter(row => !shownAbove.has(row.id))} />
  </section>
}
