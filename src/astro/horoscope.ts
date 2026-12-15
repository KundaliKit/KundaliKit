import { centuriesSince1900, fraction, nakshatraPosition, normalizeDegrees, radians } from './angles.ts'
import { calculateAshtakavarga } from './ashtakavarga.ts'
import { resolveBirth, type BirthInput } from './birth.ts'
import { calculateDashas } from './dasha.ts'
import { ayanamsaAt, calculatePlanetPositions, type AyanamsaMethod, type PlanetId, type PlanetPosition } from './ephemeris.ts'

const vargaDivisions = [1, 3, 7, 9, 10, 12, 16, 30] as const
// Parashari D30 pairs of exclusive upper degrees and zero-based signs.
const oddTrimsamsas = [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]] as const
const evenTrimsamsas = [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]] as const

export type ReportMode = 'horoscope' | 'panchanga'
export type Sex = '' | 'male' | 'female'
export type ChartPoint = PlanetId | 'ascendant'
type VargaDivision = (typeof vargaDivisions)[number]

export interface HoroscopeInput extends BirthInput {
  method: AyanamsaMethod
  name?: string
  father?: string
  mother?: string
  gotra?: string
  sex?: Sex
  place?: string
}

export interface ChartPlacement {
  id: ChartPoint
  cell: number
}

interface DivisionalChart {
  division: VargaDivision
  placements: ChartPlacement[]
}

interface HoroscopePosition extends Omit<PlanetPosition, 'id'>, ReturnType<typeof locateZodiac> {
  id: ChartPoint
  vargas: number[]
  house: number
}

interface Bhava {
  number: number
  midpoint: number
  start: number
}

interface ReportDetails {
  input: HoroscopeInput
  birth: ReturnType<typeof resolveBirth>
  ayanamsa: number
  panchanga: ReturnType<typeof calculatePanchanga>
}

interface PanchangaReport extends ReportDetails {
  mode: 'panchanga'
}

interface HoroscopeReport extends ReportDetails {
  mode: 'horoscope'
  bhavas: ReturnType<typeof calculateBhavas>
  positions: HoroscopePosition[]
  charts: DivisionalChart[]
  bhavaChart: ChartPlacement[]
  ashtakavarga: ReturnType<typeof calculateAshtakavarga>
  dashas: ReturnType<typeof calculateDashas>
}

export type ReportData = HoroscopeReport | PanchangaReport
export type { DivisionalChart, HoroscopeReport }

export function locateZodiac(longitude: number) {
  const angle = normalizeDegrees(longitude)
  const position = nakshatraPosition(angle)
  return {
    sign: Math.floor(angle / 30),
    nakshatra: Math.floor(position),
    pada: Math.floor(position * 4) % 4 + 1,
  }
}

export function calculatePanchanga(sun: number, moon: number, weekday: number) {
  const elongation = normalizeDegrees(moon - sun)
  const tithiValue = elongation / 12
  const nakshatraValue = nakshatraPosition(moon)
  const yogaValue = normalizeDegrees(sun + moon) * 3 / 40
  const rasiValue = normalizeDegrees(moon) / 30
  const tithi = Math.floor(tithiValue)
  const halfTithi = Math.floor(elongation / 6)
  const karana = halfTithi === 0 ? 0 : halfTithi >= 57 ? halfTithi - 49 : (halfTithi - 1) % 7 + 1
  return {
    ...locateZodiac(moon), weekday, tithi, karana,
    paksha: Math.floor(tithi / 15),
    yoga: Math.floor(yogaValue),
    tithiValue, nakshatraValue, yogaValue, rasiValue,
  }
}

function axisLongitude(hours: number, latitude: number, obliquity: number, ayanamsa: number) {
  const reference = normalizeDegrees(hours * 15 + 90)
  const meridian = hours * 15 * radians
  const observer = latitude * radians
  const tilt = obliquity * radians
  if (hours === 0 && latitude === 0) return normalizeDegrees(90 - ayanamsa)
  let axis = Math.atan(-Math.cos(meridian) / (
    Math.tan(observer) * Math.sin(tilt) + Math.sin(meridian) * Math.cos(tilt)
  )) / radians
  if (axis < 0) axis += 180
  if (reference - axis > 75) axis += 180
  return normalizeDegrees(axis - ayanamsa)
}

