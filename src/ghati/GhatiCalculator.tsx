import { Temporal } from '@js-temporal/polyfill'
import { Observer } from 'astronomy-engine'
import { useEffect, useMemo, useState, type ReactNode, type SubmitEvent } from 'react'
import { BirthInputError, maxBirthYear, minBirthYear, readCoordinates, resolveBirth, resolveTimeZone } from '../astro/birth.ts'
import { elapsedVighatis, instantFromGhatis, splitVighatis } from '../astro/ghati-time.ts'
import { calculateGhatiTiming, geometricSunrisesOnDate, searchGeometricSunrise, sunriseLookbackDays, type SunriseLocation } from '../astro/geometric-sunrise.ts'
import ClockFields from '../calculator/ClockFields.tsx'
import DateInput from '../calculator/DateInput.tsx'
import type { DateFormat, Digits, SavedPlace, TimeFormat } from '../settings/settings.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { clockHourFields, clockInputTime, formatClockTime, type ClockDraft } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { messages, type Language } from '../shared/language.ts'
import { ghatiMessages } from './ghatiLanguage.ts'
import './ghati.css'

interface Props {
  place?: SavedPlace
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
  reportSelector: ReactNode
}

export default function GhatiCalculator({ place, language, digits, dateFormat, timeFormat, reportSelector }: Props) {
  const copy = messages[language]
  const words = ghatiMessages[language]
  const location = useMemo(() => {
    if (!place) return null
    try {
      const point = readCoordinates(place.latitude, place.longitude)
      return { ...point, timeZone: resolveTimeZone(point, place.timeZone) }
    } catch (error) {
      if (!(error instanceof BirthInputError)) throw error
      return null
    }
  }, [place])

  return <main className="shell" id="ghati">
    <div className="intro">
      <h1>{words.title}</h1>
      {reportSelector}
    </div>
    {place && location
      ? <GhatiTools location={location} place={place.place} language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} />
      : <p className="panel ghati-empty">{place ? copy.invalidPlace : words.placeRequired} <a href="#settings">{copy.settings}</a></p>}
  </main>
}

type Conversion = 'clock' | 'ghati'
type ConversionError = 'date' | 'time' | 'ambiguousTime' | 'invalidGhati' | 'noSunrise' | 'twoSunrises'

function GhatiTools({ location, place, language, digits, dateFormat, timeFormat }:
  Omit<Props, 'place' | 'reportSelector'> & { location: SunriseLocation; place: string }) {
  const copy = messages[language]
  const words = ghatiMessages[language]
  const birthWords = birthPanchangaWords[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const integer = new Intl.NumberFormat(locale, { useGrouping: false })
  const zone = location.timeZone
  const localAt = (date: Date) => Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(zone)
  const formatTime = (value: Temporal.ZonedDateTime) => formatClockTime(value.toPlainTime(), locale, timeFormat, 'medium')
  const formatMoment = (value: Temporal.ZonedDateTime) => `${formatDateParts(value, dateFormat, locale)} · ${formatTime(value)}`
  const formatGhatis = (total: number) => {
    const { ghati, vighati } = splitVighatis(total)
    return birthWords.ghatiTime(integer.format(ghati), integer.format(vighati))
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
  const [result, setResult] = useState<{ instant: Date; sunrise: Date } | null>(null)
  const [error, setError] = useState<ConversionError | ''>('')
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
          const instant = instantFromGhatis(sunrise, ghati, vighati)
          if (instant) setResult({ instant, sunrise })
          else setError('invalidGhati')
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

  const errorText = error === 'time' ? (timeFormat === '12h' ? copy.clock12Error : copy.error.time)
    : error === 'date' ? words.invalidDate : error === 'ambiguousTime' ? words.invalidClock : error && words[error]
  // The clock accepts whole seconds. Display the first second at or after
  // the converted instant so zero Ghati can be entered back as clock time.
  const resultLocal = result && localAt(new Date(Math.ceil(result.instant.getTime() / 1000) * 1000))
  const localizeDigits = (text: string) => text.replace(/\d/g, value => integer.format(Number(value)))

  return <div className="ghati-tools">
    <section className="panel ghati-panel" aria-labelledby="ghati-current">
      <h2 id="ghati-current">{words.current}</h2>
      <p className="ghati-location">{place} · {zone} · UTC{local.offset}</p>
      <dl className="ghati-readings">
        <div>
          <dt>{words.clockTime}</dt>
          <dd>
            <time dateTime={local.toInstant().toString()}>{formatTime(local)}</time>
            <small>{formatDateParts(local, dateFormat, locale)}</small>
          </dd>
        </div>
        <div>
          <dt>{words.nav}</dt>
          <dd>{sunrise ? formatGhatis(Math.floor(elapsedVighatis(now, sunrise))) : words.noSunrise}</dd>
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
            <label htmlFor="ghati-date">{source === 'clock' ? copy.panchangaDate : words.sunriseDate}</label>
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
        </div> : <div className="field-pair">
          <div>
            <label htmlFor="ghati-value">{words.ghati}</label>
            <input id="ghati-value" inputMode="numeric" value={ghati} aria-invalid={error === 'invalidGhati' || undefined}
              onChange={event => { setGhati(event.target.value); clearResult() }} />
          </div>
          <div>
            <label htmlFor="vighati-value">{words.vighati}</label>
            <input id="vighati-value" inputMode="numeric" value={vighati} aria-invalid={error === 'invalidGhati' || undefined}
              onChange={event => { setVighati(event.target.value); clearResult() }} />
          </div>
        </div>}
        <div className="ghati-actions">
          <button type="submit" className="button primary">{words.convert}</button>
          <p className="hint">{localizeDigits(words.units)}</p>
        </div>
        {errorText && <p className="form-error" role="alert">{localizeDigits(errorText)}</p>}
        {result && resultLocal && <output className="ghati-result">
          <strong>{source === 'clock'
            ? formatGhatis(Math.round(Math.max(0, elapsedVighatis(result.instant, result.sunrise))))
            : `${formatMoment(resultLocal)} · UTC${resultLocal.offset}`}</strong>
          <small>{birthWords.geometricSunrise} · {formatMoment(localAt(result.sunrise))}</small>
        </output>}
      </form>
    </section>
  </div>
}
