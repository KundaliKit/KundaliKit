import { Temporal } from '@js-temporal/polyfill'
import { useMemo, useState } from 'react'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import { calculateEclipses, eclipseContactSunrises, isObservable, lunarEclipseDetails, type Eclipse, type EclipseContactId } from '../astro/eclipses.ts'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import { MobileIcon } from '../mobile/MobileNavigation.tsx'
import type { DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { readStoredValue, writeStoredValue } from '../settings/storage.ts'
import { birthPanchangaWords, ghatiParts } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import { displayedCoverage, headlinePeak } from './eclipseDisplay.ts'
import { eclipseMessages } from './eclipseLanguage.ts'
import LunarEclipseDetails, { LunarEclipseDiagram } from './LunarEclipseDetails.tsx'
import './eclipses.css'

interface Props {
  dailyLocation: DailyLocationSelection
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
  method: AyanamsaSelection
  /** The year from the address, such as 2027; the current year when missing or out of range. */
  year?: string
}

const filterKey = 'eclipse-filter'

export default function EclipsePage({ dailyLocation, language, digits, dateFormat, timeFormat, method, year }: Props) {
  const copy = messages[language]
  const { place, location } = dailyLocation
  return <AppPage title={eclipseMessages[language].title} className="eclipse-page" id="eclipses">
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits} />
    {location
      ? <EclipseYear key={JSON.stringify(location)} place={place.place} location={location} language={language} digits={digits}
        dateFormat={dateFormat} timeFormat={timeFormat} method={method} year={year} />
      : place.latitude && <p className="form-error">{copy.invalidPlace}</p>}
  </AppPage>
}

