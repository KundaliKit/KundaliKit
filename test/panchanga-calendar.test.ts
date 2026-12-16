import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculatePanchangaMonth, type CalendarDay, type CalendarLocation } from '../src/astro/panchanga-calendar.ts'
import { calculateTithiIntervals, findTithiChanges } from '../src/astro/tithi.ts'
import { formatHorizonTime } from '../src/shared/horizonTime.ts'

const centralStation = { latitude: 23 + 11 / 60, longitude: 82.5, timeZone: 'Asia/Kolkata' }
const december = Temporal.PlainYearMonth.from('2026-12')
const india = calculatePanchangaMonth(december, centralStation)

interface RiseSetReference extends CalendarLocation {
  date: string
  offset: string
  times: Record<keyof CalendarDay['riseSet'], string[]>
}

test('calendar horizon events match IMD and preserve both USNO moonsets on one date', () => {
  const imd = JSON.parse(readFileSync(new URL('./fixtures/validation/imd-panchanga.json', import.meta.url), 'utf8')) as { riseSetDays: RiseSetReference[] }
  const usno = JSON.parse(readFileSync(new URL('./fixtures/validation/usno-rise-set.json', import.meta.url), 'utf8')) as { days: RiseSetReference[] }
  const tromso = usno.days.find(({ date }) => date === '2022-07-07')
  assert.ok(tromso)
  const july = calculatePanchangaMonth(Temporal.PlainYearMonth.from('2022-07'), tromso)
  const references = [
    ...imd.riseSetDays.map(reference => ({
      ...reference, day: india[Temporal.PlainDate.from(reference.date).day - 1], tolerance: 120_000,
    })),
    { date: tromso.date, offset: tromso.offset, times: tromso.times, day: july[6], tolerance: 60_000 },
  ]
  for (const { date, offset, times, day, tolerance } of references) {
    for (const event of ['sunrise', 'sunset', 'moonrise', 'moonset'] as const) {
      const actual = day.riseSet[event]
      const expected = times[event]
      assert.equal(actual.length, expected.length, `${date} ${event} count`)
      for (const [index, time] of expected.entries()) {
        const published = Date.parse(`${date}T${time}:00${offset}`)
        assert.ok(Math.abs(actual[index].getTime() - published) <= tolerance, `${date} ${event} ${time}`)
      }
    }
    if (day.atSunrise) assert.equal(day.phase?.instant.getTime(), day.riseSet.sunrise[0].getTime())
  }
})

test('horizon labels preserve the date and distinguish repeated local times', () => {
  const losAngeles = 'America/Los_Angeles'
  assert.equal(formatHorizonTime(new Date('2024-11-03T08:30:14Z'), losAngeles, 'en-IN', '24h'), '01:30 (-07:00)')
  assert.equal(formatHorizonTime(new Date('2024-11-03T09:30:14Z'), losAngeles, 'en-IN', '24h'), '01:30 (-08:00)')
  assert.equal(formatHorizonTime(new Date('2024-11-03T08:59:45Z'), losAngeles, 'en-IN', '24h'), '01:59 (-07:00)')
  assert.equal(formatHorizonTime(new Date('2026-12-09T18:29:45Z'), '+05:30', 'en-IN', '24h'), '23:59')
  assert.equal(formatHorizonTime(new Date('1800-01-01T01:12:11.946Z'), 'Asia/Kolkata', 'en-GB', '24h'), '07:06')
  assert.match(formatHorizonTime(new Date('2024-11-03T08:30:14Z'), losAngeles, 'en-US', '12h'), /^1:30\s*AM \(-07:00\)$/)
  assert.match(formatHorizonTime(new Date('2024-11-03T09:30:14Z'), losAngeles, 'en-US', '12h'), /^1:30\s*AM \(-08:00\)$/)
  assert.match(formatHorizonTime(new Date('2026-12-09T18:29:45Z'), '+05:30', 'en-US', '12h'), /^11:59\s*PM$/)
})

