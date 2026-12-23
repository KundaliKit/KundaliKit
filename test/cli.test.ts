import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { Temporal } from '@js-temporal/polyfill'
import { calculateVedicDayClock } from '../src/astro/day-segments.ts'
import { calculateEclipses, eclipseContactSunrises, isObservable, lunarEclipseDetails } from '../src/astro/eclipses.ts'
import { splitVedicTime } from '../src/astro/ghati-time.ts'
import { generateHoroscope } from '../src/astro/horoscope.ts'
import { calculateDailyPanchanga, calculatePanchangaMoment } from '../src/astro/panchanga-moment.ts'

const entry = fileURLToPath(new URL('../src/cli.ts', import.meta.url))

function spawnCli(args: string[], input?: string) {
  return spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', entry, ...args], {
    encoding: 'utf8', input,
  })
}

function cli(...args: string[]) {
  return spawnCli(args)
}

function json(...args: string[]) {
  const result = cli(...args)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return JSON.parse(result.stdout)
}

const bengaluru = { latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' }
const coordinates = ['--lat', String(bengaluru.latitude), '--lon', String(bengaluru.longitude)]

test('CLI horoscope and Panchanga serialize the web calculations', () => {
  const input = {
    date: '2000-01-01', time: '13:30', latitude: 12.97, longitude: 77.59,
    timeZone: 'Asia/Kolkata', method: 'lahiri',
  } as const
  for (const mode of ['horoscope', 'panchanga'] as const) {
    const expected = JSON.parse(JSON.stringify(generateHoroscope(input, mode)))
    for (const time of [input.time, '1:30 PM']) {
      const result = cli(mode, '--date', input.date, '--time', time, '--lat', String(input.latitude),
        '--lon', String(input.longitude), '--time-zone', input.timeZone)
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stderr, '')
      const output = JSON.parse(result.stdout)
      assert.deepEqual(output, expected)
      if (mode === 'horoscope') assert.equal(output.ashtottariDashas, null)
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
  assert.equal(report.birthPanchanga.ayana, 0) // Uttarayana
  assert.equal(report.birthPanchanga.ritu, 5) // Shishira in Phalguna
  assert.ok(report.birthPanchanga.janmaGhatis > 0)
  assert.equal(report.ashtottariDashas[0].lord, 'moon')
  assert.equal(report.ashtottariDashas[0].subperiods[0].start, report.birth.instant)
  assert.deepEqual(report.ashtottariDashas[1].subperiods.map(({ lord }: { lord: string }) => lord),
    ['mars', 'mercury', 'saturn', 'jupiter', 'rahu', 'venus', 'sun', 'moon'])
  assert.equal(report.ashtakavarga.ascendantScores.length, 12)
  assert.equal(report.ashtakavarga.ascendantScores.reduce((sum: number, score: number) => sum + score, 0), 49)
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
  const reference = calculateEclipses(2026, bengaluru, 'lahiri').find(eclipse => eclipse.body === 'moon' && eclipse.type === 'total')!
  const sunrises = eclipseContactSunrises(reference.contacts, bengaluru)
  assert.deepEqual(march.lunarDetails, JSON.parse(JSON.stringify(lunarEclipseDetails(reference, sunrises, 'lahiri'))))
  const sparsha = march.contacts.find((contact: { id: string }) => contact.id === 'partialBegin')
  const moksha = march.contacts.find((contact: { id: string }) => contact.id === 'partialEnd')
  assert.equal(march.lunarDetails.calendar.sunrise, sparsha.geometricSunrise)
  assert.equal(march.lunarDetails.durationMilliseconds, Date.parse(moksha.time) - Date.parse(sparsha.time))
  assert.ok(march.lunarDetails.totalityMilliseconds > 0)
  assert.deepEqual(sparsha.ghatiReading, splitVedicTime(Date.parse(sparsha.time) - Date.parse(sparsha.geometricSunrise)))
  assert.equal(data.eclipses[0].lunarDetails, null)
  assert.ok(cli('eclipses', '--year', '2026', '--lat', '12.97', '--lon', '77.59', '--help').stdout.includes('eclipses --year YYYY'))
  const visible = json('eclipses', '--year', '2026', ...coordinates, '--visible-only')
  assert.deepEqual(visible.eclipses, data.eclipses.filter(isObservable))
  const invalid = cli('eclipses', '--year', '26', '--lat', '12.97', '--lon', '77.59')
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /--year/)
})

test('Outlook --at uses the requested instant and checks local month boundaries', () => {
  const args = ['outlook', '--date', '1990-05-17', '--time', '08:30', ...coordinates, '--from', '2026-12', '--months', '1']
  const { frame } = json(...args, '--at', '2026-12-01T00:00+05:30')
  assert.equal(frame.instant, '2026-11-30T18:30:00.000Z')
  const { data } = json('sky', '--view', 'zodiac', ...coordinates, '--date', '2026-12-01', '--time', '00:00')
  assert.equal(frame.rising.longitude, data.bhavas.ascendant)
  for (const planet of frame.planets) {
    const position = data.positions.find((point: { id: string }) => point.id === planet.id)
    assert.equal(planet.longitude, position.longitude)
    assert.equal(planet.houseFromRising, (position.sign - frame.rising.sign + 12) % 12 + 1)
  }
  for (const at of ['2027-01-01T00:00+05:30', '2026-12-01T01:00']) {
    const result = cli(...args, '--at', at)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /--at/)
  }
})

