import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { BirthInputError, maxBirthYear, minBirthYear, readCoordinates, resolveTimeZone, suggestedTimeZone } from '../astro/birth.ts'
import { calculatePanchangaMonth, type CalendarLocation } from '../astro/panchanga-calendar.ts'
import CoordinatesInput from '../calculator/CoordinatesInput.tsx'
import PlaceSearch from '../calculator/PlaceSearch.tsx'
import type { Digits, SavedPlace, TimeFormat } from '../settings/settings.ts'
import { asciiDigits } from '../shared/digits.ts'
import { messages, type Language } from '../shared/language.ts'
import { calendarMessages } from './calendarLanguage.ts'
import CalendarDays from './CalendarDays.tsx'
import './calendar.css'

const months = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(2026, index, 1)))
const firstMonth = Temporal.PlainYearMonth.from({ year: minBirthYear, month: 1 })
const lastMonth = Temporal.PlainYearMonth.from({ year: maxBirthYear, month: 12 })

interface NamedLocation extends CalendarLocation { place: string }

function resolveCalendarLocation(input: SavedPlace): NamedLocation {
  const point = readCoordinates(input.latitude, input.longitude)
  return { ...point, place: input.place.trim(), timeZone: resolveTimeZone(point, input.timeZone) }
}

function initialLocation(input: SavedPlace) {
  try { return resolveCalendarLocation(input) } catch { return null }
}

function monthFor(date: Temporal.PlainDate) {
  if (date.year < minBirthYear) return firstMonth
  if (date.year > maxBirthYear) return lastMonth
  return date.toPlainYearMonth()
}

