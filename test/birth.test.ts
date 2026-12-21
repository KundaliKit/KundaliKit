import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import test from 'node:test'
import { currentLocalTime, formatBirthTime, readCoordinates, resolveBirth, suggestedTimeZone } from '../src/astro/birth.ts'

const bengaluru = { date: '1990-08-15', time: '07:30', latitude: '12.9716', longitude: '77.5946', timeZone: '' }
const newYork = { ...bengaluru, latitude: 40.7128, longitude: -74.006 }

test('current time uses the selected zone and preserves either side of a clock overlap', () => {
  for (const instant of ['2024-11-03T05:30:45Z', '2024-11-03T06:30:45Z']) {
    const current = currentLocalTime(new Date(instant), 'America/New_York')
    assert.equal(current.date, '2024-11-03')
    assert.equal(formatBirthTime(current.hour, current.minute), '01:30')
    const result = resolveBirth({ ...newYork, date: current.date, time: formatBirthTime(current.hour, current.minute),
      timeZone: 'America/New_York', disambiguation: current.disambiguation })
    assert.equal(result.instant.toISOString(), instant.replace(':45Z', ':00.000Z'))
    assert.equal(result.timeZone, 'America/New_York')
  }
  assert.equal(currentLocalTime(new Date('2024-01-01T23:00:00Z'), 'Asia/Kolkata').date, '2024-01-02')
})

test('accepts randomly generated 24-hour entry in Latin, Kannada and Devanagari numerals', () => {
  const kannadaDigits = (number: number) => String(number).replace(/\d/g, (digit) => '೦೧೨೩೪೫೬೭೮೯'[Number(digit)])
  const devanagariDigits = (number: number) => String(number).replace(/\d/g, (digit) => '०१२३४५६७८९'[Number(digit)])
  const startDay = Date.UTC(2003, 0, 1)
  for (const hour of [0, randomInt(1, 12), 12, randomInt(13, 23), 23]) {
    const minute = randomInt(60)
    const date = new Date(startDay + randomInt(3650) * 86_400_000).toISOString().slice(0, 10)
    const expected = new Date(`${date}T00:00:00Z`)
    expected.setUTCHours(hour, minute)
    for (const digits of [String, kannadaDigits, devanagariDigits]) {
      const time = formatBirthTime(digits(hour), digits(minute))
      assert.equal(resolveBirth({ ...bengaluru, date, time, timeZone: 'UTC' }).instant.toISOString(), expected.toISOString())
    }
  }
})

test('distinguishes incomplete or invalid clock entry from a missing date', () => {
  const invalidTimes: [string, string][] = [['', '30'], ['9', ''], ['24', '00'], ['12', '60'], ['-1', '20'], ['9 PM', '20']]
  for (const pair of invalidTimes) {
    assert.throws(() => formatBirthTime(...pair), { code: 'time' })
  }
})

test('accepts optional seconds in supported numeral systems and rejects invalid seconds', () => {
  assert.equal(formatBirthTime('7', '8'), '07:08')
  assert.equal(formatBirthTime('7', '8', '5'), '07:08:05')
  assert.equal(formatBirthTime('೦೭', '೦೮', '೫೯'), '07:08:59')
  assert.equal(formatBirthTime('०७', '०८', '५९'), '07:08:59')
  assert.throws(() => formatBirthTime('7', '8', '60'), { code: 'time' })
  assert.throws(() => formatBirthTime('7', '8', '-1'), { code: 'time' })
  assert.equal(resolveBirth({ ...bengaluru, time: formatBirthTime('7', '8', '5') }).instant.toISOString(), '1990-08-15T01:38:05.000Z')
})

