import { Temporal } from '@js-temporal/polyfill'
import { lazy, memo, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import { calculateBirthTiming } from '../astro/birth-panchanga.ts'
import { calculateVedicDayClock } from '../astro/day-segments.ts'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import { civilDayWindows } from '../astro/civil-days.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import { millisecondsPerVipala, splitVedicTime } from '../astro/ghati-time.ts'
import { calculateDailyPanchanga, calculatePanchangaMoment, panchangaDateSample } from '../astro/panchanga-moment.ts'
import { livePanchangaSample, lunarChanges, rashiChanges } from '../astro/rashi.ts'
import { calculateRiseSet } from '../astro/rise-set.ts'
import DailyLocationPanel, { type DailyLocationSelection } from '../calculator/DailyLocationPanel.tsx'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import type { ChartStyle, DateFormat, Digits, TimeFormat } from '../settings/settings.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { localizeDigits } from '../shared/digits.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import AppPage from '../shared/AppPage.tsx'
import { colors } from '../sky/planetArt.ts'
import DailyPanchangaCard from './DailyPanchangaCard.tsx'
import DailyPanchangaTimeline from './DailyPanchangaTimeline.tsx'
import VedicClock from './VedicClock.tsx'
import { clockMessages } from './clockLanguage.ts'
import { MobileIcon, MobileLink } from './MobileNavigation.tsx'
import { mobileMessages } from './mobileLanguage.ts'
import { parseMobileDate, withBackLink } from './mobileRoute.ts'

const CalendarMonth = memo(lazy(() => import('../calendar/CalendarMonth.tsx')))
const LiveRashiChakra = memo(lazy(() => import('./LiveRashiChakra.tsx')))

const firstDate = Temporal.PlainDate.from({ year: minBirthYear, month: 1, day: 1 })
const lastDate = Temporal.PlainDate.from({ year: maxBirthYear, month: 12, day: 31 })
const zodiacSymbols = '♈♉♊♋♌♍♎♏♐♑♒♓'

interface Props {
  view: 'home' | 'panchang' | 'clock' | 'planets'
  pageHash: string
  date?: string
  dailyLocation: DailyLocationSelection
  language: Language
  digits: Digits
  dateFormat: DateFormat
  timeFormat: TimeFormat
  chartStyle: ChartStyle
  method: AyanamsaSelection
}

export default function MobileAstro({ view, pageHash, date: requestedDate, dailyLocation, language, digits, dateFormat, timeFormat, method, chartStyle }: Props) {
  const [now, setNow] = useState(Date.now)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const calendarId = useId()
  const calendarToggle = useRef<HTMLButtonElement>(null)
  const words = mobileMessages[language]
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const ghati = ghatiMessages[language]
  const labels = birthPanchangaWords[language]
  const locale = `${language}-IN-u-nu-${digits}`
  const { location, place } = dailyLocation
  const zone = location?.timeZone ?? 'UTC'
  const localAt = (epoch: number) => Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone)
  const today = localAt(now).toPlainDate()
  const parsedDate = parseMobileDate(requestedDate)
  const date = parsedDate ?? today
  const dateKey = date.toString()
  const current = date.equals(today)
  const windows = useMemo(() => current && view !== 'clock' && location
    ? civilDayWindows(Temporal.PlainDate.from(dateKey), 1, zone)[0] : [], [current, dateKey, zone, location, view])
  const todayWindow = windows.find(({ start, end }) => start <= now && now < end)
  const changes = useMemo(() => view === 'home' && todayWindow && location
    ? rashiChanges(todayWindow.start, todayWindow.end, location, method) : null, [view, todayWindow, location, method])
  const lunar = useMemo(() => changes ?? (todayWindow && lunarChanges(todayWindow.start, todayWindow.end, method)),
    [changes, todayWindow, method])
  const liveSample = lunar ? livePanchangaSample(now, lunar) : current ? Math.floor(now / 60_000) * 60_000 : null
  const epoch = useMemo(() => liveSample ?? panchangaDateSample(Temporal.PlainDate.from(dateKey), zone)?.getTime(), [dateKey, liveSample, zone])

  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = window.setInterval(update, view === 'home' || view === 'clock' ? millisecondsPerVipala / 2 : 5000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [view])

  const moment = useMemo(() => !location || epoch === undefined || view === 'clock' ? null
    : calculatePanchangaMoment(new Date(epoch), method, Temporal.PlainDate.from(dateKey).dayOfWeek % 7), [dateKey, epoch, location, method, view])
  const day = useMemo(() => view === 'panchang' && location
    ? calculateDailyPanchanga(Temporal.PlainDate.from(dateKey), zone, method, location) : null,
    [dateKey, location, method, view, zone])
  const riseSet = useMemo(() => location && (view === 'home' || view === 'panchang')
    ? calculateRiseSet(dateKey, location) : null, [dateKey, location, view])
  // Use whole-second samples for solar-event searches and the live instant for the clock reading.
  const timingSecond = Math.floor(now / 1000) * 1000
  const timing = useMemo(() => location && (view === 'home' || (view === 'clock' && current))
    ? calculateBirthTiming({ ...location, instant: new Date(timingSecond) }) : null, [location, timingSecond, view, current])
  const elapsed = timing?.sunrise ? Math.max(0, now - timing.sunrise.getTime()) : null
  const ticks = elapsed === null ? null : splitVedicTime(elapsed)
  // The segments belong to one Vedic day, so they only change when a new sunrise begins.
  const sunriseKey = timing?.sunrise?.getTime()
  // Another day has no "now": its clock is the Vedic day around that date's noon, without a hand or live reading.
  const clockKey = current ? sunriseKey : epoch
  const vedicClock = useMemo(() => view === 'clock' && location && clockKey !== undefined
    ? calculateVedicDayClock(new Date(current ? timingSecond : clockKey), { ...location, timeZone: zone }) : null, [location, clockKey, view, zone, current])
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const ghatiValue = ticks ? [ticks.ghati, ticks.vighati, ticks.vipala].map(value => padded.format(value)).join(':') : '—'
  const ghatiUnits = [ghati.ghati, ghati.vighati, ghati.vipala].join(' · ')
  const clockTime = (time: Temporal.ZonedDateTime, seconds = false) => formatClockTime(time.toPlainTime(), locale, timeFormat, seconds ? 'medium' : 'short')
  function eventLabel(event: Date) {
    const local = localAt(event.getTime())
    const wall = local.toPlainDateTime()
    const earlier = wall.toZonedDateTime(zone, { disambiguation: 'earlier' })
    const later = wall.toZonedDateTime(zone, { disambiguation: 'later' })
    return `${formatDateParts(local, dateFormat, locale)} · ${clockTime(local, true)}${earlier.offset !== later.offset ? ` (${localizeDigits(local.offset, locale)})` : ''}`
  }

  const fullDate = date.toLocaleString(locale, { weekday: 'long', month: 'long', day: 'numeric' })
  const shortDate = formatDateParts(date, dateFormat, locale)
  const detailLink = (href: string) => withBackLink(href, pageHash)
  const planetHref = view === 'panchang' ? `#planets/panchang${parsedDate ? `/${dateKey}` : ''}`
    : current ? '#planets/clock' : `#planets/panchang/${dateKey}`
  const query = pageHash.split('?')[1]
  const dayHref = (day?: Temporal.PlainDate) => `#${view === 'clock' ? 'clock' : 'panchang'}${day ? `/${day}` : ''}${query ? `?${query}` : ''}`
  // The live clock re-renders this page several times a second, so the calendar (costly to draw) gets stable props and
  // is memoized: it only redraws when the day, view or place changes.
  const calendarDate = useMemo(() => Temporal.PlainDate.from(dateKey), [dateKey])
  const calendarDayHref = useCallback((isoDate: string) => `#${view === 'clock' ? 'clock' : 'panchang'}/${isoDate}${query ? `?${query}` : ''}`, [view, query])
  const title = view === 'home' ? words.todayPanchanga : view === 'panchang' ? words.panchanga : view === 'clock' ? words.clock : copy.positions
  const locationPanel = <DailyLocationPanel {...dailyLocation} language={language} digits={digits} />
  const card = (view === 'home' || view === 'panchang') && location && moment && riseSet && epoch !== undefined
    && <DailyPanchangaCard language={language} digits={digits} timeFormat={timeFormat} dateFormat={view === 'home' ? dateFormat : undefined} date={date} zone={zone} location={location}
      moment={moment} epoch={epoch} riseSet={riseSet} now={current ? now : null} place={locationPanel}
      className={view === 'home' ? 'home-hero' : undefined} />

  const moon = moment?.planets.find(planet => planet.id === 'moon')

  const dayRise = current ? timing?.sunrise : vedicClock && new Date(vedicClock.sunrise)
  const daySet = current ? timing?.sunset : vedicClock && new Date(vedicClock.sunset)
  const dateControls = location && (view === 'panchang' || view === 'clock') && <>
    <div className="mobile-date-controls">
      <a className="button" aria-label={words.previousDay} aria-disabled={date.equals(firstDate) || undefined}
        href={date.equals(firstDate) ? undefined : dayHref(date.subtract({ days: 1 }))}><MobileIcon name="left" /></a>
      <button type="button" className="button mobile-date-link" ref={calendarToggle} aria-expanded={calendarOpen} aria-controls={calendarId}
        aria-label={`${calendar.title} · ${shortDate}`} onClick={() => setCalendarOpen(open => !open)}>
        <MobileIcon name="calendar" />{shortDate}<MobileIcon name={calendarOpen ? 'up' : 'down'} /></button>
      <a className="button" aria-label={words.nextDay} aria-disabled={date.equals(lastDate) || undefined}
        href={date.equals(lastDate) ? undefined : dayHref(date.add({ days: 1 }))}><MobileIcon name="right" /></a>
      {!current && <a className="button" href={dayHref()}>{calendar.today}</a>}
    </div>
    <div id={calendarId} className="calendar-disclosure" hidden={!calendarOpen}
      // Choosing a day shows that day's Panchanga; modified clicks open it elsewhere and leave the calendar alone.
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        if (!(event.target as Element).closest('.calendar-day a')) return
        setCalendarOpen(false)
        calendarToggle.current?.focus({ preventScroll: true })
      }}>
      {calendarOpen && <Suspense fallback={<p className="panel mobile-inset" role="status">{copy.working}</p>}>
        <CalendarMonth language={language} digits={digits} timeFormat={timeFormat} location={location}
          initialDate={calendarDate} selectedDate={dateKey} dayHref={calendarDayHref} />
      </Suspense>}
    </div>
  </>

  return <AppPage key={view} title={title} className={view === 'home' ? 'home-page' : 'page-detail'} hideHeading={view === 'home'}
    description={location && view !== 'home' && <>{fullDate}{(view === 'clock' ? current : view === 'planets') && epoch !== undefined && ` · ${clockTime(localAt(view === 'clock' ? now : epoch), view === 'clock')}`}
      {view === 'clock' && current && <> <span className="mobile-live">{words.live}</span></>}</>}>
    {!card && locationPanel}
    {!location && place.latitude && <p className="form-error">{copy.invalidPlace}</p>}

    {view === 'home' && <>
      {card}
      {location && todayWindow && changes && <Suspense fallback={<p className="panel mobile-inset" role="status">{copy.working}</p>}>
        <LiveRashiChakra key={`${todayWindow.start}-${location.latitude}-${location.longitude}-${zone}`}
          window={todayWindow} changes={changes} location={location} place={place.place} method={method}
          language={language} locale={locale} dateFormat={dateFormat} timeFormat={timeFormat} chartStyle={chartStyle} />
      </Suspense>}
      <section className="home-tools" aria-label={words.destinations}>
        <div className="mobile-shortcuts">
          <a className="panel mobile-shortcut home-create" href="#horoscope">
            <span className="mobile-list-icon"><MobileIcon name="horoscope" /></span>
            <strong>{copy.title}</strong><MobileIcon name="right" />
          </a>
          <a className="panel mobile-shortcut home-clock" href="#clock">
            <span className="mobile-list-icon"><MobileIcon name="clock" /></span><strong>{words.clock}</strong>
            <span className="mobile-shortcut-reading home-vedic-reading">{ghatiValue}</span><small>{ghatiUnits}</small>
            <span className="mobile-shortcut-reading home-vedic-reading">{location ? clockTime(localAt(now), true) : '—'}</span><small>{clockMessages[language].standardTime}</small>
          </a>
          <a className="panel mobile-shortcut home-planets" href="#planets">
            <span className="mobile-list-icon"><MobileIcon name="planets" /></span><strong>{copy.positions}</strong>
            {moon && <><span className="mobile-shortcut-reading">{terms[language].signs[moon.sign]}</span><small>{terms[language].planets.moon}</small></>}
            <MobileIcon name="right" />
          </a>
        </div>
      </section>
    </>}

    {dateControls}
    {view === 'panchang' && location && <>
      {card || <p className="panel mobile-inset">{calendar.skippedDate}</p>}
      {day && <DailyPanchangaTimeline day={day} date={date} timeZone={zone} language={language}
        locale={locale} timeFormat={timeFormat} now={current ? now : null} />}
      {!!moment && <div className="panel mobile-link-list">
        <MobileLink href={detailLink(planetHref)} icon="planets">{copy.positions}</MobileLink>
      </div>}
    </>}

    {view === 'clock' && location && <>
      {vedicClock ? <VedicClock key={vedicClock.sunrise} language={language} clock={vedicClock} now={current ? now : null} dateLabel={shortDate}
        locale={locale} timeFormat={timeFormat} planetHref={detailLink(planetHref)} /> : <p className="panel mobile-inset">{ghati.noSunrise}</p>}
      <div className="panel mobile-link-list">
        <MobileLink href={detailLink(planetHref)} icon="planets">{copy.positions}</MobileLink>
      </div>
      <div className="panel mobile-inset mobile-solar-times">
        <dl>
          <div><dt>{current ? words.lastSunrise : labels.geometricSunrise}</dt><dd>{dayRise ? eventLabel(dayRise) : labels.unavailable}</dd></div>
          <div><dt>{words.geometricSunset}</dt><dd>{daySet ? eventLabel(daySet) : labels.unavailable}</dd></div>
        </dl>
      </div>
      <div className="panel mobile-link-list">
        <MobileLink href={detailLink('#ghati')} icon="clock">{ghatiMessages[language].convertTitle}</MobileLink>
      </div>
    </>}

    {view === 'planets' && location && (moment ? <>
      <PlanetPositions planets={moment.planets} language={language} locale={locale} />
    </> : <p className="panel mobile-inset">{calendar.skippedDate}</p>)}
  </AppPage>
}

