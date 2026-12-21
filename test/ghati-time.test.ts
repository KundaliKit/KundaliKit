import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { Observer } from 'astronomy-engine'
import { convertGhatiReading, elapsedVighatis, instantFromGhatis, splitVedicTime, splitVighatis } from '../src/astro/ghati-time.ts'
import { calculateGhatiTiming, geometricSunrisesOnDate, searchGeometricSunrise, sunriseLookbackDays } from '../src/astro/geometric-sunrise.ts'

test('ghati and vighati convert to 24-minute and 24-second intervals', () => {
  const sunrise = new Date('2000-01-01T06:00:00Z')
  const instant = instantFromGhatis(sunrise, '೧', '१२')
  assert.ok(instant)
  assert.equal(instant.toISOString(), '2000-01-01T06:28:48.000Z')
  assert.deepEqual(splitVighatis(elapsedVighatis(instant, sunrise)), { ghati: 1, vighati: 12 })
  assert.deepEqual(splitVighatis(60), { ghati: 1, vighati: 0 })
  assert.equal(instantFromGhatis(sunrise, '1', '60'), null)
  assert.equal(instantFromGhatis(sunrise, '-1', '0'), null)
})

test('vipala adds 0.4-second steps and must stay below 60', () => {
  const sunrise = new Date('2000-01-01T06:00:00Z')
  const instant = instantFromGhatis(sunrise, '1', '12', '5')
  assert.ok(instant)
  assert.equal(instant.toISOString(), '2000-01-01T06:28:50.000Z')
  assert.deepEqual(splitVedicTime(instant.getTime() - sunrise.getTime()), { ghati: 1, vighati: 12, vipala: 5 })
  assert.equal(instantFromGhatis(sunrise, '0', '0', '60'), null)
  assert.equal(instantFromGhatis(sunrise, '0', '0', '-1'), null)
})

test('the live Vedic clock advances in Vipalas and carries into Vighati and Ghati', () => {
  assert.deepEqual(splitVedicTime(-1), { ghati: 0, vighati: 0, vipala: 0 })
  assert.deepEqual(splitVedicTime(399), { ghati: 0, vighati: 0, vipala: 0 })
  assert.deepEqual(splitVedicTime(400), { ghati: 0, vighati: 0, vipala: 1 })
  assert.deepEqual(splitVedicTime(1000), { ghati: 0, vighati: 0, vipala: 2 })
  assert.deepEqual(splitVedicTime(23_999), { ghati: 0, vighati: 0, vipala: 59 })
  assert.deepEqual(splitVedicTime(24_000), { ghati: 0, vighati: 1, vipala: 0 })
  assert.deepEqual(splitVedicTime(1_439_999), { ghati: 0, vighati: 59, vipala: 59 })
  assert.deepEqual(splitVedicTime(1_440_000), { ghati: 1, vighati: 0, vipala: 0 })
})

test('before-dawn times use the preceding sunrise and reverse conversion can cross midnight', () => {
  const location = { latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' }
  const date = Temporal.PlainDate.from('2000-01-01')
  const [sunrise] = geometricSunrisesOnDate(date, location)
  assert.ok(sunrise)
  const instant = instantFromGhatis(sunrise, '50', '0')
  assert.ok(instant)
  const local = Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(location.timeZone)
  assert.equal(local.toPlainDate().toString(), '2000-01-02')
  const observer = new Observer(location.latitude, location.longitude, 0)
  const precedingSunrise = searchGeometricSunrise(instant, observer, -sunriseLookbackDays)
  assert.ok(precedingSunrise)
  assert.ok(Math.abs(precedingSunrise.getTime() - sunrise.getTime()) < 1000)
  assert.deepEqual(splitVighatis(Math.round(elapsedVighatis(instant, precedingSunrise))), { ghati: 50, vighati: 0 })
})

test('a reading at or past the next sunrise is rejected', () => {
  const location = { latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' }
  const [sunrise] = geometricSunrisesOnDate(Temporal.PlainDate.from('2026-12-19'), location)
  assert.ok(sunrise)
  const nextSunrise = searchGeometricSunrise(new Date(sunrise.getTime() + 1000), new Observer(location.latitude, location.longitude, 0), 2)
  assert.ok(nextSunrise)
  const dayLength = nextSunrise.getTime() - sunrise.getTime()
  assert.deepEqual(convertGhatiReading(sunrise, nextSunrise, '65', '0'), { error: 'afterNextSunrise', dayLength })
  // In late December each sunrise is a little later, so the day lasts just over 60 ghati.
  assert.ok(dayLength > 60 * 1_440_000 && dayLength < 60 * 1_440_000 + 60_000)
  assert.ok('instant' in convertGhatiReading(sunrise, nextSunrise, '60', '0'))
  assert.deepEqual(convertGhatiReading(sunrise, nextSunrise, '60', '3'), { error: 'afterNextSunrise', dayLength })
  assert.deepEqual(convertGhatiReading(sunrise, nextSunrise, '1', '60'), { error: 'invalidGhati' })
  const last = convertGhatiReading(sunrise, nextSunrise, '59', '50')
  assert.ok('instant' in last && last.instant < nextSunrise)
})

test('a skipped civil date has no geometric sunrise', () => {
  const date = Temporal.PlainDate.from('2011-12-30')
  assert.deepEqual(geometricSunrisesOnDate(date, { latitude: -13.83, longitude: -171.75, timeZone: 'Pacific/Apia' }), [])
})

test('zero ghati resolves to the same sunrise within the crossing tolerance', () => {
  const location = { latitude: 14.623612040200598, longitude: 74.83862591610387, timeZone: 'Asia/Kolkata' }
  const date = Temporal.PlainDate.from('2026-12-16')
  const [sunrise] = geometricSunrisesOnDate(date, location)
  assert.ok(sunrise)
  const observer = new Observer(location.latitude, location.longitude, 0)
  const clockSecond = new Date(Math.ceil(sunrise.getTime() / 1000) * 1000)
  for (const instant of [sunrise, clockSecond]) {
    const timing = calculateGhatiTiming(instant, observer)
    assert.ok(timing)
    // The two altitude searches can differ within the clock's displayed second.
    assert.ok(Math.abs(timing.sunrise.getTime() - sunrise.getTime()) < 1000)
    assert.ok(timing.elapsedGhatis >= 0 && timing.elapsedGhatis < 1 / 120)
  }
  const before = calculateGhatiTiming(new Date(sunrise.getTime() - 1000), observer)
  assert.ok(before && before.elapsedGhatis > 59)
})
