import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { generateHoroscope } from '../src/astro/horoscope.ts'

const entry = fileURLToPath(new URL('../src/cli.ts', import.meta.url))

function cli(...args: string[]) {
  return spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', entry, ...args], {
    encoding: 'utf8',
  })
}

test('CLI horoscope and Panchanga serialize the web calculations', () => {
  const input = {
    date: '2000-01-01', time: '13:30', latitude: 12.97, longitude: 77.59,
    timeZone: 'Asia/Kolkata', method: 'true-lahiri',
  } as const
  for (const mode of ['horoscope', 'panchanga'] as const) {
    const expected = JSON.parse(JSON.stringify(generateHoroscope(input, mode)))
    for (const time of [input.time, '1:30 PM']) {
      const result = cli(mode, '--date', input.date, '--time', time, '--lat', String(input.latitude),
        '--lon', String(input.longitude), '--time-zone', input.timeZone)
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stderr, '')
      assert.deepEqual(JSON.parse(result.stdout), expected)
    }
  }
})

test('CLI horoscope distinguishes the sunrise Panchanga from the birth Panchanga', () => {
  const result = cli('horoscope', '--date', '2016-03-20', '--time', '2:56 PM',
    '--lat', '24', '--lon', '87', '--time-zone', 'Asia/Kolkata')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')

  const report = JSON.parse(result.stdout)
  assert.equal(report.birth.instant, '2016-03-20T09:26:00.000Z')
  assert.equal(report.birthPanchanga.vedicWeekday, 0)
  assert.equal(report.panchanga.tithi, 12) // Shukla Trayodashi
  assert.equal(report.panchanga.karana, 3) // Kaulava
  assert.equal(report.birthPhaseTiming.tithi.atSunrise, 11) // Shukla Dvadashi
  assert.equal(report.birthPhaseTiming.karana.atSunrise, 2) // Balava

  const { tithi, karana } = report.birthPhaseTiming
  assert.ok(tithi.change.instant > report.birthPanchanga.sunrise)
  assert.ok(tithi.change.instant < report.birth.instant)
  assert.equal(tithi.change.value, report.panchanga.tithi)
  assert.equal(karana.change.value, report.panchanga.karana)
  assert.equal(karana.change.instant, tithi.change.instant)
})

test('CLI distinguishes midnight and noon and accepts localized digits', () => {
  const args = ['sky', '--view', 'zodiac', '--date', '2000-01-01', '--lat', '12.97', '--lon', '77.59', '--time-zone', 'UTC', '--time']
  for (const [time, instant] of [
    ['12:05:07 am', '2000-01-01T00:05:07.000Z'],
    ['೧೨:೦೫PM', '2000-01-01T12:05:00.000Z'],
    ['23:30', '2000-01-01T23:30:00.000Z'],
  ]) {
    const result = cli(...args, time)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(JSON.parse(result.stdout).birth.instant, instant)
  }
  const invalid = cli(...args, '13:30 PM')
  assert.equal(invalid.status, 1)
  assert.equal(invalid.stdout, '')
  assert.match(invalid.stderr, /Enter a local time/)
})

test('CLI accepts negative coordinates and preserves explicit ambiguous-time selection', () => {
  const args = ['panchanga', '--date', '2024-11-03', '--time', '1:30 AM',
    '--lat', '47.6', '--lon', '-122.3', '--time-zone', 'America/Los_Angeles']
  const ambiguous = cli(...args)
  assert.equal(ambiguous.status, 1)
  assert.equal(ambiguous.stdout, '')
  assert.match(ambiguous.stderr, /local time occurs twice/)

  const later = cli(...args, '--disambiguation', 'later')
  assert.equal(later.status, 0, later.stderr)
  assert.equal(JSON.parse(later.stdout).birth.instant, '2024-11-03T09:30:00.000Z')
})

test('CLI disambiguation rejects a skipped local time', () => {
  const args = ['panchanga', '--date', '2024-03-10', '--time', '2:30 AM',
    '--lat', '47.6', '--lon', '-122.3', '--time-zone', 'America/Los_Angeles', '--disambiguation']
  for (const choice of ['earlier', 'later']) {
    const skipped = cli(...args, choice)
    assert.equal(skipped.status, 1)
    assert.equal(skipped.stdout, '')
    assert.match(skipped.stderr, /is skipped/)
  }
})

test('CLI calendar resolves the time zone and rejects an invalid month', () => {
  const args = ['calendar', '--lat', '12.97', '--lon', '77.59', '--month']
  const result = cli(...args, '2000-02')
  assert.equal(result.status, 0, result.stderr)
  const calendar = JSON.parse(result.stdout)
  assert.equal(calendar.location.timeZone, 'Asia/Kolkata')
  assert.equal(calendar.days.length, 29)
  assert.equal(calendar.days.at(-1).date, '2000-02-29')

  const invalid = cli(...args, '2000-13')
  assert.equal(invalid.status, 1)
  assert.equal(invalid.stdout, '')
  assert.match(invalid.stderr, /--month/)
})

test('CLI eclipses lists the year in the place’s time zone with local contacts as ISO times', () => {
  const result = cli('eclipses', '--year', '2026', '--lat', '12.97', '--lon', '77.59', '--time-zone', 'Asia/Kolkata')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  const data = JSON.parse(result.stdout)
  assert.equal(data.mode, 'eclipses')
  assert.equal(data.year, 2026)
  assert.deepEqual(data.location, { latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' })
  assert.deepEqual(data.eclipses.map((eclipse: { body: string; type: string }) => `${eclipse.body} ${eclipse.type}`),
    ['sun annular', 'moon total', 'sun total', 'moon partial'])
  const march = data.eclipses[1]
  assert.equal(march.peak.slice(0, 10), '2026-03-03')
  assert.equal(march.visibility, 'partial')
  assert.ok(march.contacts.every((contact: { time: string }) => /^\d{4}-\d\d-\d\dT.*Z$/.test(contact.time)))
  assert.ok(cli('eclipses', '--year', '2026', '--lat', '12.97', '--lon', '77.59', '--help').stdout.includes('eclipses --year YYYY'))
  const invalid = cli('eclipses', '--year', '26', '--lat', '12.97', '--lon', '77.59')
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /--year/)
})