export default function PanchangaCalendar({ language, digits, timeFormat, places, initialPlace, reportSelector }:
  { language: Language; digits: Digits; timeFormat: TimeFormat; places: SavedPlace[]; initialPlace: SavedPlace; reportSelector: ReactNode }) {
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const [draft, setDraft] = useState(initialPlace)
  const [location, setLocation] = useState(() => initialLocation(initialPlace))
  const today = Temporal.Now.plainDateISO(location?.timeZone)
  const [month, setMonth] = useState(() => monthFor(today))
  const [yearDraft, setYearDraft] = useState<string | null>(null)
  const [monthDraft, setMonthDraft] = useState<number | null>(null)
  const [invalidYear, setInvalidYear] = useState(false)
  const [locationError, setLocationError] = useState<'coordinates' | 'timeZone' | ''>('')
  const [moonImage, setMoonImage] = useState<HTMLImageElement | null>(null)
  const locationDetails = useRef<HTMLDetailsElement>(null)
  const locale = `${language}-IN-u-nu-${digits}`
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(month.year, month.month - 1, 1)))

  useEffect(() => {
    const image = new Image()
    image.onload = () => setMoonImage(image)
    image.src = `${import.meta.env.BASE_URL}calendar/moon.jpg`
    return () => { image.onload = null }
  }, [])

  const days = useMemo(() => {
    if (!location) return null
    try { return calculatePanchangaMonth(month, location) } catch (error) {
      console.error(error)
      return null
    }
  }, [location, month])

  function changeMonth(next: Temporal.PlainYearMonth) {
    setMonth(next)
    setYearDraft(null)
    setMonthDraft(null)
    setInvalidYear(false)
  }

  function jumpToMonth(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = asciiDigits(yearDraft ?? month.year)
    const year = Number(input)
    if (!/^\d{4}$/.test(input) || year < minBirthYear || year > maxBirthYear) {
      setInvalidYear(true)
      return
    }
    changeMonth(Temporal.PlainYearMonth.from({ year, month: monthDraft ?? month.month }))
  }

  function changeDraft(next: SavedPlace) {
    setDraft(next)
    setLocationError('')
  }

  function applyLocation(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const next = resolveCalendarLocation(draft)
      if (!location) changeMonth(monthFor(Temporal.Now.plainDateISO(next.timeZone)))
      setLocation(next)
      setLocationError('')
      if (locationDetails.current) locationDetails.current.open = false
    } catch (error) {
      if (!(error instanceof BirthInputError)) throw error
      setLocationError(error.code === 'timeZone' ? 'timeZone' : 'coordinates')
    }
  }

  return <main className="shell calendar-page" id="calendar">
    <div className="intro calendar-intro">
      <div><h1>{calendar.title}</h1><p>{calendar.legend}</p></div>
      {reportSelector}
    </div>
    <details className="panel calendar-location" ref={locationDetails} open={!location}>
      <summary>
        <span>{calendar.location}</span>
        {location && <span className="calendar-location-value">
          {location.place || `${number.format(location.latitude)}, ${number.format(location.longitude)}`} · {location.timeZone}
        </span>}
      </summary>
      <form className="calendar-location-form" onSubmit={applyLocation} noValidate>
        <PlaceSearch id="calendar-place" placeName={draft.place} copy={copy} label={copy.panchangaPlace} places={places}
          onSelect={changeDraft} onNameChange={place => changeDraft({ place, latitude: '', longitude: '', timeZone: '' })} />
        <CoordinatesInput id="calendar-coordinates" latitude={draft.latitude} longitude={draft.longitude} copy={copy}
          invalid={locationError === 'coordinates'} onChange={coordinates => changeDraft({ ...draft, ...coordinates })} />
        <div>
          <label htmlFor="calendar-time-zone">{copy.timeZone} <small>({copy.optional})</small></label>
          <input id="calendar-time-zone" value={draft.timeZone} lang="en" autoCapitalize="none" spellCheck={false}
            placeholder={suggestedTimeZone(draft.latitude, draft.longitude) || copy.automatic}
            aria-invalid={locationError === 'timeZone' || undefined} aria-describedby="calendar-zone-hint"
            onChange={event => changeDraft({ ...draft, timeZone: event.target.value })} />
          <p className="hint" id="calendar-zone-hint">{copy.timeZoneHint}</p>
        </div>
        {locationError && <p className="form-error" role="alert">{copy.error[locationError]}</p>}
        <div><button className="button primary" type="submit">{calendar.applyLocation}</button></div>
      </form>
    </details>
    {location && <section className="calendar-month-section" aria-labelledby="calendar-month-title">
      <div className="calendar-toolbar">
        <div className="calendar-month-navigation">
          <button type="button" className="button calendar-arrow" aria-label={calendar.previous} title={calendar.previous}
            disabled={month.equals(firstMonth)} onClick={() => changeMonth(month.subtract({ months: 1 }))}>‹</button>
          <h2 id="calendar-month-title" aria-live="polite">{monthLabel}</h2>
          <button type="button" className="button calendar-arrow" aria-label={calendar.next} title={calendar.next}
            disabled={month.equals(lastMonth)} onClick={() => changeMonth(month.add({ months: 1 }))}>›</button>
        </div>
        <form className="calendar-jump" onSubmit={jumpToMonth}>
          <label>
            <span className="visually-hidden">{calendar.month}</span>
            <select value={monthDraft ?? month.month} onChange={event => setMonthDraft(Number(event.target.value))}>
              {months.map((date, index) => <option key={index} value={index + 1}>{monthName.format(date)}</option>)}
            </select>
          </label>
          <label>
            <span className="visually-hidden">{calendar.year}</span>
            <input inputMode="numeric" maxLength={4} value={yearDraft ?? number.format(month.year)}
              aria-invalid={invalidYear || undefined} aria-describedby={invalidYear ? 'calendar-year-error' : undefined}
              onChange={event => { setYearDraft(event.target.value); setInvalidYear(false) }} />
          </label>
          <button type="submit" className="button">{calendar.go}</button>
          <button type="button" className="button" onClick={() => changeMonth(monthFor(today))}>{calendar.today}</button>
          {invalidYear && <p className="form-error" id="calendar-year-error" role="alert">
            {calendar.yearError.replace(/\d+/g, value => number.format(Number(value)))}
          </p>}
        </form>
      </div>
      {days ? <CalendarDays days={days} language={language} locale={locale} timeFormat={timeFormat} timeZone={location.timeZone}
        today={today.toString()} moonImage={moonImage} /> : <p className="form-error" role="alert">{calendar.error}</p>}
    </section>}
  </main>
}