test('CLI publishes callable forms and can return one compact JSON line', () => {
  const result = cli('commands', '--compact')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trimEnd().split(/\r?\n/).length, 1)
  const catalog = JSON.parse(result.stdout)
  assert.equal(catalog.schemaVersion, 1)
  assert.deepEqual(Object.keys(catalog.commands).sort(), [
    'calendar', 'commands', 'daily-panchanga', 'eclipses', 'ghati', 'horoscope', 'outlook', 'panchanga', 'profile', 'sky', 'timezone', 'vedic-clock',
  ])
  assert.deepEqual(catalog.commands.ghati[1].required, ['date', 'ghati', 'lat', 'lon'])
  assert.deepEqual(catalog.commands.profile[1].required, ['profile', 'write'])
  assert.ok(catalog.commands.horoscope.some(({ required }: { required: string[] }) => required.includes('saved-place')))
  assert.equal(catalog.options.compact.type, 'boolean')
  assert.deepEqual(catalog.options.orbits.requires, { view: 'system' })
  assert.match(cli('ghati', '--help', '--lang', 'kn').stdout, /ಬಳಕೆ[\s\S]*--vipala/)

  const conflicting = cli('ghati', '--now', '--date', '2026-12-18', ...coordinates)
  assert.equal(conflicting.status, 1)
  assert.equal(conflicting.stdout, '')
  assert.match(conflicting.stderr, /cannot be used together/)
})

test('CLI daily Panchanga uses the web timeline and moment calculations', () => {
  const date = Temporal.PlainDate.from('2026-12-18')
  const result = json('daily-panchanga', '--date', date.toString(), '--time', '02:00', ...coordinates,
    '--ayanamsa', 'true-lahiri', '--correction-arcseconds', '-30')
  const method = { id: 'custom', name: 'custom', base: 'true-lahiri', correctionArcseconds: -30 } as const
  assert.equal(result.instant, '2026-12-17T20:30:00.000Z')
  assert.deepEqual(result.moment, JSON.parse(JSON.stringify(calculatePanchangaMoment(new Date(result.instant), method, date.dayOfWeek % 7))))
  assert.deepEqual(result.day, calculateDailyPanchanga(date, bengaluru.timeZone, method, bengaluru))
  assert.equal(result.chakra.instant, result.instant)
  assert.equal(result.chakra.planets[1].longitude, result.moment.planets[1].longitude)
  assert.equal(result.chakra.next.rising.phase, (result.chakra.rising.sign + 1) % 12)
  assert.ok(result.chakra.next.nakshatra.instant > result.instant)
  assert.ok(result.chakra.next.moonSign.instant > result.instant)
  assert.ok(result.ghatiTiming.sunrise < result.geometricSunrises[0])
  const { dinamana, periods } = result.apparentGhatis
  assert.equal(dinamana.sunrise, result.riseSet.sunrise[0])
  assert.equal(dinamana.sunset, result.riseSet.sunset[0])
  assert.deepEqual(dinamana.reading, splitVedicTime(Date.parse(dinamana.sunset) - Date.parse(dinamana.sunrise)))
  assert.equal(periods.length, result.day.periods.length)
  for (const [index, period] of result.day.periods.entries()) {
    const reading = periods[index]
    const sunrise = Date.parse(reading.sunrise)
    assert.ok(sunrise <= period.start)
    assert.deepEqual(reading.start, splitVedicTime(period.start - sunrise))
    assert.deepEqual(reading.end, splitVedicTime(period.end - sunrise))
    if (period.id === 'brahma') assert.ok(reading.sunrise < result.ghatiTiming.sunrise)
    else assert.equal(reading.sunrise, dinamana.sunrise)
  }

  const skipped = json('daily-panchanga', '--date', '2011-12-30', '--lat', '-13.83', '--lon', '-171.75', '--time-zone', 'Pacific/Apia')
  assert.equal(skipped.moment, null)
  assert.equal(skipped.chakra, null)
  assert.deepEqual(skipped.day.windows, [])
  assert.deepEqual(skipped.apparentGhatis, { dinamana: null, periods: [] })
})

