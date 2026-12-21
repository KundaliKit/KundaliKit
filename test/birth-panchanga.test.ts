import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { civilWeekdayLord, calculateBirthTiming } from '../src/astro/birth-panchanga.ts'
import { generateHoroscope } from '../src/astro/horoscope.ts'
import { calculateLunarCalendar } from '../src/astro/lunar-calendar.ts'
import { birthPanchangaWords, formatGhatiTime, ghatiParts } from '../src/shared/birthPanchangaLanguage.ts'
import { millisecondsPerGhati, splitVedicTime } from '../src/astro/ghati-time.ts'

test('the pre-dawn birth reference uses the previous sunrise and weekday', () => {
  const latitude = 74 + 50 / 60 + 23 / 3600
  const longitude = 14 + 36 / 60 + 44 / 3600
  const report = generateHoroscope({ date: '1983-03-31', time: '01:28:00', timeZone: '+05:30', latitude, longitude, method: 'true-lahiri' })
  const details = report.birthPanchanga
  assert.equal(report.birth.weekday, 4)
  assert.equal(details.vedicWeekday, 3)
  assert.deepEqual(details.lunarCalendar, { year: 55, month: 11, kind: 'nija', kshayaMonth: null, kaliYear: 5083, shakaYear: 1904 })
  assert.equal(report.panchanga.tithi, 17)
  assert.equal(report.panchanga.nakshatra, 14)
  assert.equal(report.panchanga.yoga, 13)
  assert.equal(report.panchanga.karana, 6)
  assert.deepEqual(details.hora, { lord: 'moon', sign: 0 })
  assert.deepEqual(details.mahakalaHora, { lord: 'mercury', sign: 1 })
  assert.equal(details.kaala, 'sun')
  assert.equal(details.mahakalaKaala, 'mercury')
  assert.ok(Math.abs(+details.sunrise! - Date.parse('1983-03-30T09:43:42+05:30')) < 3000)
  assert.ok(Math.abs(+details.sunset! - Date.parse('1983-03-30T23:32:08+05:30')) < 3000)
  for (const events of [report.riseSet.sunrise, report.riseSet.sunset]) {
    assert.equal(events.length, 1)
    const local = Temporal.Instant.fromEpochMilliseconds(events[0].getTime()).toZonedDateTimeISO(report.birth.timeZone)
    assert.equal(local.toPlainDate().toString(), report.input.date)
  }
  assert.ok(Math.abs(details.janmaGhatis! - 39.3455) < 0.002)
  assert.ok(Math.abs(report.ayanamsa - (23 + 36 / 60 + 26.94 / 3600)) * 3600 < 0.03)
  const phases = [details.tithi, details.nakshatra, details.yoga, details.karana]
  assert.deepEqual(phases.map(({ lord }) => lord), ['mars', 'rahu', 'sun', 'venus'])
  for (const [index, expected] of [82.19, 59.36, 64.75, 64.38].entries()) {
    assert.ok(Math.abs(phases[index].remaining * 100 - expected) < 0.2)
  }
})

test('the equator reference cases distinguish day and night signs and the two Hora clocks', () => {
  for (const [time, weekday, lord, sign, mahakalaSign, kaala] of [
    ['00:27', 2, 'moon', 7, 8, 'mars'],
    ['02:27', 2, 'jupiter', 0, 1, 'jupiter'],
    ['06:27', 3, 'mercury', 9, 10, 'mercury'],
    ['07:27', 3, 'moon', 8, 9, 'mercury'],
  ] as const) {
    const timing = calculateBirthTiming({ instant: new Date(`1983-03-30T${time}:00Z`), latitude: 0, longitude: 0, timeZone: 'UTC' })
    assert.equal(timing.vedicWeekday, weekday)
    assert.deepEqual(timing.hora, { lord, sign })
    assert.deepEqual(timing.mahakalaHora, { lord, sign: mahakalaSign })
    assert.equal(timing.kaala, kaala)
    assert.equal(timing.mahakalaKaala, kaala)
  }
})

