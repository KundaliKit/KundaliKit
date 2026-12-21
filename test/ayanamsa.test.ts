import assert from 'node:assert/strict'
import test from 'node:test'
import { parseAyanamsaCorrection, type CustomAyanamsa } from '../src/astro/ayanamsa.ts'
import { normalizeDegrees } from '../src/astro/angles.ts'
import { ayanamsaAt } from '../src/astro/ephemeris.ts'
import { chartPositions, generateHoroscope } from '../src/astro/horoscope.ts'

test('custom ayanamsa corrections accept degrees, arcminutes, and fractional arcseconds in all supported digits', () => {
  assert.equal(parseAyanamsaCorrection('೧', '०२', '٣'), null)
  assert.equal(parseAyanamsaCorrection('೧', '०२', '3.125'), 3723.125)
  assert.equal(parseAyanamsaCorrection('೧', '०२', '३,१२५'), 3723.125)
  assert.equal(parseAyanamsaCorrection('0', '0', '1,2.3'), null)
  assert.equal(parseAyanamsaCorrection('', '', ''), 0)
  assert.equal(parseAyanamsaCorrection('359', '59', '59.999'), 1_295_999.999)
  for (const [degrees, minutes, seconds] of [['-1', '0', '0'], ['1.5', '0', '0'], ['360', '0', '0'], ['0', '60', '0'], ['0', '0', '60'], ['0', '0', '1e-3']]) {
    assert.equal(parseAyanamsaCorrection(degrees, minutes, seconds), null)
  }
})

test('custom ayanamsas apply the signed correction to charts, Panchanga, and subsequent sky calculations', () => {
  const input = { date: '2026-12-14', time: '17:30', timeZone: 'Asia/Kolkata', latitude: 12.9716, longitude: 77.5946 }
  for (const [base, correctionArcseconds] of [['raman', -3723.125], ['true-lahiri', 3723.125], ['lahiri', -61.5]] as const) {
    const preset: CustomAyanamsa = { id: `custom:${base}`, name: `Adjusted ${base}`, base, correctionArcseconds }
    const original = generateHoroscope({ ...input, method: base })
    const adjusted = generateHoroscope({ ...input, method: preset })
    const correction = correctionArcseconds / 3600
    assert.ok(Math.abs(adjusted.ayanamsa - original.ayanamsa - correction) < 1e-12)
    for (const [index, point] of adjusted.positions.entries()) {
      const expected = normalizeDegrees(original.positions[index].longitude - correction)
      assert.ok(Math.abs(point.longitude - expected) < 1e-10, point.id)
    }
    const panchanga = generateHoroscope({ ...input, method: preset }, 'panchanga')
    assert.deepEqual(panchanga.panchanga, adjusted.panchanga)
    assert.equal(panchanga.panchanga.tithi, original.panchanga.tithi)

    preset.correctionArcseconds = 0
    const next = generateHoroscope({ ...input, date: '2026-12-15', method: adjusted.input.method })
    assert.deepEqual(chartPositions(next.birth.instant, next.birth, adjusted.input.method).positions, next.positions)
    assert.notEqual(next.ayanamsa, generateHoroscope({ ...input, date: '2026-12-15', method: base }).ayanamsa)
  }
})

test('N. C. Lahiri stays within 5 arcseconds of the Swiss Ephemeris Lahiri ayanamsa', () => {
  // Mean values from Swiss Ephemeris 2.10.03 in SIDM_LAHIRI mode, at 12:00 UT on 1 January.
  for (const [year, degrees] of [[1900, 22.460549706], [1950, 23.158744262], [2000, 23.857092354], [2050, 24.555632229], [2100, 25.254287404]]) {
    assert.ok(Math.abs(ayanamsaAt(new Date(`${year}-01-01T12:00:00Z`), 'lahiri') - degrees) * 3600 < 5, `${year}`)
  }
})

test('N. C. Lahiri follows its mean polynomial from the 1900 epoch', () => {
  assert.ok(Math.abs(ayanamsaAt(new Date('1899-12-31T12:00:00Z'), 'lahiri') - 22.460148) < 1e-12)
  assert.ok(Math.abs(ayanamsaAt(new Date('2000-01-01T12:00:00Z'), 'lahiri') - 23.856498) < 1e-12)
})
