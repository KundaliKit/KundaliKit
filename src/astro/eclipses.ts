import { Temporal } from '@js-temporal/polyfill'
import {
  AngleBetween, Body, Equator, EquatorFromVector, GeoMoon, GeoVector, Horizon, KM_PER_AU, NextGlobalSolarEclipse, NextLunarEclipse,
  Observer, RotateVector, Rotation_EQJ_EQD, SearchGlobalSolarEclipse, SearchLocalSolarEclipse, SearchLunarEclipse,
} from 'astronomy-engine'
import { normalizeDegrees, radians } from './angles.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { calculatePlanetPositions, lunarElongation, siderealLuminaryLongitudes } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'
import { calculateGhatiTiming } from './geometric-sunrise.ts'
import { locateZodiac } from './horoscope.ts'
import { calculateLunarCalendar } from './lunar-calendar.ts'
import { degreesPerTithi } from './tithi.ts'

export type EclipseType = 'total' | 'annular' | 'partial' | 'penumbral'
export type EclipseContactId = 'penumbralBegin' | 'partialBegin' | 'totalBegin' | 'peak' | 'totalEnd' | 'partialEnd' | 'penumbralEnd'
/** Whether the eclipse can be watched from the place: all of it, only some of it, or none of it above the horizon. */
export type EclipseVisibility = 'full' | 'partial' | 'none'

export interface EclipseContact {
  id: EclipseContactId
  /** Epoch milliseconds. */
  time: number
  /** Degrees above the horizon of the eclipsed body at the observer. */
  altitude: number
}

export interface Eclipse {
  body: 'sun' | 'moon'
  /** The type of the eclipse on Earth as a whole (solar) or of the Moon's passage through the shadow (lunar). */
  type: EclipseType
  /** Greatest eclipse in epoch milliseconds. */
  peak: number
  visibility: EclipseVisibility
  /** The type seen from the place when it differs from the global type, such as a partial phase of a total eclipse. */
  localType: EclipseType | null
  /**
   * Largest fraction of the Sun's disc covered at the place while the Sun is above the horizon (null where unseen),
   * or the fraction of the Moon's disc inside the umbra at greatest eclipse.
   */
  obscuration: number | null
  /** Contact times at the place; a solar eclipse that cannot be seen from the place has none. */
  contacts: EclipseContact[]
  /** Sidereal sign (0 to 11), nakshatra and pada of the eclipsed body at greatest eclipse. */
  sign: number
  nakshatra: number
  pada: number
}

export interface EclipseLocation {
  latitude: number
  longitude: number
  timeZone: string
}

export function eclipseContactSunrises(contacts: readonly EclipseContact[], location: EclipseLocation) {
  const observer = new Observer(location.latitude, location.longitude, 0)
  return contacts.map(({ time }) => calculateGhatiTiming(new Date(time), observer)?.sunrise ?? null)
}

/** Angle on the Moon's limb, measured from celestial north toward east. */
function lunarContactAngle(epoch: number) {
  // Use the same anti-solar axis and geocentric Moon as Astronomy Engine's eclipse search.
  const time = new Date(epoch)
  const rotation = Rotation_EQJ_EQD(time)
  const sun = EquatorFromVector(RotateVector(rotation, GeoVector(Body.Sun, time, true)))
  const moon = EquatorFromVector(RotateVector(rotation, GeoMoon(time)))
  const deltaRa = (sun.ra + 12 - moon.ra) * 15 * radians
  const shadowDec = -sun.dec * radians
  const moonDec = moon.dec * radians
  // Project the direction toward the shadow axis onto the Moon-centred celestial tangent plane.
  const east = Math.cos(shadowDec) * Math.sin(deltaRa)
  const north = Math.cos(moonDec) * Math.sin(shadowDec) - Math.sin(moonDec) * Math.cos(shadowDec) * Math.cos(deltaRa)
  return normalizeDegrees(Math.atan2(east, north) / radians)
}

