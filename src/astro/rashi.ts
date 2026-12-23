import type { AyanamsaSelection } from './ayanamsa.ts'
import { ayanamsaAt, calculatePlanetPositions, siderealLuminaryLongitudes } from './ephemeris.ts'
import { houseFrom } from './gochara.ts'
import { calculateBhavas, locateZodiac } from './horoscope.ts'
import type { DailyLocation } from './panchanga-moment.ts'
import { findPhaseChanges } from './tithi.ts'

function risingAt(instant: Date, location: DailyLocation, method: AyanamsaSelection) {
  const { ascendant } = calculateBhavas(instant, location.latitude, location.longitude, ayanamsaAt(instant, method))
  return { longitude: ascendant, sign: locateZodiac(ascendant).sign }
}

/** The local sky at one instant, before applying any natal reference. */
export function rashiFrame(instant: Date, location: DailyLocation, method: AyanamsaSelection) {
  const rising = risingAt(instant, location, method)
  const planets = calculatePlanetPositions(instant, method).map(planet => {
    const zodiac = locateZodiac(planet.longitude)
    return { ...planet, ...zodiac, houseFromRising: houseFrom(zodiac.sign, rising.sign) }
  })
  return { instant, rising, planets }
}

const hour = 3_600_000

/** Include the first change after the day ends for late-night readings. */
export function lunarChanges(start: number, end: number, method: AyanamsaSelection) {
  const moon = (epoch: number) => locateZodiac(siderealLuminaryLongitudes(new Date(epoch), method)[1])
  const crossings = (at: (epoch: number) => number, lookahead: number) => {
    const events = findPhaseChanges(start + 1, end + lookahead, at)
    const next = events.findIndex(event => event.instant.getTime() >= end)
    return next === -1 ? events : events.slice(0, next + 1)
  }
  return {
    moonSign: crossings(epoch => moon(epoch).sign, 72 * hour),
    nakshatra: crossings(epoch => moon(epoch).nakshatra, 36 * hour),
  }
}

/** Reuse minute samples between crossings, then refresh all live views at the same boundary. */
export function livePanchangaSample(now: number, changes: ReturnType<typeof lunarChanges>) {
  let sample = Math.floor(now / 60_000) * 60_000
  for (const { instant } of [...changes.moonSign, ...changes.nakshatra]) {
    if (instant.getTime() > sample && instant.getTime() <= now) sample = instant.getTime()
  }
  return sample
}

export function rashiChanges(start: number, end: number, location: DailyLocation, method: AyanamsaSelection) {
  const lagna = (epoch: number) => risingAt(new Date(epoch), location, method).sign
  // Near the polar circles, several signs can rise during a single scan interval.
  // Re-scan the remainder after each crossing, reading the sign at the boundary.
  const rising = []
  const step = Math.abs(location.latitude) >= 60 ? 60_000 : 10 * 60_000
  let cursor = start
  let sign = lagna(cursor)
  while (cursor < end + 24 * hour) {
    const limit = cursor + step
    const after = lagna(limit)
    if (after === sign) {
      cursor = limit
      continue
    }
    let low = cursor
    let high = limit
    while (high - low > 1) {
      const mid = Math.floor((high + low) / 2)
      if (lagna(mid) === sign) low = mid
      else high = mid
    }
    sign = lagna(high)
    rising.push({ instant: new Date(high), phase: sign })
    if (high >= end) break
    cursor = high
  }
  return { rising, ...lunarChanges(start, end, method) }
}

export function nextRashiChanges(changes: ReturnType<typeof rashiChanges>, epoch: number) {
  const next = (events: typeof changes.rising) => events.find(event => event.instant.getTime() > epoch) ?? null
  return { rising: next(changes.rising), moonSign: next(changes.moonSign), nakshatra: next(changes.nakshatra) }
}
