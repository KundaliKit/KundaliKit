import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateBirthTiming } from '../src/astro/birth-panchanga.ts'
import { calculateVedicDayClock, segmentAt } from '../src/astro/day-segments.ts'
import { calculateDailyPeriods } from '../src/astro/panchanga-moment.ts'
import { formatHorizonTime } from '../src/shared/horizonTime.ts'

const bengaluru = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' }
const at = (iso: string) => new Date(Temporal.PlainDateTime.from(iso).toZonedDateTime(bengaluru.timeZone).epochMilliseconds)

test('the clock covers sunrise to the next sunrise without gaps in every mode', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  assert.ok(clock.sunrise < clock.sunset && clock.sunset < clock.nextSunrise)
  // Muhurtas follow the apparent horizon and horas the geometric one.
  const modes = [['muhurta', 30, clock.apparent], ['hora', 24, clock]] as const
  for (const [mode, count, bounds] of modes) {
    const segments = clock[mode]
    assert.equal(segments.length, count, mode)
    assert.ok(segments.every(segment => Number.isInteger(segment.start) && Number.isInteger(segment.end)), `${mode} boundaries are whole milliseconds`)
    assert.equal(segments[0].start, bounds.sunrise)
    assert.equal(segments.at(-1)?.end, bounds.nextSunrise)
    segments.forEach((segment, index) => {
      assert.equal(segment.index, index)
      if (index) assert.equal(segment.start, segments[index - 1].end)
    })
  }
  for (const mode of ['muhurta'] as const) {
    assert.equal(clock[mode][clock[mode].length / 2 - 1].end, clock.apparent.sunset, mode)
    assert.deepEqual(clock[mode].map(segment => segment.night), clock[mode].map((_, index) => index >= clock[mode].length / 2))
  }
})

test('the weekday is the Vedic weekday of the sunrise that starts the day', () => {
  // At 03:00 on Friday 18 December the day began at Thursday's sunrise.
  assert.equal(calculateVedicDayClock(at('2026-12-18T03:00'), bengaluru)?.weekday, 4)
  assert.equal(calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)?.weekday, 5)
})

test('Abhijit is the middle daytime muhurta and Brahma is the second to last of the night', () => {
  const { muhurta, apparent: { sunrise, sunset, nextSunrise } } = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  const best = muhurta.filter(segment => segment.tone === 'best')
  assert.deepEqual(best.map(segment => segment.index), [7, 28])
  assert.ok(Math.abs((best[0].start + best[0].end) / 2 - (sunrise + sunset) / 2) < 1)
  assert.ok(Math.abs(best[1].end - (nextSunrise - (nextSunrise - sunset) / 15)) <= 1)
})

test('hora lords agree with the birth timing at every moment of the day', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  for (let epoch = clock.sunrise + 60_000; epoch < clock.nextSunrise - 60_000; epoch += 37 * 60_000) {
    const timing = calculateBirthTiming({ ...bengaluru, instant: new Date(epoch) })
    assert.equal(segmentAt(clock.hora, epoch)?.lord, timing.hora?.lord, new Date(epoch).toISOString())
  }
})

test('there is no clock during the polar night', () => {
  const svalbard = { latitude: 78.2, longitude: 15.6, timeZone: 'Arctic/Longyearbyen' }
  assert.equal(calculateVedicDayClock(new Date('2026-12-21T12:00:00Z'), svalbard), null)
})

test('the apparent Sun rises before and sets after its centre crosses the geometric horizon', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  const minutes = (milliseconds: number) => milliseconds / 60_000
  assert.ok(minutes(clock.sunrise - clock.apparent.sunrise) > 2 && minutes(clock.sunrise - clock.apparent.sunrise) < 6)
  assert.ok(minutes(clock.apparent.sunset - clock.sunset) > 2 && minutes(clock.apparent.sunset - clock.sunset) < 6)
})