test('reads signed decimal coordinates and Kannada digits', () => {
  assert.deepEqual(readCoordinates(' −೩೩.೮೬೮೮ ', '+೧೫೧.೨೦೯೩'), { latitude: -33.8688, longitude: 151.2093 })
  assert.deepEqual(readCoordinates('−३३.८६८८', '+१५१.२०९३'), { latitude: -33.8688, longitude: 151.2093 })
  assert.deepEqual(readCoordinates('0', '-180'), { latitude: 0, longitude: -180 })
  assert.deepEqual(readCoordinates('0', '180'), { latitude: 0, longitude: 180 })
  assert.deepEqual(readCoordinates(0.0000001, -0.0000001), { latitude: 0.0000001, longitude: -0.0000001 })
  const invalidCoordinates: Parameters<typeof readCoordinates>[] = [
    ['', 0], [0, ' '], [91, 0], [-90, 0], [90, 0], [0, -181], ['12 N', 0], ['0x10', 0], ['1e-7', 0], [NaN, 0], [0, Infinity],
  ]
  for (const pair of invalidCoordinates) {
    assert.throws(() => readCoordinates(...pair), { code: 'coordinates' })
  }
})

test('infers the birth zone from coordinates and converts the local instant to UTC', () => {
  assert.equal(suggestedTimeZone('', ''), '')
  assert.equal(suggestedTimeZone(bengaluru.latitude, bengaluru.longitude), 'Asia/Kolkata')
  const birth = resolveBirth(bengaluru)
  assert.equal(birth.timeZone, 'Asia/Kolkata')
  assert.equal(birth.offset, '+05:30')
  assert.equal(birth.weekday, 3)
  assert.equal(birth.instant.toISOString(), '1990-08-15T02:00:00.000Z')
  assert.equal(resolveBirth({ ...bengaluru, time: '00:01:23' }).instant.toISOString(), '1990-08-14T18:31:23.000Z')
})

test('uses the birth date for daylight saving and supports a named or fixed override', () => {
  assert.equal(resolveBirth({ ...newYork, date: '2024-01-15' }).instant.toISOString(), '2024-01-15T12:30:00.000Z')
  assert.equal(resolveBirth({ ...newYork, date: '2024-07-15' }).instant.toISOString(), '2024-07-15T11:30:00.000Z')
  assert.equal(resolveBirth({ ...bengaluru, timeZone: 'Asia/Kathmandu' }).offset, '+05:45')
  assert.equal(resolveBirth({ ...bengaluru, timeZone: '+05:45' }).instant.toISOString(), '1990-08-15T01:45:00.000Z')
  assert.equal(resolveBirth({ ...bengaluru, timeZone: 'Europe/London', date: '1941-07-01' }).offset, '+02:00')
})

test('rejects skipped and repeated wall times and can resolve either occurrence by offset', () => {
  const repeat = { ...newYork, date: '2024-11-03', time: '01:30' }
  assert.throws(() => resolveBirth(repeat), { code: 'ambiguousTime' })
  for (const disambiguation of [undefined, 'earlier', 'later'] as const) {
    assert.throws(() => resolveBirth({ ...newYork, date: '2024-03-10', time: '02:30', disambiguation }), { code: 'ambiguousTime' })
  }
  assert.equal(resolveBirth({ ...repeat, timeZone: '-04:00' }).instant.toISOString(), '2024-11-03T05:30:00.000Z')
  assert.equal(resolveBirth({ ...repeat, timeZone: '-05:00' }).instant.toISOString(), '2024-11-03T06:30:00.000Z')
})

test('rejects invalid dates, clock times, and zones', () => {
  for (const date of ['1900-02-29', '2024-04-31', '1799-12-31', '2200-01-01', '', '2024-2-9']) {
    assert.throws(() => resolveBirth({ ...bengaluru, date }), { code: 'date' })
  }
  for (const time of ['', '24:00', '12:60', '12:30:60']) {
    assert.throws(() => resolveBirth({ ...bengaluru, time }), { code: 'time' })
  }
  for (const timeZone of ['India', '+5:30', '+23:60', 'GMT+5']) {
    assert.throws(() => resolveBirth({ ...bengaluru, timeZone }), { code: 'timeZone' })
  }
  assert.equal(resolveBirth({ ...bengaluru, date: '2000-02-29' }).weekday, 2)
})
