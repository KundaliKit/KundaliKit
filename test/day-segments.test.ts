import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateBirthTiming } from '../src/astro/birth-panchanga.ts'
import { buildDaySegments, calculateVedicDayClock, segmentAt } from '../src/astro/day-segments.ts'

const bengaluru = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' }
const at = (iso: string) => new Date(Temporal.PlainDateTime.from(iso).toZonedDateTime(bengaluru.timeZone).epochMilliseconds)

test('the clock covers sunrise to the next sunrise without gaps in every mode', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  assert.ok(clock.sunrise < clock.sunset && clock.sunset < clock.nextSunrise)
  const modes = [['muhurta', 30], ['hora', 24], ['choghadiya', 16], ['kaala', 16]] as const
  for (const [mode, count] of modes) {
    const segments = clock[mode]
    assert.equal(segments.length, count, mode)
    assert.ok(segments.every(segment => Number.isInteger(segment.start) && Number.isInteger(segment.end)), `${mode} boundaries are whole milliseconds`)
    assert.equal(segments[0].start, clock.sunrise)
    assert.equal(segments.at(-1)?.end, clock.nextSunrise)
    segments.forEach((segment, index) => {
      assert.equal(segment.index, index)
      if (index) assert.equal(segment.start, segments[index - 1].end)
    })
  }
  for (const mode of ['muhurta', 'choghadiya', 'kaala'] as const) {
    assert.equal(clock[mode][clock[mode].length / 2 - 1].end, clock.sunset, mode)
    assert.deepEqual(clock[mode].map(segment => segment.night), clock[mode].map((_, index) => index >= clock[mode].length / 2))
  }
})

test('the weekday is the Vedic weekday of the sunrise that starts the day', () => {
  // At 03:00 on Friday 18 December the day began at Thursday's sunrise.
  assert.equal(calculateVedicDayClock(at('2026-12-18T03:00'), bengaluru)?.weekday, 4)
  assert.equal(calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)?.weekday, 5)
})

test('Abhijit is the middle daytime muhurta and Brahma is the second to last of the night', () => {
  const { muhurta, sunrise, sunset, nextSunrise } = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  const best = muhurta.filter(segment => segment.tone === 'best')
  assert.deepEqual(best.map(segment => segment.index), [7, 28])
  assert.ok(Math.abs((best[0].start + best[0].end) / 2 - (sunrise + sunset) / 2) < 1)
  assert.ok(Math.abs(best[1].end - (nextSunrise - (nextSunrise - sunset) / 15)) <= 1)
})

test('choghadiya follows the published sequence for each weekday', () => {
  const kinds = (weekday: number) => buildDaySegments(weekday, 0, 8, 16).choghadiya.map(segment => segment.kind)
  assert.deepEqual(kinds(0), ['udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh'])
  assert.deepEqual(kinds(1).slice(0, 8), ['amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit'])
  assert.deepEqual(kinds(1).slice(8), ['chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal'])
  assert.deepEqual(kinds(3).slice(0, 8), ['labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh'])
  assert.deepEqual(kinds(6).slice(8), ['labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh'])
  const tones = buildDaySegments(0, 0, 8, 16).choghadiya
  assert.ok(tones.filter(segment => ['amrit', 'shubh', 'labh'].includes(segment.kind)).every(segment => segment.tone === 'good'))
  assert.ok(tones.filter(segment => ['udveg', 'kaal', 'rog'].includes(segment.kind)).every(segment => segment.tone === 'avoid'))
})

test('hora and kaala lords agree with the birth timing at every moment of the day', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  for (let epoch = clock.sunrise + 60_000; epoch < clock.nextSunrise - 60_000; epoch += 37 * 60_000) {
    const timing = calculateBirthTiming({ ...bengaluru, instant: new Date(epoch) })
    assert.equal(segmentAt(clock.hora, epoch)?.lord, timing.hora?.lord, new Date(epoch).toISOString())
    assert.equal(segmentAt(clock.kaala, epoch)?.lord, timing.kaala, new Date(epoch).toISOString())
  }
})

test('there is no clock during the polar night', () => {
  const svalbard = { latitude: 78.2, longitude: 15.6, timeZone: 'Arctic/Longyearbyen' }
  assert.equal(calculateVedicDayClock(new Date('2026-12-21T12:00:00Z'), svalbard), null)
})

test('Rahu Kala, Yamaganda and Gulika share the daytime kaala boundaries of the dial', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  assert.deepEqual(clock.periods.map(period => period.id), ['rahu', 'yamaganda', 'gulika'])
  // Friday: Rahu Kala is the 4th eighth of the day, Yamaganda the 7th and Gulika the 2nd; Drik Panchang lists 10:51, 15:07 and 08:00.
  const slots = Object.fromEntries(clock.periods.map(period => [period.id, clock.kaala.findIndex(segment => segment.start === period.start && segment.end === period.end)]))
  assert.deepEqual(slots, { rahu: 3, yamaganda: 6, gulika: 1 })
  // The dial uses geometric sunrise and sunset, so allow a few minutes against the apparent-sunrise values.
  const istMinutes = (epoch: number) => {
    const time = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO('Asia/Kolkata')
    return time.hour * 60 + time.minute
  }
  const published = { rahu: 10 * 60 + 51, yamaganda: 15 * 60 + 7, gulika: 8 * 60 }
  for (const period of clock.periods) assert.ok(Math.abs(istMinutes(period.start) - published[period.id]) <= 5, period.id)
})
