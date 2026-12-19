import { Temporal } from '@js-temporal/polyfill'
import {
  Body, Equator, Horizon, NextGlobalSolarEclipse, NextLunarEclipse, Observer, SearchGlobalSolarEclipse, SearchLocalSolarEclipse, SearchLunarEclipse,
} from 'astronomy-engine'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { calculatePlanetPositions } from './ephemeris.ts'
import { locateZodiac } from './horoscope.ts'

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
  /** Fraction of the Sun's disc covered at the place at greatest eclipse (null where unseen), or of the Moon's disc inside the umbra. */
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

/** Whether the eclipse can be watched from the place: some of it is above the horizon and it is not a faint penumbral one. */
export function isObservable(eclipse: Pick<Eclipse, 'visibility' | 'type'>) {
  return eclipse.visibility !== 'none' && eclipse.type !== 'penumbral'
}

const minuteMilliseconds = 60_000
// An eclipse's local peak is within hours of the global one; the next eclipse is at least a month away.
const localMatchMilliseconds = 24 * 3_600_000

function localSolar(peak: number, observer: Observer, type: EclipseType) {
  const local = SearchLocalSolarEclipse(new Date(peak - localMatchMilliseconds), observer)
  if (Math.abs(local.peak.time.date.getTime() - peak) > localMatchMilliseconds) return null
  const events = [
    ['partialBegin', local.partial_begin], ['totalBegin', local.total_begin], ['peak', local.peak],
    ['totalEnd', local.total_end], ['partialEnd', local.partial_end],
  ] as const
  const contacts = events.flatMap(([id, event]) => event ? [{ id, time: event.time.date.getTime(), altitude: event.altitude }] : [])
  return { contacts, localType: local.kind === type ? null : local.kind, obscuration: local.obscuration }
}

function moonAltitude(time: number, observer: Observer) {
  const date = new Date(time)
  const equator = Equator(Body.Moon, date, observer, true, true)
  return Horizon(date, observer, equator.ra, equator.dec, 'normal').altitude
}

function visibilityOf(contacts: EclipseContact[], outer: [EclipseContact, EclipseContact]): EclipseVisibility {
  if (outer.every(contact => contact.altitude > 0)) return 'full'
  return contacts.some(contact => contact.altitude > 0) ? 'partial' : 'none'
}

function lunarContacts(peak: number, observer: Observer, durations: { penumbral: number; partial: number; total: number }) {
  const at = (id: EclipseContactId, offsetMinutes: number): EclipseContact => {
    const time = Math.round(peak + offsetMinutes * minuteMilliseconds)
    return { id, time, altitude: moonAltitude(time, observer) }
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
    const visibility = found ? visibilityOf(found.contacts, [found.contacts[0], found.contacts.at(-1)!]) : 'none'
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
    // A shadow eclipse is watched between its first and last dark (umbral) contact, or the penumbral ones when there are none.
    const outer = lunar.sd_partial > 0
      ? [contacts.find(contact => contact.id === 'partialBegin')!, contacts.find(contact => contact.id === 'partialEnd')!] as [EclipseContact, EclipseContact]
      : [contacts[0], contacts.at(-1)!] as [EclipseContact, EclipseContact]
    eclipses.push({
      body: 'moon', type: lunar.kind as EclipseType, peak, visibility: visibilityOf(contacts, outer), localType: null,
      obscuration: lunar.sd_partial > 0 ? lunar.obscuration : null, contacts, ...zodiac(peak, 'moon'),
    })
  }
  return eclipses.sort((first, second) => first.peak - second.peak)
}