function dialPoint(degrees: number, radius: number): CSSProperties {
  const radians = degrees * Math.PI / 180
  return { left: `${50 + radius * Math.sin(radians)}%`, top: `${50 - radius * Math.cos(radians)}%` }
}

type PlanetMoment = ReturnType<typeof calculatePanchangaMoment>['planets'][number]

const planetGroups = [
  { id: 'luminaries', ids: ['sun', 'moon'] },
  { id: 'tara', ids: ['mars', 'mercury', 'jupiter', 'venus', 'saturn'] },
  { id: 'shadow', ids: ['rahu', 'ketu'] },
] as const satisfies readonly { id: string; ids: readonly PlanetId[] }[]

function PlanetPositions({ planets, language, locale }:
  { planets: PlanetMoment[]; language: Language; locale: string }) {
  const fromUrl = new URLSearchParams(location.hash.split('?')[1]).get('planet')
  const [selected, setSelected] = useState<PlanetId>(planets.find(planet => planet.id === fromUrl)?.id ?? 'moon')
  const copy = messages[language]
  const words = terms[language]
  const text = mobileMessages[language].planets
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const degrees = (angle: number) => {
    const minutes = Math.floor(angle * 60)
    return `${number.format(Math.floor(minutes / 60))}° ${number.format(minutes % 60)}′`
  }
  const active = planets.find(planet => planet.id === selected)!
  const moon = planets.find(planet => planet.id === 'moon')!
  const details = useRef<HTMLDivElement>(null)
  const names = (list: PlanetMoment[]) => list.length ? list.map(planet => words.planets[planet.id]).join(', ') : text.none
  // Rahu and Ketu are always vakri, so the summary only lists planets whose motion can change.
  const vakri = planets.filter(planet => planet.retrograde && planet.combust !== null)
  const asta = planets.filter(planet => planet.combust)
  function planetArt(id: PlanetId) {
    return id === 'rahu' || id === 'ketu' ? <span aria-hidden="true">{id === 'rahu' ? '☊' : '☋'}</span>
      : <img alt="" loading="lazy" src={`${import.meta.env.BASE_URL}sky/${id}.jpg`} />
  }
  const groupText = {
    luminaries: { title: text.sunAndMoon, note: '' },
    tara: { title: text.taraGrahas, note: text.taraNote },
    shadow: { title: text.shadowPlanets, note: text.shadowNote },
  }
  return <>
    <section className="panel mobile-inset mobile-planet-summary" aria-label={text.summary}>
      <dl>
        <div><dt>{copy.retrograde}</dt><dd>{names(vakri)}</dd></div>
        <div><dt>{text.asta}</dt><dd>{names(asta)}</dd></div>
      </dl>
    </section>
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
          const status = [planet.retrograde && copy.retrograde, planet.combust && text.asta].filter(Boolean)
          return <button type="button" className="mobile-planet-marker" key={planet.id}
            style={{ ...dialPoint(angle, 34 - row * 10), '--planet-tint': colors[planet.id],
              '--planet-scale': peers.length > 3 ? .76 : 1 } as CSSProperties}
            aria-pressed={selected === planet.id} aria-label={[words.planets[planet.id], ...status].join(', ')}
            onClick={() => setSelected(planet.id)}>
            {words.planetShort[planet.id]}
            {planet.retrograde && <sup className="mobile-planet-vakri" aria-hidden="true">{text.vakriMark}</sup>}
          </button>
        })}
        <div className="mobile-zodiac-center"><small>{copy.moonSign}</small><strong>{words.signs[moon.sign]}</strong></div>
      </div>
      <p className="mobile-wheel-note">{text.wheelNote(words.signs[0], text.vakriMark)}</p>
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
    {planetGroups.map(({ id, ids }) => {
      const { title, note } = groupText[id]
      const members = planets.filter(planet => (ids as readonly PlanetId[]).includes(planet.id))
      return <section className="panel mobile-planet-list" key={id}>
        <h2 id={`planet-group-${id}`} className="mobile-planet-group-title">{title}{note && <small>{note}</small>}</h2>
        <div role="group" aria-labelledby={`planet-group-${id}`}>
          {members.map(planet => <button key={planet.id} type="button" aria-pressed={planet.id === selected}
            onClick={() => {
              setSelected(planet.id)
              details.current?.focus()
            }}>
            <span className="mobile-planet-art">{planetArt(planet.id)}</span>
            <span className="mobile-planet-main">
              <span className="mobile-planet-name">
                <strong>{words.planets[planet.id]}</strong>
                {planet.combust !== null && <span className="mobile-planet-pill" data-state={planet.combust ? 'asta' : 'udita'}>
                  {planet.combust ? text.asta : text.udita}</span>}
                {planet.retrograde && planet.combust !== null && <span className="mobile-planet-pill" data-state="vakri">{copy.retrograde}</span>}
              </span>
              <small>{words.nakshatras[planet.nakshatra]}</small>
            </span>
            <span className="mobile-planet-degree">
              <span><strong>{words.signs[planet.sign]}</strong> {degrees(planet.longitude % 30)}</span>
              <small>{copy.position} {degrees(planet.longitude)}</small>
            </span>
            <span className="mobile-planet-progress" aria-hidden="true"
              style={{ '--progress': `${planet.longitude % 30 / 30 * 100}%` } as CSSProperties} />
          </button>)}
        </div>
      </section>
    })}
  </>
}
