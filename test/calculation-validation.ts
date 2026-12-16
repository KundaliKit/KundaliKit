import { readFileSync } from 'node:fs'
import { normalizeDegrees } from '../src/astro/angles.ts'
import { ayanamsaAt, calculatePlanetPositions } from '../src/astro/ephemeris.ts'
import { calculatePanchanga, generateHoroscope, locateZodiac, type HoroscopeInput } from '../src/astro/horoscope.ts'
import type { calculateRiseSet } from '../src/astro/rise-set.ts'

const planets = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const
type Planet = typeof planets[number]
type SiderealPlanet = Planet | 'rahu'
type TransitionField = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'sign' | 'sunSign'
interface Transition {
  field: TransitionField
  before: number
  after: number
  event: string
}
type RiseSetEvent = keyof ReturnType<typeof calculateRiseSet>
interface RiseSetDay {
  id: string
  date: string
  latitude: number
  longitude: number
  timeZone: string
  offset: string
  times: Record<RiseSetEvent, string[]>
}

const jpl = readReference<{
  samples: { utc: string; longitudeDegrees: Record<Planet, number> }[]
}>('jpl-horizons')
const swiss = readReference<{
  trueChitraSamples: { utc: string; ayanamsaDegrees: number; moonLongitudeDegrees: number }[]
  trueChitraTransitions: (Transition & { utc: string })[]
  samples: {
    id: string
    input: HoroscopeInput
    utc: string
    ayanamsaDegrees: number
    obliquityDegrees: number
    localSiderealHours: number
    ascendantDegrees: number
    houseMidpointsDegrees: number[]
    houseStartsDegrees: number[]
    planets: Record<SiderealPlanet, { longitudeDegrees: number; longitudeDegreesPerDay: number }>
  }[]
}>('swiss-ephemeris')
const imd = readReference<{
  source: { offset: string }
  riseSetDays: RiseSetDay[]
  days: {
    date: string
    transitions: (Transition & { time: string })[]
  }[]
}>('imd-panchanga')
const usno = readReference<{ days: RiseSetDay[] }>('usno-rise-set')

const tropicalLongitudeLimitArcmin = 0.25
const siderealLongitudeLimitArcmin = 0.5
const bhavaLimitArcmin = 0.25
const transitionLimitMinutes = 2
const riseSetEvents = ['sunrise', 'sunset', 'moonrise', 'moonset'] as const

export interface AccuracyCheck {
  source: 'JPL Horizons' | 'Swiss Ephemeris' | 'IMD Panchang' | 'US Naval Observatory'
  quantity: string
  sample: string
  expected: number | string
  actual: number | string | null
  unit: 'arcmin' | 'arcsec' | 'minutes' | 'exact'
  error: number | null
  tolerance: number
}

function readReference<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`./fixtures/validation/${name}.json`, import.meta.url), 'utf8'))
}

function angleCheck(source: AccuracyCheck['source'], quantity: string, sample: string,
  actual: number, expected: number, tolerance: number, unit: 'arcmin' | 'arcsec' = 'arcmin'): AccuracyCheck {
  const error = (normalizeDegrees(actual - expected + 180) - 180) * (unit === 'arcsec' ? 3600 : 60)
  return { source, quantity, sample, expected, actual, error, tolerance, unit }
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
      angleCheck(source, 'mean obliquity', id, report.bhavas.obliquity, reference.obliquityDegrees, 0.02),
      angleCheck(source, 'local mean sidereal time', id, report.bhavas.siderealTime * 15, reference.localSiderealHours * 15, 0.02),
      angleCheck(source, 'ascendant', id, report.bhavas.ascendant, reference.ascendantDegrees, bhavaLimitArcmin),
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
        angleCheck(source, 'Bhava midpoint', sample, house.midpoint, reference.houseMidpointsDegrees[index], bhavaLimitArcmin),
        angleCheck(source, 'Bhava start', sample, house.start, reference.houseStartsDegrees[index], bhavaLimitArcmin),
      )
    }
    return checks
  })
}

function evaluateTrueChitra() {
  const source = 'Swiss Ephemeris'
  return swiss.trueChitraSamples.flatMap(({ utc, ayanamsaDegrees, moonLongitudeDegrees }) => {
    const instant = new Date(utc)
    const [, moon] = calculatePlanetPositions(instant, 'true-lahiri')
    return [
      angleCheck(source, 'True Lahiri ayanamsa', utc, ayanamsaAt(instant, 'true-lahiri'), ayanamsaDegrees, 0.05, 'arcsec'),
      angleCheck(source, 'True Lahiri Moon longitude', utc, moon.longitude, moonLongitudeDegrees, 0.25),
    ]
  })
}

function panchangaValue(epochSeconds: number, field: TransitionField) {
  const instant = new Date(epochSeconds * 1000)
  const [sun, moon] = calculatePlanetPositions(instant, 'true-lahiri')
  if (field === 'sunSign') return locateZodiac(sun.longitude).sign
  return calculatePanchanga(sun.longitude, moon.longitude, instant.getUTCDay())[field]
}

