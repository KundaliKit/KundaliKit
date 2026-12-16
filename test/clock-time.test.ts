import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { clockHourFields, clockInputTime, formatClockTime, readClockHour } from '../src/shared/clockTime.ts'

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