/** Almanac details for the dark-shadow phase of a lunar eclipse. */
export function lunarEclipseDetails(eclipse: Eclipse, sunrises: readonly (Date | null)[], method: AyanamsaSelection) {
  if (eclipse.body !== 'moon') return null
  const startIndex = eclipse.contacts.findIndex(contact => contact.id === 'partialBegin')
  const end = eclipse.contacts.find(contact => contact.id === 'partialEnd')
  if (startIndex < 0 || !end) return null
  const start = eclipse.contacts[startIndex]
  const sunrise = sunrises[startIndex]
  const totalBegin = eclipse.contacts.find(contact => contact.id === 'totalBegin')
  const totalEnd = eclipse.contacts.find(contact => contact.id === 'totalEnd')
  const [begin, finish] = [start, end].map(({ time }) => locateZodiac(siderealLuminaryLongitudes(new Date(time), method)[1]))
  const planets = calculatePlanetPositions(new Date(eclipse.peak), method)
  const rahu = planets.find(planet => planet.id === 'rahu')!
  const delta = normalizeDegrees(planets[1].longitude - rahu.longitude + 90)
  return {
    sparshaAngle: lunarContactAngle(start.time), mokshaAngle: lunarContactAngle(end.time),
    durationMilliseconds: end.time - start.time,
    totalityMilliseconds: totalBegin && totalEnd ? totalEnd.time - totalBegin.time : null,
    nakshatras: begin.nakshatra === finish.nakshatra ? [begin.nakshatra] : [begin.nakshatra, finish.nakshatra],
    node: delta < 180 ? 'rahu' as const : 'ketu' as const,
    calendar: sunrise ? {
      ...calculateLunarCalendar(sunrise, method), sunrise,
      tithi: Math.floor(lunarElongation(ephemerisTime(sunrise)) / degreesPerTithi),
    } : null,
  }
}

/** Whether the eclipse can be watched from the place: some of it is above the horizon and it is not a faint penumbral one. */
export function isObservable(eclipse: Pick<Eclipse, 'visibility' | 'type'>) {
  return eclipse.visibility !== 'none' && eclipse.type !== 'penumbral'
}

const minuteMilliseconds = 60_000
// An eclipse's local peak is within hours of the global one; the next eclipse is at least a month away.
const localMatchMilliseconds = 24 * 3_600_000
// The Sun or Moon is checked this often between contacts, so that a rising or setting between them is not missed.
const horizonStepMilliseconds = 5 * minuteMilliseconds
const sunRadiusKm = 695_700
const moonPolarRadiusKm = 1_736

/** Degrees above the horizon, with refraction, of the centre of the Sun or Moon. */
function altitude(body: Body.Sun | Body.Moon, time: number, observer: Observer) {
  const date = new Date(time)
  const equator = Equator(body, date, observer, true, true)
  return Horizon(date, observer, equator.ra, equator.dec, 'normal').altitude
}

/** Fraction of the Sun's disc that the Moon covers for the observer at the time. */
export function solarCoverage(time: number, observer: Observer) {
  const sun = Equator(Body.Sun, new Date(time), observer, true, true)
  const moon = Equator(Body.Moon, new Date(time), observer, true, true)
  const a = Math.asin(sunRadiusKm / (sun.dist * KM_PER_AU))
  const b = Math.asin(moonPolarRadiusKm / (moon.dist * KM_PER_AU))
  const c = AngleBetween(sun.vec, moon.vec) * Math.PI / 180
  if (c >= a + b) return 0
  const x = (a * a - b * b + c * c) / (2 * c)
  const radicand = a * a - x * x
  // One disc lies inside the other.
  if (c === 0 || radicand <= 0) return a <= b ? 1 : (b * b) / (a * a)
  const y = Math.sqrt(radicand)
  return (a * a * Math.acos(x / a) - x * y + b * b * Math.acos((c - x) / b) - (c - x) * y) / (Math.PI * a * a)
}

/** Instants between start and end, every few minutes and at both ends, and those at which the body crosses the horizon. */
function horizonSamples(body: Body.Sun | Body.Moon, start: number, end: number, observer: Observer) {
  const times = [start]
  for (let time = start + horizonStepMilliseconds; time < end; time += horizonStepMilliseconds) times.push(time)
  times.push(end)
  const samples = times.map(time => ({ time, altitude: altitude(body, time, observer) }))
  const crossings: number[] = []
  samples.slice(1).forEach((sample, index) => {
    let [low, high] = [samples[index], sample]
    if ((low.altitude > 0) === (high.altitude > 0)) return
    while (high.time - low.time > 1_000) {
      const time = (low.time + high.time) / 2
      const middle = { time, altitude: altitude(body, time, observer) }
      if ((middle.altitude > 0) === (low.altitude > 0)) low = middle
      else high = middle
    }
    crossings.push(Math.round((low.time + high.time) / 2))
  })
  return { samples, crossings }
}

/** Whether all, some or none of the time between the first and last contact has the body above the horizon. */
function visibilityOf({ samples, crossings }: ReturnType<typeof horizonSamples>): EclipseVisibility {
  if (crossings.length) return 'partial'
  return samples[0].altitude > 0 ? 'full' : 'none'
}