test('sunrise tithis and change times match IMD, including two changes on one civil date', () => {
  // IMD Rashtriya Panchang, Saka Era 1948, Agrahayana 9, 10, 16–20 and 23.
  const expected = [
    { day: 1, midnight: 21, sunrise: 22, changes: [['00:12', 22], ['23:14', 23]] },
    { day: 8, midnight: 28, sunrise: 29, changes: [['04:13', 29]] },
    { day: 9, midnight: 29, sunrise: 0, changes: [['06:22', 0]] },
    { day: 10, midnight: 0, sunrise: 0, changes: [['08:47', 1]] },
    { day: 11, midnight: 1, sunrise: 1, changes: [['11:24', 2]] },
    { day: 14, midnight: 4, sunrise: 4, changes: [['19:17', 5]] },
  ] as const
  for (const { day, midnight, sunrise, changes } of expected) {
    const actual = india[day - 1]
    assert.equal(actual.atSunrise, true)
    assert.equal(actual.phase?.tithi, sunrise)
    assert.equal(actual.tithis.length, changes.length + 1)
    assert.equal(actual.tithis[0].tithi, midnight)
    assert.equal(actual.tithis[0].start.getTime(), Date.parse(`${actual.date}T00:00:00+05:30`))
    assert.equal(actual.tithis.at(-1)?.end.getTime(), Date.parse(`${actual.date.add({ days: 1 })}T00:00:00+05:30`))
    for (const [index, [time, tithi]] of changes.entries()) {
      const after = actual.tithis[index + 1]
      const published = Date.parse(`${actual.date}T${time}:00+05:30`)
      assert.equal(after.tithi, tithi)
      assert.equal(actual.tithis[index].end.getTime(), after.start.getTime())
      assert.ok(Math.abs(after.start.getTime() - published) <= 120_000, `${actual.date} ${time}`)
    }
  }
})

test('new and full moon tithi boundaries match Swiss Ephemeris geometric conjunctions and oppositions', () => {
  // First UTC second after the crossing with Swiss Ephemeris Moshier and FLG_TRUEPOS.
  const references = [
    ['2026-11-09T07:02:49Z', 0], ['2026-11-24T14:54:11Z', 15],
    ['2026-12-09T00:52:36Z', 0], ['2026-12-24T01:28:50Z', 15],
  ] as const
  const changes = findTithiChanges(Date.parse('2026-11-01T00:00:00Z'), Date.parse('2027-01-01T00:00:00Z'))
  for (const [index, change] of changes.entries()) {
    if (index > 0) assert.equal(change.tithi, (changes[index - 1].tithi + 1) % 30)
  }
  const syzygies = changes.filter(({ tithi }) => tithi === 0 || tithi === 15)
  assert.equal(syzygies.length, references.length)
  for (const [index, [utc, tithi]] of references.entries()) {
    assert.equal(syzygies[index].tithi, tithi)
    assert.ok(Math.abs(syzygies[index].instant.getTime() - Date.parse(utc)) <= 5_000, utc)
  }
})

test('phase illumination at the start of polar days agrees with NASA SVS hourly data', () => {
  const days = calculatePanchangaMonth(Temporal.PlainYearMonth.from('2026-06'), {
    latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo',
  })
  // In June, Tromsø's start of day corresponds to 22:00 UTC the previous evening.
  const samples = [[15, 0.24, false], [17, 4.98, true], [30, 99.87, true]] as const
  for (const [day, percentage, waxing] of samples) {
    const { atSunrise, phase } = days[day - 1]
    assert.equal(atSunrise, false)
    assert.ok(phase)
    assert.equal(phase.waxing, waxing)
    assert.ok(Math.abs(phase.illuminated * 100 - percentage) <= 0.03)
  }
  const allDay = days[28]
  assert.deepEqual(allDay.tithis, [{ tithi: 14, start: new Date('2026-06-28T22:00:00Z'), end: new Date('2026-06-29T22:00:00Z') }])
})