export function calculateBhavas(instant: Date, latitude: number, longitude: number, ayanamsa: number) {
  const t = centuriesSince1900(instant)
  const utcHour = instant.getUTCHours() + instant.getUTCMinutes() / 60 + instant.getUTCSeconds() / 3600
  const obliquity = 23.452294 - 0.0130125 * t
  const siderealTime = normalizeDegrees((24 * fraction(0.2769 + 100.00214 * t) + utcHour) * 15 + longitude) / 15
  const mc = axisLongitude(siderealTime - 6, 0, obliquity, ayanamsa)
  const ic = normalizeDegrees(mc + 180)
  let ascendant = axisLongitude(siderealTime, latitude, obliquity, ayanamsa)

  // Keep axes ordered when the horizon and ecliptic cross in the opposite order in polar regions.
  if (normalizeDegrees(ic - ascendant) > 180) ascendant = normalizeDegrees(ascendant + 180)
  const axes = [ascendant, ic, normalizeDegrees(ascendant + 180), mc]
  const midpoints = axes.flatMap((axis, index) => {
    const arc = normalizeDegrees(axes[(index + 1) % 4] - axis)
    return [axis, normalizeDegrees(axis + arc / 3), normalizeDegrees(axis + (2 * arc) / 3)]
  })
  const houses: Bhava[] = midpoints.map((midpoint, index) => {
    const previous = midpoints[(index + 11) % 12]
    return { number: index + 1, midpoint, start: normalizeDegrees(previous + normalizeDegrees(midpoint - previous) / 2) }
  })
  return { ascendant, siderealTime, obliquity, houses }
}

export function locateBhava(longitude: number, houses: readonly Pick<Bhava, 'start' | 'number'>[]) {
  const origin = houses[0].start
  const position = normalizeDegrees(longitude - origin)
  const house = houses.findLast((house) => normalizeDegrees(house.start - origin) <= position)
  if (!house) throw new RangeError('Longitude is outside the Bhava boundaries')
  return house.number
}

export function calculateVargas(longitude: number) {
  const angle = normalizeDegrees(longitude)
  const sign = Math.floor(angle / 30)
  const degree = angle % 30
  const isOddSign = sign % 2 === 0 // Aries is sign 1 and has array index 0.
  const trimsamsa = (isOddSign ? oddTrimsamsas : evenTrimsamsas).find(([upper]) => degree < upper)
  if (!trimsamsa) throw new RangeError('Invalid longitude for Trimsamsa')
  // Compare against the Saptamsa boundary in degrees so exact boundaries
  // enter the next division even when multiplication rounds down.
  const nearestSaptamsa = Math.round(angle * 7 / 30)
  const saptamsa = angle < nearestSaptamsa * 30 / 7 ? nearestSaptamsa - 1 : nearestSaptamsa
  return [
    sign,
    (sign + 4 * Math.floor(degree / 10)) % 12,
    saptamsa % 12,
    Math.floor(nakshatraPosition(angle) * 4) % 12,
    (sign + Math.floor(degree / 3) + (isOddSign ? 0 : 8)) % 12,
    (sign + Math.floor(degree / 2.5)) % 12,
    Math.floor(angle * 16 / 30) % 12,
    trimsamsa[1],
  ]
}

export function chartPositions(instant: Date, location: { latitude: number; longitude: number },
  ayanamsa: number, planets = calculatePlanetPositions(instant, ayanamsa)) {
  const bhavas = calculateBhavas(instant, location.latitude, location.longitude, ayanamsa)
  const positions: HoroscopePosition[] = [{ id: 'ascendant' as const, longitude: bhavas.ascendant, retrograde: false }, ...planets]
    .map((position) => ({
      ...position, ...locateZodiac(position.longitude), vargas: calculateVargas(position.longitude),
      house: locateBhava(position.longitude, bhavas.houses),
    }))
  return { bhavas, positions }
}

export function generateHoroscope(input: HoroscopeInput, mode?: 'horoscope'): HoroscopeReport
export function generateHoroscope(input: HoroscopeInput, mode: 'panchanga'): PanchangaReport
export function generateHoroscope(input: HoroscopeInput, mode: ReportMode): ReportData
export function generateHoroscope(input: HoroscopeInput, mode: ReportMode = 'horoscope'): ReportData {
  const birth = resolveBirth(input)
  const ayanamsa = ayanamsaAt(birth.instant, input.method)
  const planets = calculatePlanetPositions(birth.instant, ayanamsa)
  const moon = planets[1].longitude
  const panchanga = calculatePanchanga(planets[0].longitude, moon, birth.weekday)
  const details = { input: { ...input }, birth, ayanamsa, panchanga }
  if (mode === 'panchanga') return { ...details, mode }

  const { bhavas, positions } = chartPositions(birth.instant, birth, ayanamsa, planets)
  const signs = Object.fromEntries(positions.map(({ id, sign }) => [id, sign])) as Record<ChartPoint, number>
  return {
    ...details, mode, bhavas, positions, charts: vargaDivisions.map((division, index) => ({
      division, placements: positions.map(({ id, vargas }) => ({ id, cell: vargas[index] })),
    })),
    bhavaChart: positions.map(({ id, house }) => ({ id, cell: house - 1 })),
    ashtakavarga: calculateAshtakavarga(signs),
    dashas: calculateDashas(moon, birth.instant),
  }
}
