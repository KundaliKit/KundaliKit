import { readFileSync } from 'node:fs'
import { normalizeDegrees } from '../src/astro/angles.ts'
import { ayanamsaAt, calculatePlanetPositions } from '../src/astro/ephemeris.ts'
import { calculatePanchanga, generateHoroscope, locateZodiac, type HoroscopeInput } from '../src/astro/horoscope.ts'

const planets = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const
type Planet = typeof planets[number]
type SiderealPlanet = Planet | 'rahu'
type TransitionField = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'sign' | 'sunSign'

const jpl = readReference<{
  samples: { utc: string; longitudeDegrees: Record<Planet, number> }[]
}>('jpl-horizons')
const swiss = readReference<{
  samples: {
    id: string
    input: HoroscopeInput
    utc: string
    ayanamsaDegrees: number
    ascendantDegrees: number
    houseMidpointsDegrees: number[]
    houseStartsDegrees: number[]
    planets: Record<SiderealPlanet, { longitudeDegrees: number; longitudeDegreesPerDay: number }>
  }[]
}>('swiss-ephemeris')
const imd = readReference<{
  source: { offset: string }
  days: {
    date: string
    transitions: { field: TransitionField; time: string; before: number; after: number; event: string }[]
  }[]
}>('imd-panchanga')

const tropicalLongitudeLimitArcmin = 0.25
const siderealLongitudeLimitArcmin = 0.5
const transitionLimitMinutes = 2

export interface AccuracyCheck {
  source: 'JPL Horizons' | 'Swiss Ephemeris' | 'IMD Panchang'
  quantity: string
  sample: string
  expected: number | string
  actual: number | string | null
  unit: 'arcmin' | 'minutes' | 'exact'
  error: number | null
  tolerance: number
}

function readReference<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`./fixtures/validation/${name}.json`, import.meta.url), 'utf8'))
}

function angleCheck(source: AccuracyCheck['source'], quantity: string, sample: string,
  actual: number, expected: number, tolerance: number): AccuracyCheck {
  const error = (normalizeDegrees(actual - expected + 180) - 180) * 60
  return { source, quantity, sample, expected, actual, error, tolerance, unit: 'arcmin' }
}

function exactCheck(source: AccuracyCheck['source'], quantity: string, sample: string,
  actual: string | number, expected: string | number): AccuracyCheck {
  return { source, quantity, sample, expected, actual, error: actual === expected ? 0 : 1, tolerance: 0, unit: 'exact' }
}

export function passesAccuracyCheck({ error, tolerance }: AccuracyCheck) {
  return error !== null && Number.isFinite(error) && Math.abs(error) <= tolerance
}

function evaluateTropicalPositions() {
  return jpl.samples.flatMap(({ utc, longitudeDegrees }) => {
    const actual = calculatePlanetPositions(new Date(utc))
    return planets.map((planet) => angleCheck('JPL Horizons', planet, utc,
      actual.find(({ id }) => id === planet)?.longitude ?? NaN, longitudeDegrees[planet], tropicalLongitudeLimitArcmin))
  })
}

function evaluateSiderealCharts() {
  const source = 'Swiss Ephemeris'
  return swiss.samples.flatMap((reference) => {
    const report = generateHoroscope(reference.input)
    const { id, utc, input: { method } } = reference
    const checks = [
      exactCheck(source, 'birth UTC', id, report.birth.instant.toISOString(), new Date(utc).toISOString()),
      angleCheck(source, `${method} ayanamsa`, id, report.ayanamsa, reference.ayanamsaDegrees, 0.5),
      angleCheck(source, 'ascendant', id, report.bhavas.ascendant, reference.ascendantDegrees, 2),
    ]
    for (const planet of [...planets, 'rahu'] as const) {
      const expected = reference.planets[planet]
      const actual = report.positions.find(({ id }) => id === planet)
      checks.push(angleCheck(source, 'sidereal longitude', `${id} ${planet}`,
        actual?.longitude ?? NaN, expected.longitudeDegrees, siderealLongitudeLimitArcmin))
      // A sampled rate and an instantaneous speed can disagree near a station.
      if (Math.abs(expected.longitudeDegreesPerDay) >= 0.02) {
        checks.push(exactCheck(source, 'planetary motion', `${id} ${planet}`,
          actual ? (actual.retrograde ? 'retrograde' : 'direct') : 'missing',
          expected.longitudeDegreesPerDay < 0 ? 'retrograde' : 'direct'))
      }
    }
    for (const [index, house] of report.bhavas.houses.entries()) {
      const sample = `${id} house ${house.number}`
      checks.push(
        angleCheck(source, 'Bhava midpoint', sample, house.midpoint, reference.houseMidpointsDegrees[index], 2),
        angleCheck(source, 'Bhava start', sample, house.start, reference.houseStartsDegrees[index], 2),
      )
    }
    return checks
  })
}

function panchangaValue(epochSeconds: number, field: TransitionField) {
  const instant = new Date(epochSeconds * 1000)
  const [sun, moon] = calculatePlanetPositions(instant, ayanamsaAt(instant, 'lahiri'))
  if (field === 'sunSign') return locateZodiac(sun.longitude).sign
  return calculatePanchanga(sun.longitude, moon.longitude, instant.getUTCDay())[field]
}

function evaluatePanchangaTransitions() {
  return imd.days.flatMap(({ date, transitions }) => transitions.map(({ field, time, before, after, event }): AccuracyCheck => {
    // The almanac uses hours above 24 for transitions before the following sunrise.
    const [hours, minutes] = time.split(':').map(Number)
    const published = Date.parse(`${date}T00:00:00${imd.source.offset}`) / 1000 + hours * 3600 + minutes * 60
    let lower = published - 2 * 3600
    let upper = published + 2 * 3600
    const bracketed = panchangaValue(lower, field) === before && panchangaValue(upper, field) === after
    if (bracketed) {
      while (upper - lower > 1) {
        const midpoint = Math.floor((upper + lower) / 2)
        if (panchangaValue(midpoint, field) === before) lower = midpoint
        else upper = midpoint
      }
    }
    const found = bracketed && panchangaValue(upper, field) === after
    const utcText = (seconds: number) => new Date(seconds * 1000).toISOString()
    return {
      source: 'IMD Panchang', quantity: field, sample: `${date} ${time} IST ${event}`,
      expected: utcText(published), actual: found ? utcText(upper) : null,
      error: found ? (upper - published) / 60 : null,
      tolerance: transitionLimitMinutes, unit: 'minutes',
    }
  }))
}

export function evaluateCalculationAccuracy() {
  return [...evaluateTropicalPositions(), ...evaluateSiderealCharts(), ...evaluatePanchangaTransitions()]
}
