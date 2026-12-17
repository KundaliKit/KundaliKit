import { Temporal } from '@js-temporal/polyfill'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import { calculateBirthTiming } from '../astro/birth-panchanga.ts'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import { millisecondsPerGhati, millisecondsPerVighati, millisecondsPerVipala, splitVedicTime } from '../astro/ghati-time.ts'
import { calculateDailyPanchanga, calculatePanchangaMoment, panchangaDateSample } from '../astro/panchanga-moment.ts'
import { calculateRiseSet } from '../astro/rise-set.ts'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import MoonDisc from '../calendar/MoonDisc.tsx'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import type { DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { formatHorizonTimes } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import { colors } from '../sky/planetArt.ts'
import DailyPanchangaTimeline from './DailyPanchangaTimeline.tsx'
import { MobileIcon, MobileLink } from './MobileNavigation.tsx'
import { mobileMessages } from './mobileLanguage.ts'
import { parseMobileDate, withBackLink } from './mobileRoute.ts'

const firstDate = Temporal.PlainDate.from({ year: minBirthYear, month: 1, day: 1 })
const lastDate = Temporal.PlainDate.from({ year: maxBirthYear, month: 12, day: 31 })
const horizonEvents = ['sunrise', 'sunset', 'moonrise', 'moonset'] as const
const clockModes = ['ghati', 'hora', 'kaala'] as const
const zodiacSymbols = '♈♉♊♋♌♍♎♏♐♑♒♓'
const ghatiTicks = Array.from({ length: 12 }, (_, index) => index * 5)

interface Props {
  view: 'home' | 'panchang' | 'clock' | 'planets'
  pageHash: string
  date?: string
  dailyLocation: DailyLocationSelection
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
  method: AyanamsaSelection
}

export default function MobileAstro({ view, pageHash, date: requestedDate, dailyLocation, language, digits, dateFormat, timeFormat, method }: Props) {
  const [now, setNow] = useState(Date.now)
  const [moonImage, setMoonImage] = useState<HTMLImageElement | null>(null)
  const words = mobileMessages[language]
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const ghati = ghatiMessages[language]
  const labels = birthPanchangaWords[language]
  const lunar = terms[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const { location, place } = dailyLocation
  const zone = location?.timeZone ?? 'UTC'
  const localAt = (epoch: number) => Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone)
  const today = localAt(now).toPlainDate()
  const parsedDate = parseMobileDate(requestedDate)
  const date = parsedDate ?? today
  const dateKey = date.toString()
  const current = date.equals(today)
  const liveMinute = current ? Math.floor(now / 60_000) * 60_000 : null
  const epoch = useMemo(() => liveMinute ?? panchangaDateSample(Temporal.PlainDate.from(dateKey), zone)?.getTime(), [dateKey, liveMinute, zone])

  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = window.setInterval(update, view === 'home' || view === 'clock' ? millisecondsPerVipala / 2 : 5000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [view])

  useEffect(() => {
    if (view !== 'home' && view !== 'panchang') return
    const image = new Image()
    image.onload = () => setMoonImage(image)
    image.src = `${import.meta.env.BASE_URL}calendar/moon.jpg`
    return () => { image.onload = null }
  }, [view])

  const moment = useMemo(() => !location || epoch === undefined || view === 'clock' ? null
    : calculatePanchangaMoment(new Date(epoch), method, Temporal.PlainDate.from(dateKey).dayOfWeek % 7), [dateKey, epoch, location, method, view])
  const day = useMemo(() => view === 'panchang' && location
    ? calculateDailyPanchanga(Temporal.PlainDate.from(dateKey), zone, method) : null, [dateKey, location, method, view, zone])
  const riseSet = useMemo(() => location && (view === 'home' || view === 'panchang')
    ? calculateRiseSet(dateKey, location) : null, [dateKey, location, view])
  // Use whole-second samples for solar-event searches and the live instant for the clock reading.
  const timingSecond = Math.floor(now / 1000) * 1000
  const timing = useMemo(() => location && (view === 'home' || view === 'clock')
    ? calculateBirthTiming({ ...location, instant: new Date(timingSecond) }) : null, [location, timingSecond, view])
  const elapsed = timing?.sunrise ? Math.max(0, now - timing.sunrise.getTime()) : null
  const ghatis = elapsed === null ? null : elapsed / millisecondsPerGhati
  const ticks = elapsed === null ? null : splitVedicTime(elapsed)
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const ghatiValue = ticks ? [ticks.ghati, ticks.vighati, ticks.vipala].map(value => padded.format(value)).join(':') : '—'
  const ghatiUnits = [ghati.ghati, ghati.vighati, ghati.vipala].join(' · ')
  const clockTime = (time: Temporal.ZonedDateTime, seconds = false) => formatClockTime(time.toPlainTime(), locale, timeFormat, seconds ? 'medium' : 'short')
  function eventLabel(event: Date) {
    const local = localAt(event.getTime())
    const wall = local.toPlainDateTime()
    const earlier = wall.toZonedDateTime(zone, { disambiguation: 'earlier' })
    const later = wall.toZonedDateTime(zone, { disambiguation: 'later' })
    return `${formatDateParts(local, dateFormat, locale)} · ${clockTime(local, true)}${earlier.offset !== later.offset ? ` (${local.offset})` : ''}`
  }

  const fullDate = date.toLocaleString(locale, { weekday: 'long', month: 'long', day: 'numeric' })
  const shortDate = formatDateParts(date, dateFormat, locale)
  const detailLink = (href: string) => withBackLink(href, pageHash)
  const planetHref = view === 'panchang' ? `#planets/panchang${parsedDate ? `/${dateKey}` : ''}` : '#planets/clock'
  const query = pageHash.split('?')[1]
  const dayHref = (day?: Temporal.PlainDate) => `#panchang${day ? `/${day}` : ''}${query ? `?${query}` : ''}`
  const title = view === 'home' ? words.todayPanchanga : view === 'panchang' ? words.panchanga : view === 'clock' ? words.clock : copy.positions
  const phase = moment?.phase
  const tithi = phase && lunar.tithis[phase.tithi === 29 ? 15 : phase.tithi % 15]
  const lunarMonth = moment?.lunarCalendar
  const month = lunarMonth && `${lunarMonth.kind === 'regular' ? '' : labels[lunarMonth.kind] + ' '}${labels.months[lunarMonth.month]}`
  const hero = phase && moment && <div className="mobile-hero-content">
    <div className="mobile-hero-heading">
      <div>
        <span className="mobile-hero-kicker">{lunar.pakshas[phase.paksha]}</span>
        <strong>{tithi}</strong><span>{month} · {labels.years[moment.lunarCalendar.year]}</span>
        {view === 'panchang' && epoch !== undefined && <span className="mobile-hero-sample">{words.atTime(clockTime(localAt(epoch)))}</span>}
      </div>
      <div className="mobile-moon"><MoonDisc fraction={moment.illuminated} waxing={phase.paksha === 0} image={moonImage}
        label={`${phase.paksha === 0 ? calendar.waxing : calendar.waning} · ${new Intl.NumberFormat(locale, { style: 'percent' }).format(moment.illuminated)} ${calendar.illuminated}`} /></div>
    </div>
    <dl className="mobile-hero-events">
      {horizonEvents.slice(0, 2).map(key => <div key={key}>
        <dt><MobileIcon name={key === 'sunrise' ? 'sunrise' : 'sunset'} />{copy[key]}</dt>
        <dd>{formatHorizonTimes(riseSet?.[key] ?? [], zone, locale, timeFormat, copy.noRiseSet)}</dd>
      </div>)}
    </dl>
  </div>

  return <AppPage key={view} title={title} className={view === 'home' ? 'home-page' : 'page-detail'}
    description={location && <>{fullDate}{(view === 'clock' || view === 'planets') && epoch !== undefined && ` · ${clockTime(localAt(view === 'clock' ? now : epoch), view === 'clock')}`}
      {view === 'clock' && <> <span className="mobile-live">{words.live}</span></>}</>}>
    <DailyLocationPanel {...dailyLocation} language={language} digits={digits} />
    {!location && place.latitude && <p className="form-error">{copy.invalidPlace}</p>}

    {view === 'home' && <>
      {hero && phase && <div className="home-summary">
        <a className="mobile-hero mobile-hero-link" href="#panchang">
          {hero}<span className="mobile-hero-action">{words.dailyDetails}<MobileIcon name="right" /></span>
        </a>
        <dl className="panel home-day-facts">
          <div><dt>{copy.nakshatra}</dt><dd>{lunar.nakshatras[phase.nakshatra]}</dd></div>
          <div><dt>{copy.yoga}</dt><dd>{lunar.yogas[phase.yoga]}</dd></div>
          <div><dt>{copy.karana}</dt><dd>{lunar.karanas[phase.karana]}</dd></div>
          <div><dt>{copy.moonrise}</dt><dd>{formatHorizonTimes(riseSet?.moonrise ?? [], zone, locale, timeFormat, copy.noRiseSet)}</dd></div>
        </dl>
      </div>}
      <section className="home-tools" aria-labelledby="home-tools-title">
        <h2 id="home-tools-title" className="mobile-section-title">{words.destinations}</h2>
        <div className="mobile-shortcuts">
          <a className="panel mobile-shortcut home-create" href="#horoscope">
            <span className="mobile-list-icon"><MobileIcon name="horoscope" /></span>
            <strong>{copy.title}</strong><MobileIcon name="right" />
          </a>
          <a className="panel mobile-shortcut" href="#calendar">
            <span className="mobile-list-icon"><MobileIcon name="calendar" /></span>
            <strong>{calendar.title}</strong><MobileIcon name="right" />
          </a>
          <a className="panel mobile-shortcut home-clock" href="#clock">
            <span className="mobile-list-icon"><MobileIcon name="clock" /></span><strong>{words.clock}</strong>
            <span className="mobile-shortcut-reading home-vedic-reading">{ghatiValue}</span><small>{ghatiUnits}</small>
          </a>
          <a className="panel mobile-shortcut" href={detailLink('#planets')}>
            <span className="mobile-list-icon"><MobileIcon name="planets" /></span><strong>{copy.positions}</strong>
            {phase && <><span className="mobile-shortcut-reading">{lunar.signs[phase.sign]}</span><small>{copy.moonSign}</small></>}
          </a>
        </div>
      </section>
    </>}

    {view === 'panchang' && location && <>
      <div className="mobile-date-controls">
        <a className="button" aria-label={words.previousDay} aria-disabled={date.equals(firstDate) || undefined}
          href={date.equals(firstDate) ? undefined : dayHref(date.subtract({ days: 1 }))}><MobileIcon name="left" /></a>
        <a className="button mobile-date-link" href={detailLink(`#calendar/${dateKey}`)} aria-label={`${calendar.title} · ${shortDate}`}>
          <MobileIcon name="calendar" />{shortDate}</a>
        <a className="button" aria-label={words.nextDay} aria-disabled={date.equals(lastDate) || undefined}
          href={date.equals(lastDate) ? undefined : dayHref(date.add({ days: 1 }))}><MobileIcon name="right" /></a>
        {!current && <a className="button" href={dayHref()}>{calendar.today}</a>}
      </div>
      {hero ? <section className="mobile-hero">{hero}</section> : <p className="panel mobile-inset">{calendar.skippedDate}</p>}
      {day && <DailyPanchangaTimeline day={day} date={date} timeZone={zone} language={language}
        locale={locale} timeFormat={timeFormat} now={current ? now : null} />}
      {!!moment && <div className="panel mobile-link-list">
        <MobileLink href={detailLink(planetHref)} icon="planets">{copy.positions}</MobileLink>
      </div>}
      {riseSet && moment && <div className="panel mobile-inset mobile-solar-times"><dl>
        {horizonEvents.slice(2).map(key => <div key={key}><dt>{copy[key]}</dt>
          <dd>{formatHorizonTimes(riseSet[key], zone, locale, timeFormat, copy.noRiseSet)}</dd></div>)}
      </dl></div>}
      <div className="panel mobile-link-list">
        <MobileLink href={detailLink('#panchanga-report')} icon="panchanga">{copy.calculatePanchanga}</MobileLink>
      </div>
    </>}

    {view === 'clock' && timing && <>
      <VedicDial language={language} number={number} ghatis={ghatis} ghatiValue={ghatiValue} ghatiUnits={ghatiUnits} timing={timing}
        planetHref={detailLink(planetHref)} />
      <div className="panel mobile-link-list">
        <MobileLink href={detailLink(planetHref)} icon="planets">{copy.positions}</MobileLink>
      </div>
      <div className="panel mobile-inset mobile-solar-times">
        <dl>
          <div><dt>{words.lastSunrise}</dt><dd>{timing.sunrise ? eventLabel(timing.sunrise) : labels.unavailable}</dd></div>
          <div><dt>{words.geometricSunset}</dt><dd>{timing.sunset ? eventLabel(timing.sunset) : labels.unavailable}</dd></div>
        </dl>
      </div>
      <div className="panel mobile-link-list">
        <MobileLink href={detailLink('#ghati')} icon="clock">{ghatiMessages[language].convertTitle}</MobileLink>
      </div>
    </>}

    {view === 'planets' && location && (moment ? <>
      <PlanetPositions planets={moment.planets} language={language} locale={locale} />
      <p className="mobile-note">{ayanamsaLabel(copy, method)}</p>
    </> : <p className="panel mobile-inset">{calendar.skippedDate}</p>)}
  </AppPage>
}

function dialPoint(degrees: number, radius: number): CSSProperties {
  const radians = degrees * Math.PI / 180
  return { left: `${50 + radius * Math.sin(radians)}%`, top: `${50 - radius * Math.cos(radians)}%` }
}

function VedicDial({ language, number, ghatis, ghatiValue, ghatiUnits, timing, planetHref }:
  { language: Language; number: Intl.NumberFormat; ghatis: number | null; ghatiValue: string; ghatiUnits: string;
    timing: ReturnType<typeof calculateBirthTiming>; planetHref: string }) {
  const [mode, setMode] = useState<typeof clockModes[number]>('ghati')
  const words = mobileMessages[language]
  const labels = birthPanchangaWords[language]
  const lunar = terms[language]
  const ghati = ghatiMessages[language]
  const activePlanet = mode === 'hora' ? timing.hora?.lord : timing.kaala
  const progress = ghatis === null ? 0 : (ghatis % 60) * 6
  return <section className="panel mobile-clock-card">
    <div className="mobile-clock-dial" style={{ '--dial-progress': `${progress}deg` } as CSSProperties}>
      {ghatiTicks.map(tick => <span className="mobile-clock-tick" data-elapsed={tick * 6 < progress || undefined}
        style={dialPoint(tick * 6, 43)} key={tick} aria-hidden="true">{number.format(tick)}</span>)}
      {ghatis !== null && <span className="mobile-clock-dot" style={dialPoint(progress, 49)} aria-hidden="true" />}
      <div className="mobile-clock-center">
        <span>{mode === 'ghati' ? ghatiUnits : mode === 'hora' ? labels.hora : labels.kaala}</span>
        <strong className={mode === 'ghati' ? 'mobile-vedic-reading' : undefined}>
          {mode === 'ghati' ? ghatiValue : activePlanet ? lunar.planets[activePlanet] : '—'}
        </strong>
        {mode === 'hora' && timing.hora && <small>{lunar.signs[timing.hora.sign]}</small>}
      </div>
    </div>
    <div className="segments mobile-clock-modes" role="group" aria-label={words.clock}>
      {clockModes.map(choice => <button type="button" key={choice} aria-pressed={mode === choice}
        onClick={() => setMode(choice)}>{choice === 'ghati' ? ghati.ghati : words[choice]}</button>)}
    </div>
    <p className="mobile-note">{ghatis === null ? ghati.noSunrise : words.sinceSunrise}</p>
    {mode === 'ghati' && ghatis !== null && <p className="mobile-note">
      {ghati.clockUnits(number.format(millisecondsPerVighati / 1000), number.format(millisecondsPerVipala / 1000))}
    </p>}
    {mode !== 'ghati' && activePlanet && <a className="mobile-clock-planets"
      href={`${planetHref}&planet=${activePlanet}`}>{messages[language].positions}<MobileIcon name="right" /></a>}
  </section>
}

function PlanetPositions({ planets, language, locale }:
  { planets: ReturnType<typeof calculatePanchangaMoment>['planets']; language: Language; locale: string }) {
  const fromUrl = new URLSearchParams(location.hash.split('?')[1]).get('planet')
  const [selected, setSelected] = useState<PlanetId>(planets.find(planet => planet.id === fromUrl)?.id ?? 'moon')
  const copy = messages[language]
  const words = terms[language]
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const degrees = (angle: number) => {
    const minutes = Math.floor(angle * 60)
    return `${number.format(Math.floor(minutes / 60))}° ${number.format(minutes % 60)}′`
  }
  const active = planets.find(planet => planet.id === selected)!
  const moon = planets.find(planet => planet.id === 'moon')!
  const details = useRef<HTMLDivElement>(null)
  function planetArt(id: PlanetId) {
    return id === 'rahu' || id === 'ketu' ? <span aria-hidden="true">{id === 'rahu' ? '☊' : '☋'}</span>
      : <img alt="" loading="lazy" src={`${import.meta.env.BASE_URL}sky/${id}.jpg`} />
  }
  return <>
    <section className="panel mobile-wheel-panel">
      <div className="mobile-zodiac-wheel">
        {words.signs.map((sign, index) => <div key={sign} className="mobile-zodiac-sign"
          style={dialPoint(index * 30 + 15, 44)} title={sign} aria-hidden="true">{zodiacSymbols[index]}&#xFE0E;</div>)}
        {planets.map(planet => {
          const peers = planets.filter(candidate => candidate.sign === planet.sign).sort((a, b) => a.longitude - b.longitude)
          const index = peers.findIndex(candidate => candidate.id === planet.id)
          const rowSize = Math.ceil(peers.length / 2)
          const row = Math.floor(index / rowSize)
          const count = Math.min(rowSize, peers.length - row * rowSize)
          const angle = planet.sign * 30 + 15 + (index % rowSize - (count - 1) / 2) * (24 / count)
          return <button type="button" className="mobile-planet-marker" key={planet.id}
            style={{ ...dialPoint(angle, 34 - row * 10), '--planet-tint': colors[planet.id],
              '--planet-scale': peers.length > 3 ? .76 : 1 } as CSSProperties}
            aria-pressed={selected === planet.id} aria-label={words.planets[planet.id]}
            onClick={() => setSelected(planet.id)}>{words.planetShort[planet.id]}</button>
        })}
        <div className="mobile-zodiac-center"><small>{copy.moonSign}</small><strong>{words.signs[moon.sign]}</strong></div>
      </div>
      <div className="mobile-planet-details" aria-live="polite" tabIndex={-1} ref={details}>
        <span className="mobile-planet-art">{planetArt(active.id)}</span>
        <div><h2>{words.planets[active.id]}</h2><p>{words.signs[active.sign]} · {degrees(active.longitude % 30)}</p></div>
        <dl>
          <div><dt>{copy.position}</dt><dd>{degrees(active.longitude)}</dd></div>
          <div><dt>{copy.nakshatra}</dt><dd>{words.nakshatras[active.nakshatra]} · {copy.pada} {number.format(active.pada)}</dd></div>
          <div><dt>{copy.motion}</dt><dd>{active.retrograde ? copy.retrograde : copy.direct}</dd></div>
        </dl>
      </div>
    </section>
    <div className="panel mobile-planet-list" role="group" aria-label={copy.positions}>
      {planets.map(planet => <button key={planet.id} type="button" aria-pressed={planet.id === selected}
        onClick={() => {
          setSelected(planet.id)
          details.current?.focus()
        }}>
        <span className="mobile-planet-art">{planetArt(planet.id)}</span>
        <span><strong>{words.planets[planet.id]}</strong><small>{words.nakshatras[planet.nakshatra]}</small></span>
        <span className="mobile-planet-degree"><strong>{words.signs[planet.sign]}</strong><small>{degrees(planet.longitude % 30)}</small></span>
      </button>)}
    </div>
  </>
}