test('the same geocentric boundary can belong to different civil dates', () => {
  const fixed = calculatePanchangaMonth(december, { ...centralStation, timeZone: '+05:30' })
  assert.deepEqual(fixed, india)
  const pacific = calculatePanchangaMonth(december, { latitude: 47.6, longitude: -122.33, timeZone: 'America/Los_Angeles' })
  const padya = india[8].tithis.find(({ tithi }) => tithi === 0)
  assert.ok(padya)
  assert.ok(pacific[7].tithis.some(interval => interval.start.getTime() === padya.start.getTime()))
  assert.equal(pacific[8].tithis[0].tithi, 0)
  assert.ok(pacific[8].tithis[0].start > padya.start)
  const instant = padya.start.getTime()
  assert.deepEqual(findTithiChanges(instant - 60_000, instant), [])
  assert.deepEqual(findTithiChanges(instant, instant + 60_000), [{ tithi: 0, instant: padya.start }])
  const start = new Date(instant - 60_000)
  const end = new Date(instant + 60_000)
  assert.deepEqual(calculateTithiIntervals(start.getTime(), instant), [{ tithi: 29, start, end: padya.start }])
  assert.deepEqual(calculateTithiIntervals(instant, end.getTime()), [{ tithi: 0, start: padya.start, end }])
})

test('month lengths and historical offset changes preserve calendar dates and transitions', () => {
  const apia = calculatePanchangaMonth(Temporal.PlainYearMonth.from('2011-12'), {
    latitude: -13.8333, longitude: -171.75, timeZone: 'Pacific/Apia',
  })
  assert.equal(apia.length, 31)
  assert.equal(apia[29].date.toString(), '2011-12-30')
  assert.equal(apia[29].phase, null)
  assert.deepEqual(apia[29].tithis, [])
  assert.deepEqual(apia[29].riseSet, { sunrise: [], sunset: [], moonrise: [], moonset: [] })
  assert.ok(apia[30].phase)

  const seattle = { latitude: 47.6, longitude: -122.33, timeZone: 'America/Los_Angeles' }
  for (const month of ['2024-03', '2024-11']) {
    const days = calculatePanchangaMonth(Temporal.PlainYearMonth.from(month), seattle)
    const clockChange = days[month === '2024-03' ? 9 : 2].tithis
    const elapsed = clockChange.at(-1)!.end.getTime() - clockChange[0].start.getTime()
    assert.equal(elapsed / 3_600_000, month === '2024-03' ? 23 : 25)
    for (const { date, tithis } of days) {
      for (const { start, end } of tithis) {
        for (const epoch of [start.getTime(), end.getTime() - 1]) {
          const local = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(seattle.timeZone)
          assert.equal(local.toPlainDate().toString(), date.toString())
        }
      }
    }
  }
  assert.equal(calculatePanchangaMonth(Temporal.PlainYearMonth.from('2024-02'), seattle).length, 29)
})

test('a rollback across midnight assigns the repeated evening and its tithi change to the previous date', () => {
  const timeZone = 'America/St_Johns'
  const days = calculatePanchangaMonth(Temporal.PlainYearMonth.from('2010-11'), {
    latitude: 47.56, longitude: -52.71, timeZone,
  })
  const sixth = days[5].tithis
  const seventh = days[6].tithis
  assert.equal(sixth.at(-3)?.end.toISOString(), '2010-11-07T02:30:00.000Z')
  assert.equal(sixth.at(-2)?.start.toISOString(), '2010-11-07T02:31:00.000Z')
  assert.equal(sixth.at(-1)?.tithi, 1)
  const bidige = sixth.at(-1)!
  const local = Temporal.Instant.fromEpochMilliseconds(bidige.start.getTime()).toZonedDateTimeISO(timeZone)
  assert.equal(local.toPlainDate().toString(), '2010-11-06')
  assert.equal(local.hour, 23)
  assert.equal(local.offset, '-03:30')
  assert.deepEqual(seventh[0], { tithi: 0, start: new Date('2010-11-07T02:30:00Z'), end: new Date('2010-11-07T02:31:00Z') })
  assert.equal(seventh[1].tithi, 1)
  assert.equal(seventh[1].start.toISOString(), '2010-11-07T03:30:00.000Z')
})
