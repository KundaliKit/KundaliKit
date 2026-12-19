import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateEclipses, isObservable } from '../src/astro/eclipses.ts'

const bengaluru = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' }
const sirsi = { latitude: 14.6197, longitude: 74.8354, timeZone: 'Asia/Kolkata' }
const utc = (iso: string) => Date.parse(iso)
const minutes = 60_000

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
