import { Temporal } from '@js-temporal/polyfill'
import { e_tilt, MakeTime, Observer, SiderealTime } from 'astronomy-engine'
import { nakshatraPosition, normalizeDegrees, radians } from './angles.ts'
import { calculateAshtakavarga } from './ashtakavarga.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { resolveBirth, type BirthInput } from './birth.ts'
import { calculateBirthPanchanga } from './birth-panchanga.ts'
import { calculateAshtottari, calculateDashas, dashaYearDays } from './dasha.ts'
import { ayanamsaAt, calculatePlanetPositions, type PlanetId, type PlanetPosition } from './ephemeris.ts'
import { calculateGhatiTiming, geometricSunrisesOnDate } from './geometric-sunrise.ts'
import { calculateRiseSet } from './rise-set.ts'
import { calculateBirthSiderealTiming } from './nakshatra-timing.ts'
import { calculateBirthPhaseTiming, degreesPerTithi, karanaFromHalfTithi } from './tithi.ts'
import type { UpagrahaId } from './upagraha.ts'

const vargaDivisions = [1, 3, 7, 9, 10, 12, 16, 30] as const
const navamsaTimeCheckMinutes = 5
// Parashari D30 pairs of exclusive upper degrees and zero-based signs.
const oddTrimsamsas = [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]] as const
const evenTrimsamsas = [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]] as const

export type ReportMode = 'horoscope' | 'panchanga'
export type Sex = '' | 'male' | 'female'
export type ChartPoint = PlanetId | 'ascendant'
type VargaDivision = (typeof vargaDivisions)[number]

export interface HoroscopeInput extends BirthInput {
  method: AyanamsaSelection
  name?: string
  father?: string
  mother?: string
  gotra?: string
  sex?: Sex
  place?: string
}

export interface ChartPlacement {
  id: ChartPoint | UpagrahaId
  cell: number
}

interface DivisionalChart {
  division: VargaDivision
  placements: ChartPlacement[]
}

interface ChartPosition extends ReturnType<typeof locateZodiac> {
  longitude: number
  vargas: number[]
  house: number
}

interface HoroscopePosition extends ChartPosition {
  id: ChartPoint
  retrograde: boolean
}

interface UpagrahaPosition extends ChartPosition {
  id: UpagrahaId
  retrograde: null
  instant: Date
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
  riseSet: ReturnType<typeof calculateRiseSet>
}

interface PanchangaReport extends ReportDetails {
  mode: 'panchanga'
  geometricSunrises: Date[]
  ghatiTiming: ReturnType<typeof calculateGhatiTiming>
}

interface HoroscopeReport extends ReportDetails {
  mode: 'horoscope'
  birthPanchanga: Omit<ReturnType<typeof calculateBirthPanchanga>, 'upagrahaInstants'>
  bhavas: ReturnType<typeof calculateBhavas>
  positions: HoroscopePosition[]
  upagrahas: UpagrahaPosition[]
  mandi: UpagrahaPosition | null
  charts: DivisionalChart[]
  /** Here a cell is the Bhava (house) number minus one, not a sign; the report draws house h in the sign h - 1 after the Lagna. */
  bhavaChart: ChartPlacement[]
  ashtakavarga: ReturnType<typeof calculateAshtakavarga>
  dashas: ReturnType<typeof calculateDashas>
  ashtottariDashas: ReturnType<typeof calculateAshtottari>
  birthPhaseTiming: ReturnType<typeof calculateBirthPhaseTiming>
  birthSiderealTiming: ReturnType<typeof calculateBirthSiderealTiming>
  dashaBalance: Pick<ReturnType<typeof calculateDashas>[number], 'lord' | 'end'> & { remainingDays: number; yearDays: number }
  navamsaTimeSensitivity: ReturnType<typeof navamsaTimeSensitivity>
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
  const tithiValue = elongation / degreesPerTithi
  const nakshatraValue = nakshatraPosition(moon)
  const yogaValue = normalizeDegrees(sun + moon) * 3 / 40
  const rasiValue = normalizeDegrees(moon) / 30
  const tithi = Math.floor(tithiValue)
  const halfTithi = Math.floor(tithiValue * 2)
  const karana = karanaFromHalfTithi(halfTithi)
  return {
    ...locateZodiac(moon), weekday, tithi, karana,
    paksha: Math.floor(tithi / 15),
    yoga: Math.floor(yogaValue),
    tithiValue, nakshatraValue, yogaValue, rasiValue,
  }
}