function localSolar(peak: number, observer: Observer, type: EclipseType) {
  const local = SearchLocalSolarEclipse(new Date(peak - localMatchMilliseconds), observer)
  if (Math.abs(local.peak.time.date.getTime() - peak) > localMatchMilliseconds) return null
  const events = [
    ['partialBegin', local.partial_begin], ['totalBegin', local.total_begin], ['peak', local.peak],
    ['totalEnd', local.total_end], ['partialEnd', local.partial_end],
  ] as const
  const contacts = events.flatMap(([id, event]) => event ? [{ id, time: event.time.date.getTime(), altitude: event.altitude }] : [])
  const [start, end] = [contacts[0].time, contacts.at(-1)!.time]
  const horizon = horizonSamples(Body.Sun, start, end, observer)
  // Coverage rises to the local peak and falls after it, so the most seen is at the peak or where the Sun rises or sets.
  const seen = [...local.peak.altitude > 0 ? [local.obscuration] : [], ...horizon.crossings.map(time => solarCoverage(time, observer))]
  return {
    contacts, visibility: visibilityOf(horizon), localType: local.kind === type ? null : local.kind,
    obscuration: seen.length ? Math.max(...seen) : null,
  }
}

function lunarContacts(peak: number, observer: Observer, durations: { penumbral: number; partial: number; total: number }) {
  const at = (id: EclipseContactId, offsetMinutes: number): EclipseContact => {
    const time = Math.round(peak + offsetMinutes * minuteMilliseconds)
    return { id, time, altitude: altitude(Body.Moon, time, observer) }
  }
  const { penumbral, partial, total } = durations
  return [
    at('penumbralBegin', -penumbral), ...(partial > 0 ? [at('partialBegin', -partial)] : []), ...(total > 0 ? [at('totalBegin', -total)] : []),
    at('peak', 0),
    ...(total > 0 ? [at('totalEnd', total)] : []), ...(partial > 0 ? [at('partialEnd', partial)] : []), at('penumbralEnd', penumbral),
  ]
}

/** Every solar and lunar eclipse whose greatest eclipse falls in the calendar year of the place's time zone. */
export function calculateEclipses(year: number, location: EclipseLocation, method: AyanamsaSelection): Eclipse[] {
  const { latitude, longitude, timeZone } = location
  const observer = new Observer(latitude, longitude, 0)
  const boundary = (value: number) => Temporal.PlainDate.from({ year: value, month: 1, day: 1 }).toZonedDateTime(timeZone).epochMilliseconds
  const [start, end] = [boundary(year), boundary(year + 1)]
  const eclipses: Eclipse[] = []
  const zodiac = (peak: number, body: 'sun' | 'moon') => {
    const [sun, moon] = calculatePlanetPositions(new Date(peak), method)
    return locateZodiac((body === 'sun' ? sun : moon).longitude)
  }

  for (let solar = SearchGlobalSolarEclipse(new Date(start)); solar.peak.date.getTime() < end; solar = NextGlobalSolarEclipse(solar.peak)) {
    const peak = solar.peak.date.getTime()
    const type = solar.kind as EclipseType
    const found = localSolar(peak, observer, type)
    const visibility = found?.visibility ?? 'none'
    // An eclipse that is wholly below the horizon is unseen, however the search describes it.
    const local = visibility === 'none' ? null : found
    eclipses.push({
      body: 'sun', type, peak, visibility, localType: local?.localType ?? null,
      obscuration: local?.obscuration ?? null, contacts: local?.contacts ?? [], ...zodiac(peak, 'sun'),
    })
  }

  for (let lunar = SearchLunarEclipse(new Date(start)); lunar.peak.date.getTime() < end; lunar = NextLunarEclipse(lunar.peak)) {
    const peak = lunar.peak.date.getTime()
    const contacts = lunarContacts(peak, observer, { penumbral: lunar.sd_penum, partial: lunar.sd_partial, total: lunar.sd_total })
    // A shadow eclipse is watched between its first and last dark (umbral) contact, or the penumbral ones when there are none:
    // the faint penumbral phase alone does not make an umbral eclipse visible.
    const semiduration = (lunar.sd_partial > 0 ? lunar.sd_partial : lunar.sd_penum) * minuteMilliseconds
    const visibility = visibilityOf(horizonSamples(Body.Moon, Math.round(peak - semiduration), Math.round(peak + semiduration), observer))
    eclipses.push({
      body: 'moon', type: lunar.kind as EclipseType, peak, visibility, localType: null,
      obscuration: lunar.sd_partial > 0 ? lunar.obscuration : null, contacts, ...zodiac(peak, 'moon'),
    })
  }
  return eclipses.sort((first, second) => first.peak - second.peak)
}
