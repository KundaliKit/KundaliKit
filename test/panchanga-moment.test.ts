import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { ayanaOf, rituOf } from '../src/astro/lunar-calendar.ts'
import { calculateDailyPanchanga, calculateDailyPeriods, calculatePanchangaMoment, panchangaDateSample } from '../src/astro/panchanga-moment.ts'
import { isCombust } from '../src/astro/combustion.ts'
import { calculateRiseSet } from '../src/astro/rise-set.ts'
import { calculateTithiIntervals } from '../src/astro/tithi.ts'
import { calculateLunarCalendar } from '../src/astro/lunar-calendar.ts'
import { birthPanchangaWords, lunarMonthName } from '../src/shared/birthPanchangaLanguage.ts'
import { dailyPanchangaRows } from '../src/shared/dailyPanchangaSummary.ts'
import { formatCivilTime } from '../src/shared/horizonTime.ts'
import { terms } from '../src/shared/language.ts'

const phases = ['tithi', 'nakshatra', 'yoga', 'karana', 'pada'] as const

const bengaluru = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' }
const istTime = (epoch: number) => {
  const time = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO('Asia/Kolkata')
  return time.hour * 60 + time.minute + time.second / 60
}
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

test('daily periods for Bengaluru on Friday 18 December 2026 agree with Drik Panchang', () => {
  // Drik Panchang prints whole minutes, so allow 1.5 minutes; sunrise 06:35 and sunset 17:57 agree exactly.
  const reference = {
    brahma: ['04:54', '05:45'], gulika: ['08:00', '09:26'], rahu: ['10:51', '12:16'],
    abhijit: ['11:53', '12:39'], yamaganda: ['15:07', '16:32'],
  } as const
  const periods = calculateDailyPeriods(Temporal.PlainDate.from('2026-12-18'), 'Asia/Kolkata', bengaluru)
  assert.deepEqual(periods.map(period => period.id).sort(), Object.keys(reference).sort())
  for (const period of periods) {
    const [start, end] = reference[period.id]
    assert.ok(Math.abs(istTime(period.start) - minutes(start)) <= 1.5, `${period.id} start ${istTime(period.start)}`)
    assert.ok(Math.abs(istTime(period.end) - minutes(end)) <= 1.5, `${period.id} end ${istTime(period.end)}`)
  }
})

test('Rahu Kala, Yamaganda and Gulika Kala move to the traditional eighth for each weekday', () => {
  // Segment numbers after sunrise, Sunday first, as printed in classical Muhurta tables.
  const segments = {
    rahu: [8, 2, 7, 5, 6, 4, 3], yamaganda: [5, 4, 3, 2, 1, 7, 6], gulika: [7, 6, 5, 4, 3, 2, 1],
  } as const
  for (let offset = 0; offset < 7; offset++) {
    const date = Temporal.PlainDate.from('2026-12-13').add({ days: offset })
    const weekday = date.dayOfWeek % 7
    const riseSet = calculateRiseSet(date.toString(), bengaluru)
    const sunrise = riseSet.sunrise[0].getTime()
    const eighth = (riseSet.sunset[0].getTime() - sunrise) / 8
    const periods = calculateDailyPeriods(date, 'Asia/Kolkata', bengaluru)
    for (const id of ['rahu', 'yamaganda', 'gulika'] as const) {
      const period = periods.find(candidate => candidate.id === id)!
      assert.ok(Math.abs(period.start - (sunrise + (segments[id][weekday] - 1) * eighth)) < 1000, `${date} ${id}`)
      assert.ok(Math.abs(period.end - period.start - eighth) < 1000, `${date} ${id} length`)
    }
    const abhijit = periods.find(period => period.id === 'abhijit')!
    assert.ok(Math.abs(abhijit.end - abhijit.start - (riseSet.sunset[0].getTime() - sunrise) / 15) < 1000)
    const brahma = periods.find(period => period.id === 'brahma')!
    assert.ok(brahma.end < sunrise && sunrise - brahma.end < 60 * 60_000)
  }
})

