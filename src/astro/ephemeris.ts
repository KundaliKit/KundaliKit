import { AstroTime, Body, Ecliptic, GeoVector, e_tilt } from 'astronomy-engine'
import { centuriesSince1900, normalizeDegrees } from './angles.ts'
import { ephemerisTime } from './ephemeris-time.ts'

export const bodies = [
  ['sun', Body.Sun], ['moon', Body.Moon], ['mars', Body.Mars], ['mercury', Body.Mercury],
  ['jupiter', Body.Jupiter], ['venus', Body.Venus], ['saturn', Body.Saturn],
] as const
const arcsecondsPerDegree = 3600
const motionStepDays = 1 / 1440

export type PlanetId = typeof bodies[number][0] | 'rahu' | 'ketu'
export type AyanamsaMethod = 'lahiri' | 'raman'

export interface PlanetPosition {
  id: PlanetId
  longitude: number
  retrograde: boolean
}

export function ayanamsaAt(instant: Date, method: AyanamsaMethod) {
  const t = centuriesSince1900(instant)
  return method === 'raman'
    ? 21.013972 + 1.398191 * t
    : 22.460148 + 1.396042 * t + 0.000308 * t * t
}

function nutationLongitude(time: AstroTime) {
  return e_tilt(time).dpsi / arcsecondsPerDegree
}

function apparentLongitudes(time: AstroTime, ayanamsa?: number) {
  // Ecliptic uses the true equinox of date. The sidereal offsets here use the mean equinox.
  const offset = ayanamsa === undefined ? 0 : ayanamsa + nutationLongitude(time)
  return bodies.map(([, body]) => normalizeDegrees(Ecliptic(GeoVector(body, time, true)).elon - offset))
}

function meanAscendingNode(time: AstroTime) {
  const t = time.tt / 36_525
  // USNO Circular 179, equation 5.19. Longitude is measured from the mean equinox of date.
  const arcseconds = 450160.398036 + t * (-6962890.5431 + t * (7.4722 + t * (0.007702 - 0.00005939 * t)))
  return arcseconds / arcsecondsPerDegree
}

/** Use apparent tropical longitudes when ayanamsa is omitted. */
export function calculatePlanetPositions(instant: Date, ayanamsa?: number): PlanetPosition[] {
  const time = ephemerisTime(instant)
  const longitudes = apparentLongitudes(time, ayanamsa)
  const before = apparentLongitudes(AstroTime.FromTerrestrialTime(time.tt - motionStepDays), ayanamsa)
  const after = apparentLongitudes(AstroTime.FromTerrestrialTime(time.tt + motionStepDays), ayanamsa)
  const rahu = normalizeDegrees(meanAscendingNode(time) + (ayanamsa === undefined ? nutationLongitude(time) : -ayanamsa))

  const positions: PlanetPosition[] = bodies.map(([id], index) => ({
    id,
    longitude: longitudes[index],
    retrograde: normalizeDegrees(after[index] - before[index]) > 180,
  }))
  positions.push(
    { id: 'rahu', longitude: rahu, retrograde: true },
    { id: 'ketu', longitude: normalizeDegrees(rahu + 180), retrograde: true },
  )
  return positions
}