test('Rahu Kala, Yamaganda and Gulika are eighths of the daytime', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  assert.deepEqual(clock.periods.map(period => period.id), ['rahu', 'yamaganda', 'gulika'])
  // Friday: Rahu Kala is the 4th eighth of the day, Yamaganda the 7th and Gulika the 2nd; Drik Panchang lists 10:51, 15:07 and 08:00.
  const eighth = (clock.apparent.sunset - clock.apparent.sunrise) / 8
  const slots = Object.fromEntries(clock.periods.map(period => [period.id, Math.round((period.start - clock.apparent.sunrise) / eighth)]))
  assert.deepEqual(slots, { rahu: 3, yamaganda: 6, gulika: 1 })
  assert.ok(clock.periods.every(period => Math.abs(period.end - period.start - eighth) <= 1))
  // Periods use the apparent horizon like Drik Panchang, so they agree within a minute.
  const istMinutes = (epoch: number) => {
    const time = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO('Asia/Kolkata')
    return time.hour * 60 + time.minute
  }
  const published = { rahu: 10 * 60 + 51, yamaganda: 15 * 60 + 7, gulika: 8 * 60 }
  for (const period of clock.periods) assert.ok(Math.abs(istMinutes(period.start) - published[period.id]) <= 1, period.id)
})

test('the clock agrees with the daily Panchanga card on the periods and Abhijit to the millisecond', () => {
  // On 26 December 2026 the two searches once put Rahu Kala in different displayed seconds.
  for (const day of ['2026-12-19', '2026-12-26', '2026-01-02', '2026-01-23']) {
    const card = calculateDailyPeriods(Temporal.PlainDate.from(day), bengaluru.timeZone, bengaluru)
    const clock = calculateVedicDayClock(at(`${day}T12:00`), bengaluru)!
    const clockPeriods = [...clock.periods, { id: 'abhijit', start: clock.muhurta[7].start, end: clock.muhurta[7].end }]
    for (const { id, start, end } of clockPeriods) {
      const match = card.find(period => period.id === id)!
      assert.deepEqual([match.start, match.end], [start, end], `${day} ${id}`)
    }
  }
})

test('the clock shows the periods and Abhijit at the same minutes as the Panchanga card', () => {
  // 18 December 2026: Rahu Kala starts at 10:50:40, which both show as 10:51.
  const place = { latitude: 12.98, longitude: 77.59, timeZone: 'Asia/Kolkata' }
  const card = calculateDailyPeriods(Temporal.PlainDate.from('2026-12-18'), place.timeZone, place)
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), place)!
  const shown = (epoch: number) => formatHorizonTime(new Date(epoch), place.timeZone, 'en', '24h')
  assert.equal(shown(clock.periods.find(period => period.id === 'rahu')!.start), '10:51')
  for (const { id, start, end } of [...clock.periods, { id: 'abhijit', start: clock.muhurta[7].start, end: clock.muhurta[7].end }]) {
    const match = card.find(period => period.id === id)!
    assert.deepEqual([shown(start), shown(end)], [shown(match.start), shown(match.end)], id)
  }
})

test('horas that start at or after geometric sunset are night horas', () => {
  const clock = calculateVedicDayClock(at('2026-12-18T12:00'), bengaluru)!
  const night = clock.hora.filter(hora => hora.night)
  assert.ok(night.length > 0 && night.length < 24)
  assert.ok(clock.hora.every(hora => hora.night === hora.start >= clock.sunset))
  // Day horas come first, and the hora running across sunset stays with the day.
  assert.equal(night[0].index, clock.hora.findIndex(hora => hora.night))
  assert.ok(clock.hora[night[0].index - 1].end > clock.sunset)
})

test('a clock time repeated when the clocks go back carries its UTC offset', () => {
  const newYork = { latitude: 40.71, longitude: -74.0, timeZone: 'America/New_York' }
  const clock = calculateVedicDayClock(new Date(Temporal.PlainDateTime.from('2026-10-31T12:00').toZonedDateTime(newYork.timeZone).epochMilliseconds), newYork)!
  const shown = clock.hora.map(hora => formatHorizonTime(new Date(hora.start), newYork.timeZone, 'en', '24h'))
  assert.ok(shown.includes('01:31 (-04:00)') && shown.includes('01:31 (-05:00)'), shown.join(', '))
  assert.ok(shown.includes('23:31'))
})
