import { Temporal } from '@js-temporal/polyfill'
import {
  AstroTime, Body, Equator, HelioVector, Horizon, MakeTime, Observer, PlanetOrbitalPeriod,
  RotateVector, Rotation_EQJ_ECL, Rotation_EQJ_HOR, Spherical, VectorFromSphere,
} from 'astronomy-engine'
import { minBirthYear, maxBirthYear } from './birth.ts'
import { bodies } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'
import type { ChartPoint } from './horoscope.ts'
import catalog from './star-catalog.json' with { type: 'json' }

export type SkyPoint = ChartPoint | 'earth'
export type SkyView = 'system' | 'zodiac' | 'sky'
export interface Coordinates { x: number; y: number; z: number }
export interface Camera { yaw: number; tilt: number; zoom: number }
export const initialCamera: Camera = { yaw: -0.72, tilt: 0.96, zoom: 1 }

export function localTime(epoch: number, zone: string) {
  return Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(zone)
}

export function timeBounds(zone: string) {
  const midnight = (year: number) => Temporal.ZonedDateTime.from({ year, month: 1, day: 1, timeZone: zone }).epochMilliseconds
  return { min: midnight(minBirthYear), max: midnight(maxBirthYear + 1) - 1000 }
}

export function parseLocalTime(value: string, zone: string) {
  const local = Temporal.PlainDateTime.from(value)
  if (local.year < minBirthYear || local.year > maxBirthYear) throw new RangeError('Unsupported date')
  return local.toZonedDateTime(zone, { disambiguation: 'reject' }).epochMilliseconds
}

const orbitBodies = [
  ['mercury', Body.Mercury], ['venus', Body.Venus], ['earth', Body.Earth],
  ['mars', Body.Mars], ['jupiter', Body.Jupiter], ['saturn', Body.Saturn],
] as const
const ecliptic = Rotation_EQJ_ECL()

function solarVector(body: Body, time: AstroTime) {
  return RotateVector(ecliptic, HelioVector(body, time))
}

export function solarPositions(instant: Date) {
  const time = ephemerisTime(instant)
  const planets = orbitBodies.map(([id, body]) => {
    const point = solarVector(body, time)
    return { id, point, distance: point.Length() }
  })
  const moon = solarVector(Body.Moon, time)
  return [...planets, { id: 'moon' as const, point: moon, distance: moon.Length() }]
}

// Sample each planet over one revolution around the selected epoch in a common J2000 frame.
export function orbitPaths(instant: Date) {
  const time = ephemerisTime(instant)
  return orbitBodies.map(([id, body]) => {
    const period = PlanetOrbitalPeriod(body)
    const points = Array.from({ length: 181 }, (_, index) =>
      solarVector(body, AstroTime.FromTerrestrialTime(time.tt + period * (index - 90) / 180)))
    return { id, points }
  })
}

// A logarithmic radial scale opens up the inner orbits while preserving directions.
export function solarScale(point: Coordinates, trueScale: boolean) {
  const radius = Math.hypot(point.x, point.y, point.z)
  if (radius === 0) return { x: 0, y: 0, z: 0 }
  const factor = trueScale ? 0.1 : Math.log1p(4 * radius) / (Math.log(41) * radius)
  return { x: point.x * factor, y: point.y * factor, z: point.z * factor }
}

export function project(point: Coordinates, camera: Camera) {
  const { yaw, tilt, zoom } = camera
  const horizontal = point.x * Math.cos(yaw) - point.y * Math.sin(yaw)
  const vertical = point.x * Math.sin(yaw) + point.y * Math.cos(yaw)
  return {
    x: horizontal * zoom,
    y: (-vertical * Math.cos(tilt) + point.z * Math.sin(tilt)) * zoom,
    z: vertical * Math.sin(tilt) + point.z * Math.cos(tilt),
  }
}

const stars = (catalog.stars as [number, number, number, string?][]).map(([ra, dec, magnitude, name]) => ({
  vector: VectorFromSphere(new Spherical(dec, ra, 1), 0), magnitude, name,
}))

export function localSky(instant: Date, location: { latitude: number; longitude: number }) {
  const observer = new Observer(location.latitude, location.longitude, 0)
  // Keep the civil UT estimate for Earth rotation alongside the ephemeris TT.
  const time = MakeTime(instant)
  time.tt = ephemerisTime(instant).tt
  const rotation = Rotation_EQJ_HOR(time, observer)
  const planets = bodies.map(([id, body]) => {
    const equatorial = Equator(body, time, observer, true, true)
    const { altitude, azimuth } = Horizon(time, observer, equatorial.ra, equatorial.dec)
    return { id, altitude, azimuth }
  })
  const points = stars.map(({ vector, magnitude, name }) => {
    // Astronomy Engine's horizontal axes point north, west, and up.
    const { x, y, z } = RotateVector(rotation, vector)
    const radius = Math.atan2(Math.hypot(x, y), z) / (Math.PI / 2)
    const azimuth = Math.atan2(-y, x)
    return { x: -radius * Math.sin(azimuth), y: -radius * Math.cos(azimuth), above: z >= 0, magnitude, name }
  })
  return { planets, points, lines: catalog.lines }
}
