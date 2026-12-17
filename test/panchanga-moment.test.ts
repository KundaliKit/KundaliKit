import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateDailyPanchanga, calculatePanchangaMoment, panchangaDateSample } from '../src/astro/panchanga-moment.ts'
import { calculateTithiIntervals } from '../src/astro/tithi.ts'
import { formatCivilTime } from '../src/shared/horizonTime.ts'

const phases = ['tithi', 'nakshatra', 'yoga', 'karana', 'pada'] as const

test('daily Panchanga includes both tithi changes on a civil date and agrees with the calendar', () => {
  const date = Temporal.PlainDate.from('2026-12-01')
  const day = calculateDailyPanchanga(date, 'Asia/Kolkata', 'true-lahiri')
  const [{ start, end }] = day.windows
  const calendar = calculateTithiIntervals(start, end)
  assert.deepEqual(day.tithi.map(interval => interval.value), [21, 22, 23])
  for (const [index, interval] of day.tithi.entries()) {
    assert.ok(Math.abs(interval.start - calendar[index].start.getTime()) <= 1)
    assert.ok(Math.abs(interval.end - calendar[index].end.getTime()) <= 1)
  }
})

test('each daily phase interval agrees with instant calculations across a new moon', () => {
  const date = Temporal.PlainDate.from('2024-04-08')
  const method = 'true-lahiri'
  const day = calculateDailyPanchanga(date, 'UTC', method)
  const [{ start, end }] = day.windows
  assert.deepEqual(day.tithi.map(interval => interval.value), [29, 0])
  assert.equal(day.tithi[1].start, day.karana.find(interval => interval.value === 0)?.start)
  for (const phase of phases) {
    const intervals = day[phase]
    assert.equal(intervals[0].start, start)
    assert.equal(intervals.at(-1)?.end, end)
    for (const [index, interval] of intervals.entries()) {
      const sample = new Date(interval.start + Math.floor((interval.end - interval.start) / 2))
      assert.equal(interval.value, calculatePanchangaMoment(sample, method, 1).phase[phase])
      if (index > 0) {
        assert.equal(interval.start, intervals[index - 1].end)
        assert.notEqual(interval.value, intervals[index - 1].value)
      }
    }
  }
  assert.ok(day.pada.length >= 4)
})

test('daily Panchanga respects short, long, skipped and interrupted civil dates', () => {
  const dates = [
    ['2024-03-10', 'America/Los_Angeles', 23],
    ['2024-11-03', 'America/Los_Angeles', 25],
    ['2011-12-30', 'Pacific/Apia', 0],
    ['2010-11-06', 'America/St_Johns', 24 + 59 / 60],
  ] as const
  for (const [date, zone, hours] of dates) {
    const day = calculateDailyPanchanga(Temporal.PlainDate.from(date), zone, 'true-lahiri')
    for (const phase of phases) {
      assert.equal(day[phase].reduce((total, interval) => total + interval.end - interval.start, 0), hours * 3_600_000)
      assert.ok(day[phase].every(interval => day.windows.some(window => window.start <= interval.start && interval.end <= window.end)))
    }
    if (date === '2010-11-06') {
      assert.equal(day.windows.length, 2)
      const firstEnd = day.windows[0].end
      const nextStart = day.windows[1].start
      assert.equal(formatCivilTime(firstEnd, zone, 'en-IN', '24h', true), '00:00:00 (-02:30)')
      assert.equal(formatCivilTime(nextStart, zone, 'en-IN', '24h'), '23:01:00 (-03:30)')
    }
  }
})

test('the Panchanga snapshot samples local noon on clock-change dates and handles a skipped date', () => {
  const sample = (date: string, zone: string) => panchangaDateSample(Temporal.PlainDate.from(date), zone)
  assert.equal(sample('2024-03-10', 'America/Los_Angeles')?.toISOString(), '2024-03-10T19:00:00.000Z')
  assert.equal(sample('2024-11-03', 'America/Los_Angeles')?.toISOString(), '2024-11-03T20:00:00.000Z')
  assert.equal(sample('2011-12-30', 'Pacific/Apia'), null)
})
