import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import { calculatePanchangaMonth } from '../astro/panchanga-calendar.ts'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import type { Digits, TimeFormat } from '../settings/settings.ts'
import { asciiDigits } from '../shared/digits.ts'
import AppPage from '../shared/AppPage.tsx'
import type { Language } from '../shared/language.ts'
import { mobileMessages } from '../mobile/mobileLanguage.ts'
import { MobileIcon } from '../mobile/MobileNavigation.tsx'
import { calendarMessages } from './calendarLanguage.ts'
import CalendarDays from './CalendarDays.tsx'
import './calendar.css'

const months = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(2026, index, 1)))
const firstMonth = Temporal.PlainYearMonth.from({ year: minBirthYear, month: 1 })
const lastMonth = Temporal.PlainYearMonth.from({ year: maxBirthYear, month: 12 })

function monthFor(date: Temporal.PlainDate) {
  if (date.year < minBirthYear) return firstMonth
  if (date.year > maxBirthYear) return lastMonth
  return date.toPlainYearMonth()
}

export default function PanchangaCalendar({ language, digits, timeFormat, dailyLocation, initialDate, locationTitle, dayHref }:
  { language: Language; digits: Digits; timeFormat: TimeFormat; dailyLocation: DailyLocationSelection;
    initialDate?: Temporal.PlainDate; locationTitle?: string; dayHref?: (date: string) => string }) {
  const calendar = calendarMessages[language]
  const mobileCopy = mobileMessages[language]
  const { location } = dailyLocation
  const today = Temporal.Now.plainDateISO(location?.timeZone)
  const [month, setMonth] = useState(() => monthFor(initialDate ?? today))
  const [yearDraft, setYearDraft] = useState<string | null>(null)
  const [monthDraft, setMonthDraft] = useState<number | null>(null)
  const [invalidYear, setInvalidYear] = useState(false)
  const [compactMonth, setCompactMonth] = useState(true)
  const [moonImage, setMoonImage] = useState<HTMLImageElement | null>(null)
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
    if (!location || locationTitle) return null
    try { return calculatePanchangaMonth(month, location) } catch (error) {
      console.error(error)
      return null
    }
  }, [location, locationTitle, month])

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

  return <AppPage title={locationTitle ?? calendar.title} description={!locationTitle && (compactMonth ? calendar.chooseDay : calendar.legend)}
    id={locationTitle ? 'location' : 'calendar'} className={locationTitle ? 'page-detail' : 'calendar-page'}>
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits}
      label={locationTitle ? undefined : calendar.location} expanded={!!locationTitle}
      onApply={(place, next) => {
        if (!location && !initialDate) changeMonth(monthFor(Temporal.Now.plainDateISO(next.timeZone)))
        dailyLocation.onApply(place, next)
      }} />
    {!locationTitle && location && <section className="calendar-month-section" aria-labelledby="calendar-month-title">
      <div className="panel calendar-toolbar">
        <div className="calendar-month-navigation">
          <button type="button" className="button calendar-arrow" aria-label={calendar.previous} title={calendar.previous}
            disabled={month.equals(firstMonth)} onClick={() => changeMonth(month.subtract({ months: 1 }))}><MobileIcon name="left" /></button>
          <h2 id="calendar-month-title" aria-live="polite">{monthLabel}</h2>
          <button type="button" className="button calendar-arrow" aria-label={calendar.next} title={calendar.next}
            disabled={month.equals(lastMonth)} onClick={() => changeMonth(month.add({ months: 1 }))}><MobileIcon name="right" /></button>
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
          <div className="calendar-jump-actions">
            <button type="submit" className="button">{calendar.go}</button>
            <button type="button" className="button" onClick={() => changeMonth(monthFor(today))}>{calendar.today}</button>
          </div>
          {invalidYear && <p className="form-error" id="calendar-year-error" role="alert">
            {calendar.yearError.replace(/\d+/g, value => number.format(Number(value)))}
          </p>}
        </form>
      </div>
      {days ? <>
        <div className="segments calendar-view-toggle" role="group" aria-label={calendar.title}>
          <button type="button" aria-pressed={compactMonth} onClick={() => setCompactMonth(true)}>{mobileCopy.monthView}</button>
          <button type="button" aria-pressed={!compactMonth} onClick={() => setCompactMonth(false)}>{mobileCopy.dayList}</button>
        </div>
        <div className={compactMonth ? 'calendar-days-compact' : 'calendar-days-list'}>
          <CalendarDays days={days} language={language} locale={locale} timeFormat={timeFormat} timeZone={location.timeZone}
            today={today.toString()} moonImage={moonImage} dayHref={dayHref} />
        </div>
      </> : <p className="form-error" role="alert">{calendar.error}</p>}
    </section>}
  </AppPage>
}
