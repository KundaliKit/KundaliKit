import { Temporal } from '@js-temporal/polyfill'
import { Observer } from 'astronomy-engine'
import { useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { BirthInputError, maxBirthYear, minBirthYear, resolveBirth } from '../astro/birth.ts'
import { convertGhatiReading, splitVedicTime } from '../astro/ghati-time.ts'
import { calculateGhatiTiming, geometricSunrisesOnDate, searchGeometricSunrise, sunriseLookbackDays, type SunriseLocation } from '../astro/geometric-sunrise.ts'
import ClockFields from '../calculator/ClockFields.tsx'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import DateInput from '../calculator/DateInput.tsx'
import type { DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { localizeDigits } from '../shared/digits.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { clockHourFields, clockInputTime, formatClockTime, type ClockDraft } from '../shared/clockTime.ts'
import { dateFormatPattern, formatDateParts } from '../shared/dateFormat.ts'
import { messages, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import { ghatiMessages } from './ghatiLanguage.ts'
import './ghati.css'

interface Props {
  dailyLocation: DailyLocationSelection
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
}

export default function GhatiCalculator({ dailyLocation, language, digits, dateFormat, timeFormat }: Props) {
  const copy = messages[language]
  const words = ghatiMessages[language]
  const { place, location } = dailyLocation

  return <AppPage title={words.title} className="ghati-page" id="ghati">
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits} />
    {location
      ? <GhatiTools key={JSON.stringify(location)} location={location} language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} />
      : place.latitude && <p className="form-error">{copy.invalidPlace}</p>}
  </AppPage>
}

type Conversion = 'clock' | 'ghati'
type ConversionError = 'date' | 'time' | 'ambiguousTime' | 'invalidGhati' | 'afterNextSunrise' | 'noSunrise' | 'twoSunrises'

function GhatiTools({ location, language, digits, dateFormat, timeFormat }:
  Omit<Props, 'dailyLocation'> & { location: SunriseLocation }) {
  const copy = messages[language]
  const words = ghatiMessages[language]
  const birthWords = birthPanchangaWords[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const integer = new Intl.NumberFormat(locale, { useGrouping: false })
  const zone = location.timeZone
  const localAt = (date: Date) => Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(zone)
  const formatTime = (value: Temporal.ZonedDateTime) => formatClockTime(value.toPlainTime(), locale, timeFormat, 'medium')
  const formatMoment = (value: Temporal.ZonedDateTime) => `${formatDateParts(value, dateFormat, locale)} · ${formatTime(value)}`
  const formatGhatis = (elapsed: number) => {
    const { ghati, vighati, vipala } = splitVedicTime(elapsed)
    return words.reading(integer.format(ghati), integer.format(vighati), integer.format(vipala))
  }
  const [now, setNow] = useState(() => new Date())
  const [source, setSource] = useState<Conversion>('clock')
  const [clock, setClock] = useState<ClockDraft>(() => {
    const local = localAt(now)
    return { ...clockHourFields(local.hour, timeFormat), minute: String(local.minute).padStart(2, '0'), second: String(local.second).padStart(2, '0') }
  })
  const [clockDate, setClockDate] = useState(() => localAt(now).toPlainDate().toString())
  const [sunriseDate, setSunriseDate] = useState<string | null>(null)
  const [ghati, setGhati] = useState('0')
  const [vighati, setVighati] = useState('0')
  const [vipala, setVipala] = useState('0')
  const [result, setResult] = useState<{ instant: Date; sunrise: Date } | null>(null)
  const [error, setError] = useState<ConversionError | ''>('')
  const [dayLength, setDayLength] = useState(0)
  const local = localAt(now)
  const today = local.toPlainDate().toString()

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const sunrises = useMemo(() => {
    const date = Temporal.PlainDate.from(today)
    const observer = new Observer(location.latitude, location.longitude, 0)
    const midnight = new Date(date.toZonedDateTime(location.timeZone).epochMilliseconds)
    const previous = searchGeometricSunrise(midnight, observer, -sunriseLookbackDays)
    return [...(previous ? [previous] : []), ...geometricSunrisesOnDate(date, location)]
  }, [today, location])
  const sunrise = sunrises.findLast(event => event <= now && now.getTime() - event.getTime() <= sunriseLookbackDays * 86_400_000)
  const sunriseLocal = sunrise && localAt(sunrise)
  const referenceDate = sunriseLocal?.toPlainDate().toString() ?? today
  const date = source === 'clock' ? clockDate : sunriseDate ?? referenceDate

  function clearResult() {
    setError('')
    setResult(null)
  }

  function convert(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setResult(null)
    setError('')
    try {
      if (source === 'clock') {
        const { instant } = resolveBirth({ ...location, date, time: clockInputTime(clock, timeFormat) })
        const observer = new Observer(location.latitude, location.longitude, 0)
        const timing = calculateGhatiTiming(instant, observer)
        if (timing) setResult({ instant, sunrise: timing.sunrise })
        else setError('noSunrise')
      } else {
        const day = Temporal.PlainDate.from(date)
        if (day.year < minBirthYear || day.year > maxBirthYear) throw new BirthInputError('date')
        const [sunrise, anotherSunrise] = geometricSunrisesOnDate(day, location)
        if (!sunrise) setError('noSunrise')
        else if (anotherSunrise) setError('twoSunrises')
        else {
          const observer = new Observer(location.latitude, location.longitude, 0)
          const nextSunrise = searchGeometricSunrise(new Date(sunrise.getTime() + 1000), observer, sunriseLookbackDays)
          const conversion = convertGhatiReading(sunrise, nextSunrise, ghati, vighati, vipala)
          if ('instant' in conversion) setResult({ instant: conversion.instant, sunrise })
          else {
            setError(conversion.error)
            if (conversion.error === 'afterNextSunrise') setDayLength(conversion.dayLength)
          }
        }
      }
    } catch (error) {
      if (error instanceof BirthInputError && (error.code === 'time' || error.code === 'date' || error.code === 'ambiguousTime')) {
        setError(error.code)
      } else if (error instanceof RangeError) {
        setError('date')
      } else {
        throw error
      }
    }
  }

  const readingInvalid = error === 'invalidGhati' || error === 'afterNextSunrise'
  const errorText = error === 'time' ? (timeFormat === '12h' ? copy.clock12Error : copy.error.time)
    : error === 'date' ? words.invalidDate : error === 'ambiguousTime' ? words.invalidClock
    : error === 'afterNextSunrise' ? words.afterNextSunrise(formatGhatis(dayLength)) : error && words[error]
  // The clock accepts whole seconds. Display the first second at or after
  // the converted instant so zero Ghati can be entered back as clock time.
  const resultLocal = result && localAt(new Date(Math.ceil(result.instant.getTime() / 1000) * 1000))

  return <div className="ghati-tools">
    <section className="panel ghati-panel" aria-labelledby="ghati-current">
      <h2 id="ghati-current">{words.current}</h2>
      <dl className="ghati-readings">
        <div>
          <dt>{words.clockTime}</dt>
          <dd>
            <time dateTime={local.toInstant().toString()}>{formatTime(local)}</time>
            <small>{formatDateParts(local, dateFormat, locale)} · {localizeDigits(`UTC${local.offset}`, locale)}</small>
          </dd>
        </div>
        <div>
          <dt>{words.nav}</dt>
          <dd>{sunrise ? formatGhatis(now.getTime() - sunrise.getTime()) : words.noSunrise}</dd>
        </div>
      </dl>
      {sunriseLocal && <p className="hint">{birthWords.geometricSunrise} · {formatMoment(sunriseLocal)}</p>}
    </section>
    <section className="panel ghati-panel" aria-labelledby="ghati-convert">
      <h2 id="ghati-convert">{words.convertTitle}</h2>
      <form className="ghati-form" onSubmit={convert} noValidate>
        <div className="field-pair">
          <div>
            <label htmlFor="ghati-source">{words.convertFrom}</label>
            <select id="ghati-source" value={source} onChange={event => {
              const next = event.target.value === 'ghati' ? 'ghati' : 'clock'
              if (next === 'ghati') setSunriseDate(current => current ?? referenceDate)
              setSource(next)
              clearResult()
            }}>
              <option value="clock">{words.clockTime}</option><option value="ghati">{words.nav}</option>
            </select>
          </div>
          <div>
            <label htmlFor="ghati-date">{source === 'clock' ? copy.panchangaDate : words.sunriseDate} <small>({dateFormatPattern(dateFormat, locale)})</small></label>
            <DateInput id="ghati-date" value={date} format={dateFormat} locale={locale} invalid={error === 'date'} onChange={value => {
              if (source === 'clock') setClockDate(value)
              else setSunriseDate(value)
              clearResult()
            }} />
          </div>
        </div>
        {source === 'clock' ? <div role="group" aria-labelledby="ghati-clock-label">
          <span className="field-label" id="ghati-clock-label">{words.clockTime}</span>
          <ClockFields idPrefix="ghati-" value={clock} format={timeFormat} copy={copy} invalid={error === 'time' || error === 'ambiguousTime'}
            onChange={value => { setClock(value); clearResult() }} />
        </div> : <div className="ghati-fields">
          <div>
            <label htmlFor="ghati-value">{words.ghati}</label>
            <input id="ghati-value" inputMode="numeric" value={ghati} aria-invalid={readingInvalid || undefined} aria-describedby={readingInvalid ? 'ghati-error' : undefined}
              onChange={event => { setGhati(event.target.value); clearResult() }} />
          </div>
          <div>
            <label htmlFor="vighati-value">{words.vighati}</label>
            <input id="vighati-value" inputMode="numeric" value={vighati} aria-invalid={readingInvalid || undefined} aria-describedby={readingInvalid ? 'ghati-error' : undefined}
              onChange={event => { setVighati(event.target.value); clearResult() }} />
          </div>
          <div>
            <label htmlFor="vipala-value">{words.vipala}</label>
            <input id="vipala-value" inputMode="numeric" value={vipala} aria-invalid={readingInvalid || undefined} aria-describedby={readingInvalid ? 'ghati-error' : undefined}
              onChange={event => { setVipala(event.target.value); clearResult() }} />
          </div>
        </div>}
        <div className="ghati-actions">
          <button type="submit" className="button primary">{words.convert}</button>
          <p className="hint">{localizeDigits(words.units, locale)}</p>
        </div>
        {errorText && <p className="form-error" id="ghati-error" role="alert">{localizeDigits(errorText, locale)}</p>}
        {result && resultLocal && <output className="ghati-result">
          <strong>{source === 'clock'
            ? formatGhatis(result.instant.getTime() - result.sunrise.getTime())
            : `${formatMoment(resultLocal)} · ${localizeDigits(`UTC${resultLocal.offset}`, locale)}`}</strong>
          <small>{birthWords.geometricSunrise} · {formatMoment(localAt(result.sunrise))}</small>
        </output>}
      </form>
    </section>
  </div>
}
