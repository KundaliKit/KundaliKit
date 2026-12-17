import { Temporal } from '@js-temporal/polyfill'
import { Body, Illumination } from 'astronomy-engine'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { civilDayWindows } from './civil-days.ts'
import { calculatePlanetPositions, siderealLuminaryLongitudes } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'
import { calculatePanchanga, locateZodiac } from './horoscope.ts'
import { calculateLunarCalendar } from './lunar-calendar.ts'
import { findPhaseChanges, karanaFromHalfTithi } from './tithi.ts'

export interface PanchangaInterval {
  value: number
  start: number
  end: number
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
  return {
    phase,
    planets: planets.map(planet => ({ ...planet, ...locateZodiac(planet.longitude) })),
    lunarCalendar: calculateLunarCalendar(instant, selection),
    illuminated: Illumination(Body.Moon, ephemerisTime(instant)).phase_fraction,
  }
}

export function calculateDailyPanchanga(date: Temporal.PlainDate, timeZone: string, selection: AyanamsaSelection) {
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
  }
}
