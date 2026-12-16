import assert from 'node:assert/strict'
import test from 'node:test'
import { ephemerisTime } from '../src/astro/ephemeris-time.ts'
import { evaluateCalculationAccuracy, passesAccuracyCheck } from './calculation-validation.ts'

const checks = evaluateCalculationAccuracy()
const suites = [
  { source: 'JPL Horizons', minimumChecks: 84 },
  { source: 'Swiss Ephemeris', minimumChecks: 289 },
  { source: 'IMD Panchang', minimumChecks: 18 },
  { source: 'US Naval Observatory', minimumChecks: 37 },
] as const

for (const { source, minimumChecks } of suites) {
  test(`${source} cases stay within the documented regression tolerances`, () => {
    const cases = checks.filter((check) => check.source === source)
    assert.ok(cases.length >= minimumChecks, `Expected at least ${minimumChecks} checks, got ${cases.length}`)
    const failures = cases.filter((check) => !passesAccuracyCheck(check))
    assert.deepEqual(failures, [], JSON.stringify(failures, null, 2))
  })
}

test('ephemeris time uses the IERS offset in effect at the UTC instant', () => {
  const j2000 = Date.UTC(2000, 0, 1, 12)
  const secondsPerDay = 86_400
  const samples = [
    ['1972-01-01T00:00:00Z', 42.184],
    ['2016-12-31T23:59:59Z', 68.184],
    ['2017-01-01T00:00:00Z', 69.184],
    ['2199-12-31T23:59:59Z', 69.184],
  ] as const
  for (const [utc, expected] of samples) {
    const instant = new Date(utc)
    const utcDays = (instant.getTime() - j2000) / (secondsPerDay * 1000)
    const offset = (ephemerisTime(instant).tt - utcDays) * secondsPerDay
    assert.ok(Math.abs(offset - expected) < 0.001, `${utc} converts to TT with offset ${offset}`)
  }
})

test('accuracy checks reject an out-of-tolerance value or an unlocated transition', () => {
  const check = checks.find(({ source }) => source === 'IMD Panchang')
  assert.ok(check)
  assert.equal(passesAccuracyCheck({ ...check, error: -check.tolerance - 0.01 }), false)
  assert.equal(passesAccuracyCheck({ ...check, actual: null, error: null }), false)
  assert.equal(passesAccuracyCheck({ ...check, error: NaN }), false)
})