function EclipseYear({ place, location, language, digits, dateFormat, timeFormat, method, year: requested }:
  Omit<Props, 'dailyLocation'> & { place: string; location: NonNullable<DailyLocationSelection['location']> }) {
  const copy = messages[language]
  const words = eclipseMessages[language]
  const lunar = terms[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
  const zone = location.timeZone
  const [now] = useState(() => Date.now())
  const [showAll, setShowAll] = useState(() => readStoredValue(filterKey) === 'all')
  const currentYear = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(zone).year
  const asked = /^\d{4}$/.test(requested ?? '') ? Number(requested) : NaN
  const year = Math.min(maxBirthYear, Math.max(minBirthYear, asked >= minBirthYear && asked <= maxBirthYear ? asked : currentYear))
  const methodKey = JSON.stringify(method)
  const eclipses = useMemo(() => calculateEclipses(year, location, method), [year, location, methodKey])
  const localAt = (epoch: number) => Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone)
  const clock = (value: Temporal.ZonedDateTime, style: 'short' | 'medium' = 'short') => formatClockTime(value.toPlainTime(), locale, timeFormat, style)
  const ghati = (milliseconds: number) => birthPanchangaWords[language].ghatiShort(...ghatiParts(milliseconds, locale))
  const hourUnit = new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour' })
  const minuteUnit = new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute' })
  const observable = eclipses.filter(isObservable)
  const shown = showAll ? eclipses : observable
  const nextPeak = shown.find(eclipse => eclipse.peak > now)?.peak
  const solarCount = eclipses.filter(eclipse => eclipse.body === 'sun').length
  const visibility = { full: words.visible, partial: words.partlyVisible, none: words.notVisible }

  function durationLabel(milliseconds: number) {
    const durationMinutes = Math.round(milliseconds / 60_000)
    const hours = Math.floor(durationMinutes / 60)
    const minutes = durationMinutes % 60
    return hours > 0 ? `${hourUnit.format(hours)} ${minuteUnit.format(minutes)}` : minuteUnit.format(minutes)
  }

  function contactLabel(eclipse: Eclipse, id: EclipseContactId) {
    const annular = (eclipse.localType ?? eclipse.type) === 'annular'
    return words.contacts[annular && id === 'totalBegin' ? 'annularBegin' : annular && id === 'totalEnd' ? 'annularEnd' : id]
  }

  return <>
    <div className="mobile-date-controls eclipse-years">
      <a className="button" aria-label={words.previousYear} aria-disabled={year <= minBirthYear || undefined}
        href={year <= minBirthYear ? undefined : `#eclipses/${year - 1}`}><MobileIcon name="left" /></a>
      <h2 className="eclipse-year" aria-live="polite">{number.format(year)}</h2>
      <a className="button" aria-label={words.nextYear} aria-disabled={year >= maxBirthYear || undefined}
        href={year >= maxBirthYear ? undefined : `#eclipses/${year + 1}`}><MobileIcon name="right" /></a>
      {year !== currentYear && <a className="button" href="#eclipses">{words.thisYear}</a>}
    </div>
    <p className="mobile-note eclipse-summary">
      {words.summary(number.format(year), number.format(eclipses.length), number.format(solarCount), number.format(eclipses.length - solarCount), number.format(observable.length))}
    </p>
    <div className="segments eclipse-filter" role="group" aria-label={words.filterLabel}>
      {([[false, words.visibleOnly, observable.length], [true, words.showAll, eclipses.length]] as const).map(([all, label, count]) =>
        <button type="button" key={label} aria-pressed={showAll === all} onClick={() => {
          setShowAll(all)
          writeStoredValue(filterKey, all ? 'all' : 'visible')
        }}>{label} ({number.format(count)})</button>)}
    </div>
    {shown.length === 0 && <p className="panel mobile-inset">{words.noneHere(place, number.format(year))}</p>}
    <ol className="eclipse-list">
      {shown.map(eclipse => {
        const headline = headlinePeak(eclipse)
        const peak = localAt(headline.time).round({ smallestUnit: 'minute', roundingMode: 'halfExpand' })
        const sunrises = eclipseContactSunrises(eclipse.contacts, location)
        const lunarDetails = lunarEclipseDetails(eclipse, sunrises, method)
        // The Sparsha–Moksha span excludes the Moon's penumbral contacts.
        const start = eclipse.contacts.find(contact => contact.id === 'partialBegin')
        const end = eclipse.contacts.find(contact => contact.id === 'partialEnd')
        const duration = start && end ? end.time - start.time : null
        const totalBegin = lunarDetails && eclipse.contacts.find(contact => contact.id === 'totalBegin')
        const totalEnd = lunarDetails && eclipse.contacts.find(contact => contact.id === 'totalEnd')
        const totality = totalBegin && totalEnd ? totalEnd.time - totalBegin.time : null
        // Name the eclipse by what is seen here: a globally total eclipse can be only partial from this place.
        const title = `${words.types[eclipse.localType ?? eclipse.type]} ${eclipse.body === 'sun' ? words.solar : words.lunar}`
        const completed = Math.max(eclipse.peak, ...eclipse.contacts.map(contact => contact.time)) < now
        const headingId = `eclipse-${eclipse.peak}`

        function contactTime(time: number) {
          const local = localAt(time)
          const otherDay = !local.toPlainDate().equals(peak.toPlainDate())
          return <time dateTime={new Date(time).toISOString()}>
            {otherDay && `${formatDateParts(local, dateFormat, locale)} `}{clock(local, 'medium')}
          </time>
        }

        function diagramContactTime(time: number) {
          const local = localAt(time).round({ smallestUnit: 'minute', roundingMode: 'halfExpand' })
          return <time className="eclipse-shadow-time" dateTime={new Date(time).toISOString()}>
            <span>{formatDateParts(local, dateFormat, locale)}</span>{' '}
            <span>{clock(local)}</span>
          </time>
        }

        const facts = <dl className="eclipse-facts">
          <div><dt>{words.rashi}</dt><dd>{lunar.signs[eclipse.sign]}</dd></div>
          <div><dt>{copy.nakshatra}</dt><dd>{lunar.nakshatras[eclipse.nakshatra]} · {copy.pada} {number.format(eclipse.pada)}</dd></div>
          {eclipse.localType && <div><dt>{words.worldwide}</dt><dd>{words.types[eclipse.type]}</dd></div>}
          {eclipse.obscuration !== null && <div>
            <dt>{eclipse.body === 'sun' ? words.coverSun : words.coverMoon}</dt><dd>{percent.format(displayedCoverage(eclipse, eclipse.obscuration))}</dd></div>}
        </dl>

        return <li key={eclipse.peak}>
          <article className="panel eclipse-card" aria-labelledby={headingId} data-visibility={eclipse.visibility}>
            <header data-diagram={!!lunarDetails || undefined}>
              {!lunarDetails && <span className="eclipse-icon" data-body={eclipse.body} data-type={eclipse.localType ?? eclipse.type} aria-hidden="true" />}
              <div>
                <h3 id={headingId}>{title}</h3>
                <p>{peak.toPlainDate().toLocaleString(locale, { weekday: 'short' })}, {formatDateParts(peak, dateFormat, locale)} · {headline.worldwide ? words.worldwideTime(clock(peak)) : words.peakTime(clock(peak))}{headline.belowHorizon && ` (${words.belowHorizon})`}</p>
              </div>
              <span className="eclipse-badges">
                {eclipse.peak === nextPeak && <span className="eclipse-badge" data-kind="next">{words.next}</span>}
                {completed && <span className="eclipse-badge" data-kind="completed">{words.completed}</span>}
                <span className="eclipse-badge" data-visibility={eclipse.visibility}>{visibility[eclipse.visibility]}</span>
              </span>
            </header>
            {lunarDetails && start && end ? <LunarEclipseDiagram details={lunarDetails} language={language} locale={locale}
              total={eclipse.type === 'total'} duration={durationLabel(end.time - start.time)}
              sparshaTime={<>{diagramContactTime(start.time)}{start.altitude <= 0 && <small>{words.belowHorizon}</small>}</>}
              mokshaTime={<>{diagramContactTime(end.time)}{end.altitude <= 0 && <small>{words.belowHorizon}</small>}</>}
            /> : facts}
            {eclipse.contacts.length > 0 && <details className="eclipse-timings">
              <summary>{words.timings(place)}</summary>
              {sunrises.some(Boolean) && <p className="eclipse-timing-note">{words.ghatiOrigin}</p>}
              <ol>
                {eclipse.contacts.map((contact, index) => {
                  const sunrise = sunrises[index]
                  return <li key={contact.id} data-peak={contact.id === 'peak' || undefined} data-below={contact.altitude <= 0 || undefined}>
                    <span>{contactLabel(eclipse, contact.id)}</span>
                    <span className="eclipse-time">{contactTime(contact.time)}
                      {sunrise && <small>{ghati(contact.time - sunrise.getTime())}</small>}
                      {contact.altitude <= 0 && <small>{words.belowHorizon}</small>}</span>
                  </li>
                })}
              </ol>
              {((!lunarDetails && duration !== null) || totality !== null) && <dl className="eclipse-facts eclipse-duration">
                {!lunarDetails && duration !== null && <div><dt>{words.eclipseDuration}</dt><dd>{durationLabel(duration)}</dd></div>}
                {totality !== null && <div><dt>{words.totalityDuration}</dt><dd>{durationLabel(totality)}</dd></div>}
              </dl>}
              {lunarDetails && <div className="eclipse-lunar-details">
                {facts}
                <LunarEclipseDetails details={lunarDetails} language={language} locale={locale} dateFormat={dateFormat} timeZone={zone} />
              </div>}
            </details>}
          </article>
        </li>
      })}
    </ol>
    {!showAll && eclipses.length > shown.length && <p className="mobile-note">{words.hidden(number.format(eclipses.length - shown.length))}</p>}
    <p className="mobile-note">{words.note(zone)}</p>
  </>
}