test('CLI Vedic Clock exposes both horizons, and timezone preserves ambiguous-time selection', () => {
  const result = json('vedic-clock', '--date', '2026-12-18', '--time', '02:00', ...coordinates)
  assert.deepEqual(result.clock, calculateVedicDayClock(new Date(result.instant), bengaluru))
  assert.equal(result.clock.hora.length, 24)
  assert.equal(result.clock.muhurta.length, 30)
  assert.equal(result.readingSunrise, new Date(result.clock.sunrise).toISOString())
  assert.ok(result.active.hora.start <= Date.parse(result.instant))
  assert.ok(result.clock.apparent.sunrise < result.clock.sunrise)

  const polar = json('vedic-clock', '--date', '2026-12-21', '--lat', '78.2', '--lon', '15.6', '--time-zone', 'Arctic/Longyearbyen')
  assert.equal(polar.clock, null)
  assert.equal(polar.reading, null)

  const zone = json('timezone', '--date', '2024-11-03', '--time', '01:30', '--lat', '47.6', '--lon', '-122.3',
    '--time-zone', 'America/Los_Angeles', '--disambiguation', 'earlier')
  assert.equal(zone.suggestedTimeZone, 'America/Los_Angeles')
  assert.equal(zone.moment.instant, '2024-11-03T08:30:00.000Z')
  assert.equal(zone.moment.offset, '-07:00')
})

test('CLI converts Ghati in both directions and rejects readings past the next sunrise', () => {
  const fromClock = json('ghati', '--date', '2026-12-18', '--time', '02:00', ...coordinates, '--time-zone', '+05:30')
  assert.equal(fromClock.direction, 'clock-to-ghati')
  assert.equal(fromClock.location.timeZone, '+05:30')
  assert.equal(fromClock.sunriseDate, '2026-12-17')
  const reverse = ['ghati', '--date', fromClock.sunriseDate, ...coordinates, '--ghati']
  const toClock = json(...reverse, String(fromClock.reading.ghati), '--vighati', String(fromClock.reading.vighati), '--vipala', String(fromClock.reading.vipala))
  assert.equal(toClock.direction, 'ghati-to-clock')
  assert.deepEqual(toClock.reading, fromClock.reading)
  assert.equal(toClock.local.date, '2026-12-18')
  assert.ok(Math.abs(Date.parse(toClock.instant) - Date.parse(fromClock.instant)) < 500)
  assert.ok(Date.parse(toClock.nextSunrise) > Date.parse(toClock.instant))

  const zero = json(...reverse, '0')
  assert.equal(zero.instant, zero.sunrise)
  for (const [args, message] of [[['100'], /next sunrise/], [['0', '--vipala', '60'], /0 to 59/]] as const) {
    const result = cli(...reverse, ...args)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, message)
  }
})

test('CLI can include family details, nested Dasha periods, orbit paths, and Outlook explanations', () => {
  const birth = ['--date', '2000-01-01', '--time', '13:30', ...coordinates]
  const report = json('horoscope', ...birth, '--name', 'ಮೀರಾ', '--father', 'Ravi', '--mother', 'Leela', '--gotra', 'Kashyapa',
    '--sex', 'female', '--pratyantars')
  assert.equal(report.input.name, 'ಮೀರಾ')
  assert.equal(report.input.father, 'Ravi')
  assert.equal(report.input.mother, 'Leela')
  assert.equal(report.input.gotra, 'Kashyapa')
  assert.equal(report.input.sex, 'female')
  const bhukti = report.dashas[0].subperiods[0]
  assert.equal(bhukti.pratyantars[0].start, bhukti.start)

  const sky = json('sky', ...birth, '--view', 'system', '--orbits')
  assert.ok(sky.orbits.some(({ id, points }: { id: string; points: unknown[] }) => id === 'earth' && points.length === 181))
  const outlook = json('outlook', ...birth, '--from', '2026-12', '--months', '1', '--layers', 'transit', '--drivers')
  assert.deepEqual(outlook.options, { promise: false, period: false, transit: true, vedha: false, ashtakavarga: false })
  assert.equal(outlook.drivers[0].month, '2026-12')
  assert.ok(outlook.drivers[0].overall.length > 0)
  assert.ok(outlook.drivers[0].overall.every(({ layer }: { layer: string }) => layer === 'transit'))
})