test('daily periods survive a sunset after civil midnight and a short night', () => {
  const ids = ['abhijit', 'brahma', 'gulika', 'rahu', 'yamaganda']
  const check = (date: string, timeZone: string, location: { latitude: number, longitude: number }) => {
    const periods = calculateDailyPeriods(Temporal.PlainDate.from(date), timeZone, location)
    assert.deepEqual([...new Set(periods.map(period => period.id))].sort(), ids, `${timeZone} ${date}`)
    const sunrise = calculateRiseSet(date, { ...location, timeZone }).sunrise[0].getTime()
    const brahma = periods.find(period => period.id === 'brahma')!
    assert.ok(brahma.start < brahma.end && brahma.end < sunrise, `${timeZone} ${date} Brahma ends before sunrise`)
  }
  // In Reykjavik the Sun sets just after midnight around the June solstice.
  for (const date of ['2026-06-19', '2026-06-20', '2026-06-21', '2026-06-22']) {
    check(date, 'Atlantic/Reykjavik', { latitude: 64.1466, longitude: -21.9426 })
  }
  // In Tromsø the backwards search for the previous sunset must not return the sunrise itself.
  check('2026-07-27', 'Europe/Oslo', { latitude: 69.6492, longitude: 18.9553 })
})

test('daily Panchanga carries the same periods as the standalone calculation', () => {
  const date = Temporal.PlainDate.from('2026-12-18')
  const day = calculateDailyPanchanga(date, 'Asia/Kolkata', 'true-lahiri', bengaluru)
  assert.deepEqual(day.periods, calculateDailyPeriods(date, 'Asia/Kolkata', bengaluru))
})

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

test('daily Panchanga facts match the reference message for Tuesday 15 December 2026', () => {
  const instant = new Date(Temporal.PlainDateTime.from('2026-12-15T06:40').toZonedDateTime('Asia/Kolkata').epochMilliseconds)
  const moment = calculatePanchangaMoment(instant, 'true-lahiri', 2)
  const { phase, lunarCalendar } = moment
  assert.equal(terms.en.pakshas[phase.paksha], 'Shukla Paksha')
  assert.equal(terms.en.tithis[phase.tithi], 'Shashthi')
  assert.equal(terms.en.nakshatras[phase.nakshatra], 'Dhanishtha')
  assert.equal(terms.en.yogas[phase.yoga], 'Harshana')
  assert.equal(terms.en.karanas[phase.karana], 'Kaulava')
  assert.equal(birthPanchangaWords.en.years[lunarCalendar.year], 'Parabhava')
  assert.equal(birthPanchangaWords.en.months[lunarCalendar.month], 'Margashirsha')
  assert.equal(moment.ayana, 1)
  assert.equal(moment.ritu, 4)
  assert.deepEqual([lunarCalendar.kaliYear, lunarCalendar.shakaYear], [5127, 1948])
})

test('ayana follows the nirayana Sun and ritu follows the lunar month', () => {
  const at = (iso: string) => calculatePanchangaMoment(
    new Date(Temporal.PlainDateTime.from(iso).toZonedDateTime('Asia/Kolkata').epochMilliseconds), 'true-lahiri', 0)
  assert.deepEqual(['2026-01-10T12:00', '2026-01-20T12:00', '2026-06-10T12:00', '2026-07-20T12:00'].map(iso => at(iso).ayana), [1, 0, 0, 1])
  assert.deepEqual(['2026-04-05T12:00', '2026-06-01T12:00', '2026-08-15T12:00', '2026-10-15T12:00', '2026-01-25T12:00'].map(iso => at(iso).ritu),
    [0, 1, 2, 3, 5])
})