test('lunar month distinguishes the IMD Adhika and Nija Jyeshtha in Parabhava', () => {
  assert.deepEqual(calculateLunarCalendar(new Date('2026-06-10T06:30:00Z'), 'true-lahiri'), { year: 39, month: 2, kind: 'adhika', kshayaMonth: null, kaliYear: 5127, shakaYear: 1948 })
  assert.deepEqual(calculateLunarCalendar(new Date('2026-06-29T06:30:00Z'), 'true-lahiri'), { year: 39, month: 2, kind: 'nija', kshayaMonth: null, kaliYear: 5127, shakaYear: 1948 })
  for (const words of Object.values(birthPanchangaWords)) {
    assert.equal(words.years.length, 60)
    assert.equal(words.months.length, 12)
    assert.equal(words.nityas.length, 15)
  }
})

test('the fixed karana rulers around new moon match the reference cases', () => {
  const location = { latitude: 0, longitude: 0, timeZone: 'UTC', method: 'true-lahiri' } as const
  for (const [date, time, karana, lord] of [
    ['2026-12-07', '16:14:16', 8, 'mars'],
    ['2026-12-08', '05:14:15', 9, 'saturn'],
    ['2026-12-08', '18:18:42', 10, 'mars'],
    ['2026-12-09', '07:27:19', 0, 'mercury'],
  ] as const) {
    const report = generateHoroscope({ ...location, date, time })
    assert.equal(report.panchanga.karana, karana)
    assert.equal(report.birthPanchanga.karana.lord, lord)
    assert.ok(Math.abs(report.birthPanchanga.karana.remaining - 0.5) < 0.002)
    if (karana === 9 || karana === 10) assert.equal(report.birthPanchanga.tithi.lord, 'rahu')
  }
})

test('the polar day yields no sunrise-based intervals but still has Mahakala values', () => {
  const timing = calculateBirthTiming({ instant: new Date('2024-06-21T12:00:00Z'), latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' })
  assert.equal(timing.sunrise, null)
  assert.equal(timing.sunset, null)
  assert.equal(timing.vedicWeekday, null)
  assert.equal(timing.janmaGhatis, null)
  assert.equal(timing.hora, null)
  assert.equal(timing.kaala, null)
  assert.ok(timing.mahakalaHora.lord)
  assert.ok(timing.mahakalaKaala)
})

test('daytime Kaala uses the available sunrise and sunset near polar night', () => {
  const location = { latitude: 66.57, longitude: 0, timeZone: 'UTC' }
  const instant = new Date('2024-12-19T12:00:00Z')
  const timing = calculateBirthTiming({ ...location, instant })
  assert.ok(timing.sunrise && timing.sunrise < instant)
  assert.ok(timing.sunset && instant < timing.sunset)
  assert.equal(timing.vedicWeekday, 4)
  // Thursday starts with Jupiter, and this instant falls in the seventh daylight segment.
  assert.equal(timing.kaala, 'sun')
  assert.equal(timing.hora, null)
})

test('every civil weekday has its lord, including Sunday', () => {
  const lords = ['2024-01-07', '2024-01-08', '2024-01-09', '2024-01-10', '2024-01-11', '2024-01-12', '2024-01-13']
    .map(date => civilWeekdayLord(generateHoroscope({ date, time: '10:00', latitude: 14.6236, longitude: 74.8386, method: 'lahiri' }, 'panchanga').panchanga.weekday))
  assert.deepEqual(lords, ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'])
})

test('the report truncates ghatis like the Ghati calculator', () => {
  const report = generateHoroscope({ date: '1983-03-31', time: '01:28:00', timeZone: '+05:30', latitude: 74.8398, longitude: 14.6122, method: 'lahiri' })
  const elapsed = Math.round(report.birthPanchanga.janmaGhatis! * millisecondsPerGhati)
  assert.deepEqual(splitVedicTime(elapsed), { ghati: 39, vighati: 20, vipala: 41 })
  assert.equal(formatGhatiTime(report.birthPanchanga.janmaGhatis!, 'en', 'en'), '39 ghati 20 vighati from geometric sunrise')
  assert.equal(formatGhatiTime(report.birthPanchanga.janmaGhatis!, 'kn', 'kn-IN-u-nu-knda'), 'ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ ೩೯ ಘಟಿ ೨೦ ವಿಘಟಿ')
  // A reading on a vighati boundary is not pushed below it by a rounding error, and one just short of it is not pushed up.
  assert.deepEqual(ghatiParts(39.35 * millisecondsPerGhati, 'en'), ['39', '21'])
  assert.deepEqual(ghatiParts(39.35 * millisecondsPerGhati - 1, 'en'), ['39', '20'])
  assert.equal(formatGhatiTime(39.35, 'en', 'en'), '39 ghati 21 vighati from geometric sunrise')
})
