import { AstroTime, BaryState, Body, Ecliptic, GeoMoon, GeoVector, HelioVector, Spherical, Vector, VectorFromSphere, e_tilt } from 'astronomy-engine'
import { centuriesSince1900, normalizeDegrees, radians } from './angles.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { ephemerisTime } from './ephemeris-time.ts'

export type { AyanamsaMethod } from './ayanamsa.ts'

export const bodies = [
  ['sun', Body.Sun], ['moon', Body.Moon], ['mars', Body.Mars], ['mercury', Body.Mercury],
  ['jupiter', Body.Jupiter], ['venus', Body.Venus], ['saturn', Body.Saturn],
] as const
const arcsecondsPerDegree = 3600
const motionStepMilliseconds = 60_000
const motionStepDays = motionStepMilliseconds / 86_400_000

export type PlanetId = typeof bodies[number][0] | 'rahu' | 'ketu'

export interface PlanetPosition {
  id: PlanetId
  longitude: number
  retrograde: boolean
}

function spicaLongitudeAtMeanEquinox(time: AstroTime) {
  // SIMBAD/Hipparcos J2000 astrometry for Spica. The RA proper motion includes cos(declination).
  const ra = 15 * (13 + 25 / 60 + 11.57937 / 3600)
  const dec = -(11 + 9 / 60 + 40.7501 / 3600)
  const years = time.tt / 365.25
  const distanceAu = 206_264.806 / 0.01306 // AU per parsec divided by Spica's parallax in arcseconds.
  const movingRa = ra - 42.35 * years / (3_600_000 * Math.cos(dec * radians))
  const movingDec = dec - 30.67 * years / 3_600_000
  const star = VectorFromSphere(new Spherical(movingDec, movingRa, distanceAu), time)
  const earth = BaryState(Body.Earth, time)
  // Subtract Earth's position for the geometric geocentric direction used by True Chitra.
  const geometric = new Vector(star.x - earth.x, star.y - earth.y, star.z - earth.z, time)
  return Ecliptic(geometric).elon - nutationLongitude(time)
}

function ayanamsaForTime(instant: Date, selection: AyanamsaSelection, time?: AstroTime) {
  const method = typeof selection === 'string' ? selection : selection.base
  let base: number
  if (method === 'true-lahiri') base = spicaLongitudeAtMeanEquinox(time ?? ephemerisTime(instant)) - 180
  else {
    const t = centuriesSince1900(instant)
    base = method === 'raman' ? 21.013972 + 1.398191 * t : 22.460148 + 1.396042 * t + 0.000308 * t * t
  }
  return typeof selection === 'string' ? base : base + selection.correctionArcseconds / arcsecondsPerDegree
}

export function ayanamsaAt(instant: Date, method: AyanamsaSelection) {
  return ayanamsaForTime(instant, method)
}

function nutationLongitude(time: AstroTime) {
  return e_tilt(time).dpsi / arcsecondsPerDegree
}

function geometricLongitude(body: Body, time: AstroTime, earth: Vector) {
  if (body === Body.Moon) return Ecliptic(GeoMoon(time)).elon
  const planet = HelioVector(body, time)
  return Ecliptic(new Vector(planet.x - earth.x, planet.y - earth.y, planet.z - earth.z, time)).elon
}

export function lunarElongation(time: AstroTime) {
  const earth = HelioVector(Body.Earth, time)
  return normalizeDegrees(geometricLongitude(Body.Moon, time, earth) - geometricLongitude(Body.Sun, time, earth))
}

export function siderealSunLongitude(time: AstroTime, selection: AyanamsaSelection) {
  const ayanamsa = ayanamsaForTime(time.date, selection, time)
  const earth = HelioVector(Body.Earth, time)
  return normalizeDegrees(geometricLongitude(Body.Sun, time, earth) - nutationLongitude(time) - ayanamsa)
}

function geocentricLongitudes(time: AstroTime, ayanamsa?: number, targets: readonly (typeof bodies)[number][] = bodies) {
  if (ayanamsa === undefined) return targets.map(([, body]) => normalizeDegrees(Ecliptic(GeoVector(body, time, true)).elon))
  // Ecliptic uses the true equinox of date. The sidereal offsets here use the mean equinox.
  const earth = HelioVector(Body.Earth, time)
  const offset = ayanamsa + nutationLongitude(time)
  return targets.map(([, body]) => normalizeDegrees(geometricLongitude(body, time, earth) - offset))
}

const luminaries = bodies.slice(0, 2)

export function siderealLuminaryLongitudes(instant: Date, selection: AyanamsaSelection) {
  const time = ephemerisTime(instant)
  return geocentricLongitudes(time, ayanamsaForTime(instant, selection, time), luminaries)
}

function meanAscendingNode(time: AstroTime) {
  const t = time.tt / 36_525
  // USNO Circular 179, equation 5.19. Longitude is measured from the mean equinox of date.
  const arcseconds = 450160.398036 + t * (-6962890.5431 + t * (7.4722 + t * (0.007702 - 0.00005939 * t)))
  return arcseconds / arcsecondsPerDegree
}

/** Calculate geometric sidereal longitudes, or apparent tropical longitudes without an ayanamsa. */
export function calculatePlanetPositions(instant: Date, selection?: number | AyanamsaSelection): PlanetPosition[] {
  const time = ephemerisTime(instant)
  const offsetAt = (date: Date, sample: AstroTime) => typeof selection === 'number' || selection === undefined
    ? selection : ayanamsaForTime(date, selection, sample)
  const ayanamsa = offsetAt(instant, time)
  const longitudes = geocentricLongitudes(time, ayanamsa)
  const beforeTime = AstroTime.FromTerrestrialTime(time.tt - motionStepDays)
  const afterTime = AstroTime.FromTerrestrialTime(time.tt + motionStepDays)
  const before = geocentricLongitudes(beforeTime, offsetAt(new Date(instant.getTime() - motionStepMilliseconds), beforeTime))
  const after = geocentricLongitudes(afterTime, offsetAt(new Date(instant.getTime() + motionStepMilliseconds), afterTime))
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