function evaluateTransition(source: AccuracyCheck['source'], referenceTime: number, sample: string,
  { field, before, after }: Transition): AccuracyCheck {
  let lower = referenceTime - 2 * 3600
  let upper = referenceTime + 2 * 3600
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
    source, quantity: field, sample,
    expected: utcText(referenceTime), actual: found ? utcText(upper) : null,
    error: found ? (upper - referenceTime) / 60 : null,
    tolerance: transitionLimitMinutes, unit: 'minutes',
  }
}

function evaluatePanchangaTransitions() {
  const imdChecks = imd.days.flatMap(({ date, transitions }) => transitions.flatMap((transition) => {
    const { field, time, event } = transition
    // Longitude differences cancel the almanac's ayanamsa for tithi and karana.
    if (field !== 'tithi' && field !== 'karana') return []
    // The almanac uses hours above 24 for transitions before the following sunrise.
    const [hours, minutes] = time.split(':').map(Number)
    const published = Date.parse(`${date}T00:00:00${imd.source.offset}`) / 1000 + hours * 3600 + minutes * 60
    return [evaluateTransition('IMD Panchang', published, `${date} ${time} IST ${event}`, transition)]
  }))
  const swissChecks = swiss.trueChitraTransitions.map((transition) =>
    evaluateTransition('Swiss Ephemeris', Date.parse(transition.utc) / 1000, transition.event, transition))
  return [...imdChecks, ...swissChecks]
}

export function evaluateCalculationAccuracy() {
  return [
    ...evaluateTropicalPositions(), ...evaluateSiderealCharts(), ...evaluateTrueChitra(), ...evaluatePanchangaTransitions(),
    ...evaluateRiseSet('IMD Panchang', imd.riseSetDays, 2),
    ...evaluateRiseSet('US Naval Observatory', usno.days, 1),
  ]
}

const accuracyGroups = [
  { id: 'tropical', source: 'JPL Horizons', unit: 'arcmin' },
  { id: 'sidereal', source: 'Swiss Ephemeris', unit: 'arcmin', quantities: ['sidereal longitude'] },
  { id: 'ayanamsa', source: 'Swiss Ephemeris', unit: 'arcsec' },
  { id: 'bhavas', source: 'Swiss Ephemeris', unit: 'arcmin', quantities: ['ascendant', 'Bhava midpoint', 'Bhava start'] },
  { id: 'siderealTransitions', source: 'Swiss Ephemeris', unit: 'minutes' },
  { id: 'panchangaTransitions', source: 'IMD Panchang', unit: 'minutes', quantities: ['tithi', 'karana'] },
  { id: 'imdHorizon', source: 'IMD Panchang', unit: 'minutes', quantities: riseSetEvents },
  { id: 'usnoHorizon', source: 'US Naval Observatory', unit: 'minutes', quantities: riseSetEvents },
] as const satisfies readonly {
  id: string; source: AccuracyCheck['source']; unit: Exclude<AccuracyCheck['unit'], 'exact'>; quantities?: readonly string[]
}[]

export function summarizeCalculationAccuracy() {
  const checks = evaluateCalculationAccuracy()
  const rows = accuracyGroups.map(group => {
    const { id, source, unit } = group
    const samples = checks.filter(check => check.source === source && check.unit === unit &&
      (!('quantities' in group) || group.quantities.some(quantity => check.quantity === quantity)))
    const errors = samples.flatMap(({ error }) => error !== null && Number.isFinite(error) ? [Math.abs(error)] : [])
    const tolerances = samples.map(({ tolerance }) => tolerance)
    return {
      id, source, unit, count: samples.length,
      maxError: errors.length > 0 && errors.length === samples.length ? Math.max(...errors) : null,
      tolerance: tolerances.length ? { min: Math.min(...tolerances), max: Math.max(...tolerances) } : null,
    }
  })
  return { rows, count: checks.length, passed: checks.filter(passesAccuracyCheck).length }
}

function evaluateRiseSet(source: AccuracyCheck['source'], days: RiseSetDay[], tolerance: number) {
  return days.flatMap(({ id, offset, times, ...location }) => {
    const { riseSet } = generateHoroscope({ ...location, time: '12:00', method: 'true-lahiri' }, 'panchanga')
    const sample = `${id}, ${location.date}`
    return riseSetEvents.flatMap((quantity): AccuracyCheck[] => {
      const expected = times[quantity]
      const actual = riseSet[quantity]
      if (expected.length === 0 || actual.length !== expected.length) {
        return [exactCheck(source, `${quantity} count`, sample, actual.length, expected.length)]
      }
      return expected.map((time, index) => {
        const published = new Date(`${location.date}T${time}:00${offset}`)
        return {
          source, quantity, sample, expected: published.toISOString(), actual: actual[index].toISOString(),
          error: (actual[index].getTime() - published.getTime()) / 60_000, tolerance, unit: 'minutes',
        }
      })
    })
  })
}