test('CLI profiles save and restore preferences and places with explicit overrides', t => {
  const directory = mkdtempSync(join(tmpdir(), 'kundali-cli-profile-'))
  const path = join(directory, 'working profile.json')
  const draft = join(directory, 'draft.json')
  t.after(() => {
    rmSync(path, { force: true })
    rmSync(draft, { force: true })
    rmdirSync(directory)
  })
  const profile = {
    schemaVersion: 1, language: 'kn', ayanamsa: 'true-lahiri', correctionArcseconds: -30, defaultPlace: 'ಬೆಂಗಳೂರು',
    places: [
      { place: 'ಬೆಂಗಳೂರು', latitude: '12.97', longitude: '77.59', timeZone: '+05:30' },
      { place: 'Seattle', latitude: 47.6, longitude: -122.3, timeZone: 'America/Los_Angeles' },
      { place: 'Near the equator', latitude: 0.0000001, longitude: 0, timeZone: 'UTC' },
    ],
  }
  const flags = ['--profile', path]
  const write = ['profile', ...flags, '--write']
  const missingProfileHelp = cli('profile', ...flags, '--help')
  assert.equal(missingProfileHelp.status, 0, missingProfileHelp.stderr)
  assert.match(missingProfileHelp.stdout, /profile --profile FILE --write/)
  const saved = spawnCli([...write, '-'], JSON.stringify(profile))
  assert.equal(saved.status, 0, saved.stderr)
  assert.deepEqual(JSON.parse(saved.stdout), profile)
  assert.deepEqual(json('profile', ...flags), profile)
  assert.match(cli('panchanga', ...flags, '--help').stdout, /ಬಳಕೆ/)
  assert.match(cli('panchanga', ...flags, '--lang', 'en', '--help').stdout, /Usage/)

  const report = json('panchanga', ...flags, '--date', '2000-01-01', '--time', '13:30')
  assert.equal(report.birth.instant, '2000-01-01T08:00:00.000Z')
  assert.equal(report.birth.timeZone, '+05:30')
  assert.equal(report.input.place, 'ಬೆಂಗಳೂರು')
  assert.deepEqual(report.input.method, { id: 'custom', name: 'custom', base: 'true-lahiri', correctionArcseconds: -30 })

  const explicit = json('panchanga', ...flags, '--date', '2000-01-01', '--time', '13:30', '--lat', '47.6', '--lon', '-122.3',
    '--ayanamsa', 'raman', '--place', 'Custom label')
  assert.equal(explicit.birth.timeZone, 'America/Los_Angeles')
  assert.equal(explicit.input.method, 'raman')
  assert.equal(explicit.input.place, 'Custom label')

  const later = json('timezone', ...flags, '--saved-place', 'Seattle', '--date', '2024-11-03', '--time', '01:30', '--disambiguation', 'later')
  assert.equal(later.moment.instant, '2024-11-03T09:30:00.000Z')
  const override = json('timezone', ...flags, '--saved-place', 'Seattle', '--time-zone', '-07:00')
  assert.equal(override.location.timeZone, '-07:00')
  assert.equal(override.suggestedTimeZone, 'America/Los_Angeles')

  const oldContents = readFileSync(path, 'utf8')
  const rejected = spawnCli([...write, '-'], JSON.stringify({ ...profile, birth: { time: '13:30' } }))
  assert.equal(rejected.status, 1)
  assert.equal(rejected.stdout, '')
  assert.match(rejected.stderr, /Invalid profile field birth/)
  assert.equal(readFileSync(path, 'utf8'), oldContents)

  const updated = { ...profile, defaultPlace: 'Seattle' }
  writeFileSync(draft, `\uFEFF${JSON.stringify(updated)}`, 'utf8')
  assert.deepEqual(json(...write, draft), updated)
  assert.equal(json('timezone', ...flags).location.timeZone, 'America/Los_Angeles')
  assert.equal(readFileSync(draft, 'utf8'), `\uFEFF${JSON.stringify(updated)}`)
})
