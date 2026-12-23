import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateEclipses, eclipseContactSunrises, isObservable, lunarEclipseDetails } from '../src/astro/eclipses.ts'
import { splitVedicTime } from '../src/astro/ghati-time.ts'
import { displayedCoverage, headlinePeak } from '../src/eclipses/eclipseDisplay.ts'

const bengaluru = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' }
const sirsi = { latitude: 14.6197, longitude: 74.8354, timeZone: 'Asia/Kolkata' }
const utc = (iso: string) => Date.parse(iso)
const minutes = 60_000
const gokarna = { latitude: 14 + 32 / 60, longitude: 74 + 20 / 60, timeZone: 'Asia/Kolkata' }

test('the 2018 lunar eclipse contacts agree with NASA at Gokarna and Sirsi', () => {
  // NASA GSFC diagrams LE2018Jan31T and LE2018Jul27T, contact times in UT.
  const published = [
    ['2018-01-31', ['10:51:15', '11:48:27', '12:51:47', '13:29:49.6', '14:07:51', '15:11:11', '16:08:27']],
    ['2018-07-27', ['17:14:49', '18:24:27', '19:30:15', '20:21:43.5', '21:13:12', '22:19:00', '23:28:37']],
  ] as const
  for (const location of [gokarna, sirsi]) {
    const eclipses = calculateEclipses(2018, location, 'lahiri')
    assert.deepEqual(eclipses.map(eclipse => [eclipse.body, eclipse.type, eclipse.visibility]), [
      ['moon', 'total', 'partial'], ['sun', 'partial', 'none'], ['sun', 'partial', 'none'],
      ['moon', 'total', 'full'], ['sun', 'partial', 'none'],
    ])
    const lunar = eclipses.filter(eclipse => eclipse.body === 'moon')
    published.forEach(([date, times], index) => {
      assert.deepEqual(lunar[index].contacts.map(({ id }) => id),
        ['penumbralBegin', 'partialBegin', 'totalBegin', 'peak', 'totalEnd', 'partialEnd', 'penumbralEnd'])
      lunar[index].contacts.forEach(({ id, time }, contact) => {
        const error = Math.abs(time - utc(`${date}T${times[contact]}Z`))
        assert.ok(error <= (id === 'peak' ? 5_000 : 45_000), `${date} ${id}: ${error} ms`)
      })
    })
  }
})

