import { Temporal } from '@js-temporal/polyfill'
import { Body, Illumination, Observer, SearchRiseSet } from 'astronomy-engine'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { civilDayWindows } from './civil-days.ts'
import { isCombust } from './combustion.ts'
import { calculatePlanetPositions, siderealLuminaryLongitudes } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'
import { calculatePanchanga, locateZodiac } from './horoscope.ts'
import { calculateLunarCalendar } from './lunar-calendar.ts'
import { calculateRiseSetInWindows } from './rise-set.ts'
import { findPhaseChanges, karanaFromHalfTithi } from './tithi.ts'

export interface PanchangaInterval {
  value: number
  start: number
  end: number
}

export interface DailyLocation {
  latitude: number
  longitude: number
}

export type DailyPeriodId = 'rahu' | 'yamaganda' | 'gulika' | 'brahma' | 'abhijit'

export interface DailyPeriod {
  id: DailyPeriodId
  start: number
  end: number
}

// Eighth-of-the-day segment (1 = first after sunrise) for each weekday, Sunday first.
export const dailyPeriodSegments = {
  rahu: [8, 2, 7, 5, 6, 4, 3],
  yamaganda: [5, 4, 3, 2, 1, 7, 6],
  gulika: [7, 6, 5, 4, 3, 2, 1],
} as const

function clampToDay(start: number, end: number,
  windows: readonly { start: number, end: number }[]) {
  return windows.flatMap(({ start: windowStart, end: windowEnd }) => [{
    start: Math.max(start, windowStart),
    end: Math.min(end, windowEnd),
  }]).filter(interval => interval.start < interval.end)
}

/**
 * Rahu Kala, Yamaganda and Gulika Kala are one eighth of the apparent sunrise-to-sunset day, chosen by weekday.
 * Abhijit is the eighth of fifteen day muhurtas, centred on local noon. Brahma Muhurta is a fifteenth-of-the-night
 * muhurta of the preceding night that ends one muhurta before sunrise, so it starts two night muhurtas before it.
 */
function dailyPeriodsFor(windows: readonly { start: number, end: number }[], weekday: number,
  latitude: number, longitude: number): DailyPeriod[] {
  const observer = new Observer(latitude, longitude, 0)
  const riseSet = calculateRiseSetInWindows(windows, observer)
  const sunrise = riseSet.sunrise[0]
  const sunset = riseSet.sunset.find(event => sunrise !== undefined && event > sunrise)
  const previousSunset = sunrise ? SearchRiseSet(Body.Sun, observer, -1, sunrise, -1.1)?.date : undefined
  if (sunrise === undefined || sunset === undefined || !previousSunset) return []
  const sunriseTime = sunrise.getTime()
  const dayDuration = sunset.getTime() - sunriseTime
  const nightMuhurta = (sunriseTime - previousSunset.getTime()) / 15
  const periods: DailyPeriod[] = []
  const addSegment = (id: DailyPeriodId, start: number, end: number) => {
    for (const interval of clampToDay(Math.round(start), Math.round(end), windows)) periods.push({ id, ...interval })
  }
  for (const id of ['rahu', 'yamaganda', 'gulika'] as const) {
    const start = sunriseTime + (dailyPeriodSegments[id][weekday] - 1) * dayDuration / 8
    addSegment(id, start, start + dayDuration / 8)
  }
  addSegment('abhijit', sunriseTime + 7 * dayDuration / 15, sunriseTime + 8 * dayDuration / 15)
  addSegment('brahma', sunriseTime - 2 * nightMuhurta, sunriseTime - nightMuhurta)
  return periods.sort((left, right) => left.start - right.start || left.end - right.end)
}

export function panchangaDateSample(date: Temporal.PlainDate, timeZone: string) {
  const noon = date.toPlainDateTime({ hour: 12 }).toZonedDateTime(timeZone)
  if (noon.toPlainDate().equals(date)) return new Date(noon.epochMilliseconds)
  const [windows] = civilDayWindows(date, 1, timeZone)
  return windows.length ? new Date(windows[0].start) : null
}

export function calculatePanchangaMoment(instant: Date, selection: AyanamsaSelection, weekday: number) {
  const planets = calculatePlanetPositions(instant, selection)
  const phase = calculatePanchanga(planets[0].longitude, planets[1].longitude, weekday)
  const lunarCalendar = calculateLunarCalendar(instant, selection)
  return {
    phase,
    planets: planets.map(planet => ({
      ...planet, ...locateZodiac(planet.longitude),
      combust: isCombust(planet.id, planet.longitude, planets[0].longitude, planet.retrograde),
    })),
    lunarCalendar,
    // Nirayana Sun in Makara through Mithuna is Uttarayana (0); Karka through Dhanus is Dakshinayana (1).
    ayana: (Math.floor(planets[0].longitude / 30) + 3) % 12 < 6 ? 0 : 1,
    // Lunar months pair into six ritus: Vasanta, Grishma, Varsha, Sharad, Hemanta, Shishira.
    ritu: Math.floor(lunarCalendar.month / 2),
    illuminated: Illumination(Body.Moon, ephemerisTime(instant)).phase_fraction,
  }
}

export function calculateDailyPeriods(date: Temporal.PlainDate, timeZone: string, location: DailyLocation) {
  const [windows] = civilDayWindows(date, 1, timeZone)
  return dailyPeriodsFor(windows, date.dayOfWeek % 7, location.latitude, location.longitude)
}

export function calculateDailyPanchanga(date: Temporal.PlainDate, timeZone: string, selection: AyanamsaSelection,
  location?: DailyLocation) {
  const [windows] = civilDayWindows(date, 1, timeZone)
  const samples = new Map<number, ReturnType<typeof calculatePanchanga>>()
  const at = (time: number) => {
    const cached = samples.get(time)
    if (cached) return cached
    const [sun, moon] = siderealLuminaryLongitudes(new Date(time), selection)
    const phase = calculatePanchanga(sun, moon, date.dayOfWeek % 7)
    samples.set(time, phase)
    return phase
  }
  const intervals = (indexAt: (phase: ReturnType<typeof at>) => number, step?: number) => {
    const index = (time: number) => indexAt(at(time))
    return windows.flatMap(({ start, end }) => {
      const segments: PanchangaInterval[] = []
      let from = start
      let value = index(start)
      for (const change of findPhaseChanges(start + 1, end, index, step)) {
        const boundary = change.instant.getTime()
        segments.push({ value, start: from, end: boundary })
        from = boundary
        value = change.phase
      }
      segments.push({ value, start: from, end })
      return segments
    })
  }
  return {
    windows,
    tithi: intervals(phase => phase.tithi),
    nakshatra: intervals(phase => phase.nakshatra),
    yoga: intervals(phase => phase.yoga),
    karana: intervals(phase => Math.floor(phase.tithiValue * 2)).map(segment => ({
      ...segment, value: karanaFromHalfTithi(segment.value),
    })),
    // A six-hour scan can cross two Pada boundaries when lunar motion is fast.
    pada: intervals(phase => phase.pada, 3 * 3_600_000),
    periods: location ? dailyPeriodsFor(windows, date.dayOfWeek % 7, location.latitude, location.longitude) : [],
  }
}