test('a lunation with two sankrantis keeps its name and flags the lost month as kshaya', () => {
  const calendar = (date: string) => calculateLunarCalendar(new Date(`${date}T06:00:00Z`), 'true-lahiri')
  // The only kshaya months from 1800 to 2199 under Swiss Ephemeris Lahiri begin with these new moons.
  const cases = [
    ['1822-12-20', 8, 'regular', 9, 'Margashirsha (Kshaya Pausha)'],
    ['1963-11-25', 7, 'nija', 8, 'Nija Kartika (Kshaya Margashirsha)'],
    ['1983-01-20', 9, 'regular', 10, 'Pausha (Kshaya Magha)'],
    ['2123-12-25', 8, 'regular', 9, 'Margashirsha (Kshaya Pausha)'],
  ] as const
  for (const [date, month, kind, kshayaMonth, name] of cases) {
    const lunar = calendar(date)
    assert.deepEqual([lunar.month, lunar.kind, lunar.kshayaMonth], [month, kind, kshayaMonth], date)
    assert.equal(lunarMonthName(lunar, 'en'), name)
  }
  assert.equal(lunarMonthName(calendar('1983-01-20'), 'kn'), 'ಪುಷ್ಯ (ಕ್ಷಯ ಮಾಘ)')
  assert.equal(lunarMonthName(calendar('1983-01-20'), 'hi'), 'पौष (क्षय माघ)')
  // The neighbouring lunations, including the Adhika months around them, are not kshaya.
  for (const date of ['1822-11-20', '1823-01-20', '1963-10-25', '1963-12-25', '1983-02-20', '2026-12-15']) {
    assert.equal(calendar(date).kshayaMonth, null, date)
  }
  assert.equal(lunarMonthName(calendar('1963-10-25'), 'en'), 'Adhika Kartika')
})

test('daily Panchanga rows follow the traditional order in each language', () => {
  const instant = new Date(Temporal.PlainDateTime.from('2026-12-15T06:40').toZonedDateTime('Asia/Kolkata').epochMilliseconds)
  const moment = calculatePanchangaMoment(instant, 'true-lahiri', 2)
  const order = ['kali', 'shaka', 'samvatsara', 'ayana', 'ritu', 'masa', 'paksha', 'tithi', 'vara', 'nakshatra', 'yoga', 'karana']
  const kannada = dailyPanchangaRows(moment, 'kn', 'ಮಂಗಳವಾರ', String)
  assert.deepEqual(kannada.map(row => row.id), order)
  assert.deepEqual(kannada.map(row => row.value), [
    '5127', '1948', 'ಪರಾಭವ', 'ದಕ್ಷಿಣಾಯನ', 'ಹೇಮಂತ', 'ಮಾರ್ಗಶಿರ', 'ಶುಕ್ಲ', 'ಷಷ್ಠಿ', 'ಮಂಗಳವಾರ',
    'ಧನಿಷ್ಠಾ', 'ಹರ್ಷಣ', 'ಕೌಲವ',
  ])
  for (const [language, weekday] of [['en', 'Tuesday'], ['hi', 'मंगलवार']] as const) {
    const rows = dailyPanchangaRows(moment, language, weekday, String)
    assert.deepEqual(rows.map(row => row.id), order)
    assert.ok(rows.every(row => row.label && row.value))
  }
})

test('lunar year, Shaka and Kali years advance together at Ugadi', () => {
  const sunrise = (date: string) => calculatePanchangaMoment(calculateRiseSet(date, bengaluru).sunrise[0], 'true-lahiri',
    Temporal.PlainDate.from(date).dayOfWeek % 7)
  // Chaitra Shukla Pratipada (Ugadi) at sunrise, with the day before it, for years where the tithi spans sunrise.
  const years = [['2025-03-29', '2025-03-30', 'Krodhi', 'Vishvavasu', 1946], ['2027-04-06', '2027-04-07', 'Parabhava', 'Plavanga', 1948],
    ['2028-03-26', '2028-03-27', 'Plavanga', 'Kilaka', 1949]] as const
  for (const [before, ugadi, previousName, name, previousShaka] of years) {
    const [old, current] = [sunrise(before), sunrise(ugadi)]
    assert.equal(birthPanchangaWords.en.years[old.lunarCalendar.year], previousName, before)
    assert.equal(birthPanchangaWords.en.years[current.lunarCalendar.year], name, ugadi)
    assert.equal(old.lunarCalendar.shakaYear, previousShaka)
    assert.equal(current.lunarCalendar.shakaYear, previousShaka + 1)
    assert.equal(current.lunarCalendar.kaliYear - current.lunarCalendar.shakaYear, 3179)
    assert.equal(old.ritu, 5)
    assert.equal(current.ritu, 0)
  }
})