test('eclipse ghatis use the preceding geometric sunrise on both sides of midnight', () => {
  const eclipse = calculateEclipses(2018, gokarna, 'lahiri').find(eclipse => eclipse.visibility === 'full')!
  const sunrise = utc('2018-07-27T00:48:25Z')
  const sunrises = eclipseContactSunrises(eclipse.contacts, gokarna)
  assert.ok(sunrises.every(value => value && Math.abs(value.getTime() - sunrise) < 1000))
  assert.equal(eclipse.contacts.map(({ time }, index) => {
    const { ghati, vighati } = splitVedicTime(time - sunrises[index]!.getTime())
    return `${ghati}:${vighati}`
  }).join(', '), '41:5, 43:59, 46:43, 48:53, 51:2, 53:47, 56:41')

  const tromsø = { latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo' }
  const june = eclipse.contacts.map(contact => ({ ...contact, time: contact.time - 31 * 86_400_000 }))
  assert.ok(eclipseContactSunrises(june, tromsø).every(value => value === null))
})

test('lunar contact angles give the shadow direction on the Moon, and the calendar uses the sunrise day', () => {
  // USNO/HMNAO diagrams L2018Jan31 and L2018Jul27 give position angles at U1 and U4.
  const publishedAngles = [[83.2, 297.6], [88.6, 255.1]]
  const eclipses = calculateEclipses(2018, gokarna, 'lahiri')
  const [january, july] = eclipses.filter(eclipse => eclipse.body === 'moon').map((eclipse, index) => {
    const sunrises = eclipseContactSunrises(eclipse.contacts, gokarna)
    const details = lunarEclipseDetails(eclipse, sunrises, 'lahiri')!
    assert.ok(Math.abs(details.sparshaAngle - publishedAngles[index][0]) < 0.5)
    assert.ok(Math.abs(details.mokshaAngle - publishedAngles[index][1]) < 0.5)
    return details
  })
  assert.equal(january.node, 'rahu')
  assert.equal(july.node, 'ketu')
  assert.deepEqual(july.nakshatras, [20, 21]) // Uttara Ashadha to Shravana.
  const { sunrise, shakaYear, year, month, tithi } = july.calendar!
  const sunriseDate = Temporal.Instant.fromEpochMilliseconds(sunrise.getTime()).toZonedDateTimeISO(gokarna.timeZone).toPlainDate()
  assert.equal(sunriseDate.toString(), '2018-07-27')
  assert.deepEqual({ shakaYear, year, month, tithi }, { shakaYear: 1940, year: 31, month: 3, tithi: 14 }) // Vilambi, Ashadha Purnima.
  const solar = eclipses.find(eclipse => eclipse.body === 'sun')!
  assert.equal(lunarEclipseDetails(solar, [], 'lahiri'), null)
  const penumbral = calculateEclipses(2027, gokarna, 'lahiri').find(eclipse => eclipse.type === 'penumbral')!
  assert.equal(lunarEclipseDetails(penumbral, eclipseContactSunrises(penumbral.contacts, gokarna), 'lahiri'), null)
})

test('2026 has the four published eclipses with the published greatest-eclipse times', () => {
  // NASA eclipse catalogue, greatest eclipse in UTC; the solar times are the Earth-centred instants, so allow two minutes.
  const published = [
    ['sun', 'annular', '2026-02-17T12:12:00Z'], ['moon', 'total', '2026-03-03T11:34:00Z'],
    ['sun', 'total', '2026-08-12T17:46:00Z'], ['moon', 'partial', '2026-08-28T04:13:00Z'],
  ] as const
  const found = calculateEclipses(2026, bengaluru, 'true-lahiri')
  assert.deepEqual(found.map(({ body, type }) => [body, type]), published.map(([body, type]) => [body, type]))
  found.forEach((eclipse, index) => assert.ok(Math.abs(eclipse.peak - utc(published[index][2])) <= 2 * minutes, published[index][2]))
})

test('2027 has two solar and three penumbral lunar eclipses', () => {
  const found = calculateEclipses(2027, bengaluru, 'true-lahiri')
  assert.deepEqual(found.map(({ body, type }) => `${body} ${type}`), [
    'sun annular', 'moon penumbral', 'moon penumbral', 'sun total', 'moon penumbral',
  ])
  assert.deepEqual(found.map(({ peak }) => new Date(peak).toISOString().slice(0, 10)), [
    '2027-02-06', '2027-02-20', '2027-07-18', '2027-08-02', '2027-08-17',
  ])
})

test('eclipses are listed once, in order, inside the calendar year of the time zone', () => {
  for (const [year, location] of [[2026, bengaluru], [2028, { latitude: 37.77, longitude: -122.42, timeZone: 'America/Los_Angeles' }],
    [1999, { latitude: 51.5, longitude: 0, timeZone: 'UTC' }]] as const) {
    const found = calculateEclipses(year, location, 'true-lahiri')
    const bounds = [year, year + 1].map(value => Temporal.PlainDate.from({ year: value, month: 1, day: 1 }).toZonedDateTime(location.timeZone).epochMilliseconds)
    assert.ok(found.length >= 4 && found.length <= 7, `${year}`)
    found.forEach((eclipse, index) => {
      assert.ok(eclipse.peak >= bounds[0] && eclipse.peak < bounds[1])
      if (index) assert.ok(eclipse.peak > found[index - 1].peak)
    })
  }
  // The total lunar eclipse of 31 December 2028 (about 16:52 UTC) belongs to 2028 in the Pacific zone.
  const pacific = calculateEclipses(2028, { latitude: 37.77, longitude: -122.42, timeZone: 'America/Los_Angeles' }, 'true-lahiri')
  assert.ok(pacific.some(eclipse => eclipse.body === 'moon' && new Date(eclipse.peak).toISOString().startsWith('2028-12-31T')))
})

test('visibility follows the horizon at the place', () => {
  const byDate = (year: number, date: string, body: 'sun' | 'moon') =>
    calculateEclipses(year, bengaluru, 'true-lahiri').find(eclipse => eclipse.body === body && new Date(eclipse.peak).toISOString().startsWith(date))!
  // Sunset has passed in India when the August 2026 total eclipse peaks, and the Moon is below the horizon for the 28 August partial one.
  for (const [year, date, body] of [[2026, '2026-08-12', 'sun'], [2026, '2026-02-17', 'sun'], [2026, '2026-08-28', 'moon']] as const) {
    const eclipse = byDate(year, date, body)
    assert.equal(eclipse.visibility, 'none', date)
    if (body === 'sun') assert.deepEqual(eclipse.contacts, [])
  }
  // The 3 March 2026 total lunar eclipse is under way at moonrise: only its end is above the horizon.
  const march = byDate(2026, '2026-03-03', 'moon')
  assert.equal(march.visibility, 'partial')
  assert.equal(march.contacts.find(contact => contact.id === 'peak')!.altitude < 0, true)
  assert.equal(march.contacts.find(contact => contact.id === 'partialEnd')!.altitude > 0, true)
  assert.deepEqual(march.contacts.map(contact => contact.id),
    ['penumbralBegin', 'partialBegin', 'totalBegin', 'peak', 'totalEnd', 'partialEnd', 'penumbralEnd'])
  // The total solar eclipse of 2 August 2027 is a 39% partial eclipse at Bengaluru, seen entirely above the horizon.
  const august = byDate(2027, '2027-08-02', 'sun')
  assert.equal(august.visibility, 'full')
  assert.equal(august.type, 'total')
  assert.equal(august.localType, 'partial')
  assert.ok(Math.abs(august.obscuration! - 0.39) < 0.01)
  assert.deepEqual(august.contacts.map(contact => contact.id), ['partialBegin', 'peak', 'partialEnd'])
  assert.ok(august.contacts.every((contact, index, all) => contact.altitude > 0 && (!index || contact.time > all[index - 1].time)))
})

test('the rashi and nakshatra are those of the eclipsed Sun or Moon at greatest eclipse', () => {
  const found = calculateEclipses(2026, sirsi, 'true-lahiri')
  // Phalguna Purnima: the Moon in Simha (Purva Phalguni). Shravana Amavasya: the Sun in Karka (Ashlesha).
  const lunar = found.find(eclipse => eclipse.body === 'moon' && eclipse.type === 'total')!
  assert.deepEqual([lunar.sign, lunar.nakshatra], [4, 10])
  const solar = found.find(eclipse => eclipse.body === 'sun' && eclipse.type === 'total')!
  assert.deepEqual([solar.sign, solar.nakshatra], [3, 8])
  assert.ok(found.every(eclipse => eclipse.pada >= 1 && eclipse.pada <= 4))
})

test('penumbral eclipses report no umbral obscuration and fully visible ones have only above-horizon contacts', () => {
  const found = calculateEclipses(2027, bengaluru, 'true-lahiri')
  assert.ok(found.filter(eclipse => eclipse.type === 'penumbral').every(eclipse => eclipse.obscuration === null))
  const july = found.find(eclipse => eclipse.type === 'penumbral' && new Date(eclipse.peak).toISOString().startsWith('2027-07-18'))!
  assert.equal(july.visibility, 'full')
  assert.ok(july.contacts.every(contact => contact.altitude > 0))
})

test('only eclipses above the horizon and not merely penumbral count as observable', () => {
  const observable = (year: number) => calculateEclipses(year, bengaluru, 'true-lahiri').filter(isObservable)
    .map(eclipse => `${new Date(eclipse.peak).toISOString().slice(0, 10)} ${eclipse.body} ${eclipse.type}`)
  // Of 2026's four eclipses only the 3 March lunar eclipse reaches the horizon of Bengaluru.
  assert.deepEqual(observable(2026), ['2026-03-03 moon total'])
  // Three of 2027's five are penumbral or unseen; the partial phase of the August solar eclipse remains.
  assert.deepEqual(observable(2027), ['2027-08-02 sun total'])
})

const newYork = { latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York' }
const sydney = { latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney' }
const madrid = { latitude: 40.4168, longitude: -3.7038, timeZone: 'Europe/Madrid' }
const findEclipse = (year: number, location: typeof bengaluru, date: string, body: 'sun' | 'moon') =>
  calculateEclipses(year, location, 'true-lahiri').find(eclipse => eclipse.body === body && new Date(eclipse.peak).toISOString().startsWith(date))!

test('a solar eclipse is headed by its local greatest eclipse, which falls between the local contacts', () => {
  // New York saw the 11 August 1999 eclipse end soon after sunrise, well before the worldwide peak at 11:03 UTC.
  for (const [year, location, date] of [[1999, newYork, '1999-08-11'], [2025, sydney, '2025-09-21']] as const) {
    const eclipse = findEclipse(year, location, date, 'sun')
    const last = eclipse.contacts.at(-1)!.time
    if (date === '1999-08-11') assert.ok(eclipse.peak > last, 'the worldwide peak is after the last contact here')
    const headline = headlinePeak(eclipse)
    assert.equal(headline.worldwide, false)
    // The Sun was still below the horizon at New York's greatest eclipse, which the headline says.
    if (date === '1999-08-11') assert.equal(headline.belowHorizon, true)
    assert.ok(headline.time >= eclipse.contacts[0].time && headline.time <= last, date)
  }
  // An unseen solar eclipse can only be named by the worldwide instant, and says so.
  const unseen = findEclipse(2026, bengaluru, '2026-08-12', 'sun')
  assert.deepEqual(headlinePeak(unseen), { time: unseen.peak, worldwide: true, belowHorizon: false })
  // Bengaluru sees this one only after moonrise, so the Moon is still below the horizon at its greatest eclipse.
  const lunar = findEclipse(2026, bengaluru, '2026-03-03', 'moon')
  assert.deepEqual(headlinePeak(lunar), { time: lunar.peak, worldwide: false, belowHorizon: true })
})

test('the Sun covered here is the most seen above the horizon', () => {
  // The local peak at New York was before sunrise (94% covered at -5°); about a third was covered as the Sun rose.
  const newYorkEclipse = findEclipse(1999, newYork, '1999-08-11', 'sun')
  assert.ok(newYorkEclipse.contacts.find(contact => contact.id === 'peak')!.altitude < 0)
  assert.ok(newYorkEclipse.obscuration! > 0.25 && newYorkEclipse.obscuration! < 0.4, `${newYorkEclipse.obscuration}`)
  // With the peak above the horizon the coverage is that at the peak, as at Bengaluru in August 2027.
  assert.ok(Math.abs(findEclipse(2027, bengaluru, '2027-08-02', 'sun').obscuration! - 0.39) < 0.01)
})

test('an umbral lunar eclipse is visible only if its umbral phase is above the horizon', () => {
  // Each of these has only a penumbral contact above the horizon.
  for (const [year, location, date] of [[2025, { latitude: 64.1466, longitude: -21.9426, timeZone: 'Atlantic/Reykjavik' }, '2025-09-07'],
    [1999, bengaluru, '1999-07-28'], [2028, madrid, '2028-07-06']] as const) {
    const eclipse = findEclipse(year, location, date, 'moon')
    assert.ok(eclipse.contacts.some(contact => contact.altitude > 0), date)
    assert.equal(eclipse.visibility, 'none', date)
    assert.equal(isObservable(eclipse), false, date)
  }
  // At 70° N, 60° W the Moon is below the horizon at both umbral contacts of the 16 May 2022 total eclipse but skims above it
  // around totality: part of the eclipse is seen.
  const skimming = findEclipse(2022, { latitude: 70, longitude: -60, timeZone: 'UTC' }, '2022-05-16', 'moon')
  assert.ok(skimming.contacts.filter(contact => contact.id === 'partialBegin' || contact.id === 'partialEnd').every(contact => contact.altitude < 0))
  assert.ok(skimming.contacts.find(contact => contact.id === 'totalBegin')!.altitude > 0)
  assert.equal(skimming.visibility, 'partial')
})

test('only a total eclipse is shown as covering the whole disc', () => {
  // Madrid lies just outside the path of totality on 12 August 2026: 99.97% of the Sun is covered.
  const eclipse = findEclipse(2026, madrid, '2026-08-12', 'sun')
  assert.equal(eclipse.localType, 'partial')
  assert.ok(eclipse.obscuration! > 0.995)
  const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 })
  assert.equal(percent.format(displayedCoverage(eclipse, eclipse.obscuration!)), '99%')
  assert.equal(percent.format(displayedCoverage({ type: 'total', localType: 'annular' }, 0.996)), '99%')
  assert.equal(percent.format(displayedCoverage({ type: 'total', localType: null }, 1)), '100%')
})
