import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { clockHourFields, clockInputTime, formatClockTime, readClockHour } from '../src/shared/clockTime.ts'
import { localizeDigits } from '../src/shared/digits.ts'
import { formatCivilTime } from '../src/shared/horizonTime.ts'

test('switching the input format preserves each hour, including noon and midnight', () => {
  for (const format of ['12h', '24h'] as const) {
    for (let hour = 0; hour < 24; hour += 1) {
      const draft = clockHourFields(hour, format)
      assert.equal(readClockHour(draft.hour, draft.period, format), hour)
    }
  }
  assert.deepEqual(clockHourFields(0, '12h'), { hour: '12', period: 'am' })
  assert.deepEqual(clockHourFields(12, '12h'), { hour: '12', period: 'pm' })
})

test('12-hour entry normalizes local numerals and preserves optional seconds', () => {
  assert.equal(clockInputTime({ hour: '೧೨', minute: '೦೫', second: '೧೫', period: 'am' }, '12h'), '00:05:15')
  assert.equal(clockInputTime({ hour: '१२', minute: '०५', second: '', period: 'pm' }, '12h'), '12:05')
  for (const hour of ['', '0', '13', '24']) {
    assert.throws(() => clockInputTime({ hour, minute: '00', second: '', period: 'am' }, '12h'), /time/)
  }
})

test('clock display uses the selected cycle and numeral system', () => {
  const time = Temporal.PlainTime.from('00:05:07')
  assert.match(formatClockTime(time, 'en-US', '12h', 'medium'), /^12:05:07\s*AM$/)
  assert.equal(formatClockTime(time, 'en-US', '24h', 'medium'), '00:05:07')
  assert.equal(formatClockTime(time, 'kn-IN-u-nu-knda', '24h'), '೦೦:೦೫')
  assert.match(formatClockTime(time, 'hi-IN-u-nu-deva', '12h'), /१२:०५/)
})

test('fixed texts follow the selected digits', () => {
  assert.equal(localizeDigits('UTC+05:30', 'kn-IN-u-nu-knda'), 'UTC+೦೫:೩೦')
  assert.equal(localizeDigits('UTC-04:00', 'hi-IN-u-nu-deva'), 'UTC-०४:००')
  assert.equal(localizeDigits('06:00', 'en-IN-u-nu-latn'), '06:00')
  assert.equal(localizeDigits('0.4 seconds', 'hi-IN-u-nu-deva'), '०.४ seconds')
})

test('a Dasha boundary in the repeated hour carries its UTC offset', () => {
  const zone = 'America/New_York'
  const first = Temporal.ZonedDateTime.from('2026-11-01T01:30-04:00[America/New_York]').epochMilliseconds
  const second = Temporal.ZonedDateTime.from('2026-11-01T01:30-05:00[America/New_York]').epochMilliseconds
  assert.equal(formatCivilTime(first, zone, 'en', '24h', false, 'short'), '01:30 (-04:00)')
  assert.equal(formatCivilTime(second, zone, 'en', '24h', false, 'short'), '01:30 (-05:00)')
  assert.equal(formatCivilTime(second + 3_600_000, zone, 'en', '24h', false, 'short'), '02:30')
})