test('ayana changes at the Makara and Karka Sankrantis and ritu at the lunar month boundaries', () => {
  const sunrise = (date: string) => calculatePanchangaMoment(calculateRiseSet(date, bengaluru).sunrise[0], 'true-lahiri',
    Temporal.PlainDate.from(date).dayOfWeek % 7)
  // Makara Sankranti was the afternoon of 14 January 2026 and Karka Sankranti the evening of 16 July 2026.
  assert.deepEqual(['2026-01-14', '2026-01-15', '2026-07-16', '2026-07-17'].map(date => sunrise(date).ayana), [1, 0, 0, 1])
  // Margashirsha (Hemanta) begins at the 9 December 2026 new moon, Magha (Shishira) on 7 February 2027.
  assert.deepEqual(['2026-12-08', '2026-12-09', '2027-02-06', '2027-02-07'].map(date => sunrise(date).ritu), [3, 4, 4, 5])
})

test('planetary positions on 17 December 2026 at 03:13 in Ujjain show only Mercury Asta and Jupiter vakri', () => {
  // A published Panchanga for this moment lists Mercury Asta, the other four tara grahas Udita and Jupiter vakri.
  const instant = new Date(Temporal.PlainDateTime.from('2026-12-17T03:13').toZonedDateTime('Asia/Kolkata').epochMilliseconds)
  const { planets } = calculatePanchangaMoment(instant, 'true-lahiri', 4)
  const state = Object.fromEntries(planets.map(planet => [planet.id, planet]))
  assert.equal(state.sun.sign, 8)
  assert.equal(state.moon.sign, 10)
  assert.deepEqual(['mars', 'mercury', 'jupiter', 'venus', 'saturn'].filter(id => state[id].combust), ['mercury'])
  assert.deepEqual(planets.filter(planet => planet.retrograde && planet.id !== 'rahu' && planet.id !== 'ketu').map(planet => planet.id), ['jupiter'])
  for (const id of ['sun', 'moon', 'rahu', 'ketu']) assert.equal(state[id].combust, null, id)
})

test('combustion uses the classical limits, narrower for retrograde Mercury and Venus', () => {
  assert.equal(isCombust('mercury', 113.9, 100, false), true)
  assert.equal(isCombust('mercury', 114.1, 100, false), false)
  assert.equal(isCombust('mercury', 111.9, 100, true), true)
  assert.equal(isCombust('mercury', 112.1, 100, true), false)
  assert.equal(isCombust('venus', 89.1, 99, false), true)
  assert.equal(isCombust('venus', 91.1, 99, true), true)
  assert.equal(isCombust('venus', 90.9, 99, true), false)
  assert.equal(isCombust('venus', 90.9, 99, false), true)
  // The separation is measured across the 0° boundary.
  assert.equal(isCombust('mars', 355, 5, false), true)
  assert.equal(isCombust('saturn', 10, 355, false), false)
  assert.equal(isCombust('saturn', 9.9, 355, false), true)
  assert.equal(isCombust('moon', 100, 100, false), null)
})

test('the Ayana turns with the Sun in Makara and Karka, and the Ritu follows the lunar month', () => {
  assert.deepEqual([270, 299.9, 0, 89.9].map(ayanaOf), [0, 0, 0, 0])
  assert.deepEqual([90, 180, 269.9].map(ayanaOf), [1, 1, 1])
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(rituOf), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
})