export function calculateBhavas(instant: Date, latitude: number, longitude: number, ayanamsa: number) {
  const time = MakeTime(instant)
  const { mobl: obliquity, ee: equationOfEquinoxes } = e_tilt(time)
  // Use the mean equinox for the axes to match the sidereal planet positions.
  const siderealTime = normalizeDegrees(15 * (SiderealTime(time) - equationOfEquinoxes / 3600) + longitude) / 15
  const meridian = siderealTime * 15 * radians
  const tilt = obliquity * radians
  const sinMeridian = Math.sin(meridian)
  const cosMeridian = Math.cos(meridian)
  const cosTilt = Math.cos(tilt)
  const mc = normalizeDegrees(Math.atan2(sinMeridian, cosMeridian * cosTilt) / radians - ayanamsa)
  const ic = normalizeDegrees(mc + 180)
  const horizon = sinMeridian * cosTilt + Math.tan(latitude * radians) * Math.sin(tilt)
  let ascendant = normalizeDegrees(Math.atan2(cosMeridian, -horizon) / radians - ayanamsa)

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

function navamsaSign(longitude: number) {
  return Math.floor(nakshatraPosition(longitude) * 4) % 12
}

function navamsaTimeSensitivity(birth: ReturnType<typeof resolveBirth>, method: AyanamsaSelection, ascendant: number) {
  const { instant, latitude, longitude } = birth
  const offset = navamsaTimeCheckMinutes * 60_000
  const signAt = (epoch: number) => {
    const time = new Date(epoch)
    return navamsaSign(calculateBhavas(time, latitude, longitude, ayanamsaAt(time, method)).ascendant)
  }
  const sign = navamsaSign(ascendant)
  const earlierSign = signAt(instant.getTime() - offset)
  const laterSign = signAt(instant.getTime() + offset)
  return earlierSign === sign && laterSign === sign ? null : { minutes: navamsaTimeCheckMinutes, earlierSign, laterSign }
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
    navamsaSign(angle),
    (sign + Math.floor(degree / 3) + (isOddSign ? 0 : 8)) % 12,
    (sign + Math.floor(degree / 2.5)) % 12,
    Math.floor(angle * 16 / 30) % 12,
    trimsamsa[1],
  ]
}

function placeChartPoint(longitude: number, houses: Bhava[]): ChartPosition {
  return { longitude, ...locateZodiac(longitude), vargas: calculateVargas(longitude), house: locateBhava(longitude, houses) }
}

export function chartPositions(instant: Date, location: { latitude: number; longitude: number },
  selection: number | AyanamsaSelection, planets: PlanetPosition[] = calculatePlanetPositions(instant, selection)) {
  const ayanamsa = typeof selection === 'number' ? selection : ayanamsaAt(instant, selection)
  const bhavas = calculateBhavas(instant, location.latitude, location.longitude, ayanamsa)
  const positions: HoroscopePosition[] = [{ id: 'ascendant' as const, longitude: bhavas.ascendant, retrograde: false }, ...planets]
    .map((position) => ({ ...position, ...placeChartPoint(position.longitude, bhavas.houses) }))
  return { bhavas, positions }
}

export function generateHoroscope(input: HoroscopeInput, mode?: 'horoscope'): HoroscopeReport
export function generateHoroscope(input: HoroscopeInput, mode: 'panchanga'): PanchangaReport
export function generateHoroscope(input: HoroscopeInput, mode: ReportMode): ReportData
export function generateHoroscope(input: HoroscopeInput, mode: ReportMode = 'horoscope'): ReportData {
  const birth = resolveBirth(input)
  const ayanamsa = ayanamsaAt(birth.instant, input.method)
  const planets = calculatePlanetPositions(birth.instant, input.method)
  const moon = planets[1].longitude
  const panchanga = calculatePanchanga(planets[0].longitude, moon, birth.weekday)
  const method = typeof input.method === 'string' ? input.method : { ...input.method }
  const details = { input: { ...input, method }, birth, ayanamsa, panchanga, riseSet: calculateRiseSet(input.date, birth) }
  if (mode === 'panchanga') return {
    ...details, mode,
    geometricSunrises: geometricSunrisesOnDate(Temporal.PlainDate.from(input.date), birth),
    ghatiTiming: calculateGhatiTiming(birth.instant, new Observer(birth.latitude, birth.longitude, 0)),
  }

  const { bhavas, positions } = chartPositions(birth.instant, birth, ayanamsa, planets)
  const signs = Object.fromEntries(positions.map(({ id, sign }) => [id, sign])) as Record<ChartPoint, number>
  const { upagrahaInstants, ...birthPanchanga } = calculateBirthPanchanga(birth, method, panchanga, planets[0].longitude)
  const upagrahas: UpagrahaPosition[] = upagrahaInstants.map(({ id, instant }) => {
    const { ascendant } = calculateBhavas(instant, birth.latitude, birth.longitude, ayanamsaAt(instant, method))
    return { id, instant, retrograde: null, ...placeChartPoint(ascendant, bhavas.houses) }
  })
  const chartPoints = [...positions, ...upagrahas]
  const dashas = calculateDashas(moon, birth.instant)
  const { lord, end } = dashas[0]
  return {
    ...details, mode, birthPanchanga, bhavas, positions, upagrahas,
    birthPhaseTiming: calculateBirthPhaseTiming(birth.instant, birthPanchanga.sunrise),
    birthSiderealTiming: calculateBirthSiderealTiming(birth.instant, birthPanchanga.sunrise, birthPanchanga.nextSunrise, method),
    dashaBalance: { lord, end, remainingDays: (end.getTime() - birth.instant.getTime()) / 86_400_000, yearDays: dashaYearDays },
    navamsaTimeSensitivity: navamsaTimeSensitivity(birth, method, bhavas.ascendant),
    // Keep the original field for CLI callers.
    mandi: upagrahas.find(({ id }) => id === 'mandi') ?? null,
    charts: vargaDivisions.map((division, index) => ({
      division, placements: chartPoints.map(({ id, vargas }) => ({ id, cell: vargas[index] })),
    })),
    bhavaChart: chartPoints.map(({ id, house }) => ({ id, cell: house - 1 })),
    ashtakavarga: calculateAshtakavarga(signs),
    dashas,
    ashtottariDashas: calculateAshtottari(moon, birth.instant, signs),
  }
}
