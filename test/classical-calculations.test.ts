import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateAshtakavarga } from '../src/astro/ashtakavarga.ts'
import { calculateAshtottari, calculateDashas } from '../src/astro/dasha.ts'
import { calculatePanchanga, calculateVargas, locateZodiac } from '../src/astro/horoscope.ts'

test('published Jyotisha chart matches Nakshatra, Pada, Navamsa and selected Dasamsa placements', () => {
  // Jatakaveda, “The nakshatras in a chart” and “Divisional charts”, using the
  // published degree/minute positions. The signs and Nakshatras are zero-based.
  const chart = [
    { point: 'Ascendant', sign: 6, degrees: 1, minutes: 50, nakshatra: 13, pada: 3, d9: 6, d10: 6 },
    { point: 'Sun', sign: 3, degrees: 28, minutes: 23, nakshatra: 8, pada: 4, d9: 11, d10: 8 },
    { point: 'Moon', sign: 1, degrees: 18, minutes: 55, nakshatra: 3, pada: 3, d9: 2 },
    { point: 'Mars', sign: 0, degrees: 27, minutes: 29, nakshatra: 2, pada: 1, d9: 8, d10: 9 },
    { point: 'Mercury', sign: 4, degrees: 25, minutes: 26, nakshatra: 10, pada: 4, d9: 7, d10: 0 },
    { point: 'Jupiter', sign: 3, degrees: 5, minutes: 36, nakshatra: 7, pada: 1, d9: 4, d10: 0 },
    { point: 'Venus', sign: 3, degrees: 7, minutes: 50, nakshatra: 7, pada: 2, d9: 5, d10: 1 },
    { point: 'Saturn', sign: 8, degrees: 26, minutes: 9, nakshatra: 19, pada: 4, d9: 7 },
    { point: 'Rahu', sign: 9, degrees: 12, minutes: 45, nakshatra: 21, pada: 1, d9: 0 },
    { point: 'Ketu', sign: 3, degrees: 12, minutes: 45, nakshatra: 7, pada: 3, d9: 6 },
  ]
  for (const { point, sign, degrees, minutes, nakshatra, pada, d9, d10 } of chart) {
    const longitude = sign * 30 + degrees + minutes / 60
    assert.deepEqual(locateZodiac(longitude), { sign, nakshatra, pada }, point)
    const [d1, , , navamsa, dasamsa] = calculateVargas(longitude)
    assert.equal(d1, sign, `${point} D1`)
    assert.equal(navamsa, d9, `${point} D9`)
    if (d10 !== undefined) assert.equal(dasamsa, d10, `${point} D10`)
  }
})

test('hand-worked Parashari divisions match for odd and even signs', () => {
  // BPHS chapter 6. Expected signs in D1, D3, D7, D9, D10, D12, D16, D30 order.
  assert.deepEqual(calculateVargas(11.25), [0, 4, 2, 3, 3, 4, 6, 8], 'Aries 11°15′')
  assert.deepEqual(calculateVargas(50.125), [1, 9, 11, 3, 3, 9, 2, 9], 'Taurus 20°07′30″')
})

test('each of the 84 Saptamsa divisions begins at its calculated boundary', () => {
  for (let index = 0; index < 84; index += 1) {
    const longitude = index * 30 / 7
    assert.equal(calculateVargas(longitude - 0.000001)[2], (index + 83) % 12)
    assert.equal(calculateVargas(longitude)[2], index % 12)
  }
})

test('Panchanga, Navamsa and the starting Dasha agree at all 108 Pada boundaries', () => {
  const lords = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury']
  const birth = new Date('2000-01-01T00:00:00Z')
  for (let index = 0; index < 108; index += 1) {
    const longitude = index * 10 / 3
    for (const [point, padaIndex] of [[longitude - 0.000001, (index + 107) % 108], [longitude, index]]) {
      const nakshatra = Math.floor(padaIndex / 4)
      const label = `longitude ${point}° at Pada boundary ${index}`
      const panchanga = calculatePanchanga(0, point, 0)
      assert.equal(Math.floor(panchanga.nakshatraValue), nakshatra, label)
      assert.equal(panchanga.nakshatra, nakshatra, label)
      assert.equal(panchanga.pada, padaIndex % 4 + 1, label)
      assert.equal(calculateVargas(point)[3], padaIndex % 12, label)
      assert.equal(calculateDashas(point, birth)[0].lord, lords[nakshatra % lords.length], label)
    }
  }
})

test('Parashara’s Ashtakavarga rules give the unreduced sign totals', () => {
  // The published example supplies the placements and the shared Sun and Saturn rows.
  // The combined row applies Parashara's Moon and Venus contributions.
  const result = calculateAshtakavarga({ ascendant: 6, sun: 3, moon: 1, mars: 0, mercury: 4, jupiter: 3, venus: 3, saturn: 8 })
  assert.deepEqual(result.rows.find(({ planet }) => planet === 'sun')?.scores, [3, 4, 3, 6, 3, 2, 5, 2, 6, 6, 3, 5])
  assert.deepEqual(result.rows.find(({ planet }) => planet === 'saturn')?.scores, [3, 5, 4, 4, 3, 1, 4, 1, 3, 4, 3, 4])
  assert.deepEqual(result.totals, [27, 37, 26, 30, 26, 18, 33, 21, 30, 30, 29, 30])
})

test('The sample Rasi charts match the unreduced scores including Lagna', () => {
  // Placements inferred from the sample's Sun and Saturn charts. The Lagna
  // chart independently checks the contributor rules in BPHS 66.65–68.
  const { rows, totals, ascendantScores } = calculateAshtakavarga({
    sun: 8, moon: 1, mars: 4, mercury: 8, jupiter: 4, venus: 6, saturn: 11, ascendant: 3,
  })
  assert.deepEqual(rows.map(({ scores }) => scores), [
    [6, 3, 5, 2, 3, 6, 5, 3, 4, 3, 3, 5],
    [3, 6, 5, 5, 3, 5, 4, 2, 4, 4, 5, 3],
    [3, 6, 3, 3, 2, 5, 4, 2, 2, 2, 3, 4],
    [5, 5, 5, 2, 6, 3, 6, 5, 5, 3, 5, 4],
    [2, 5, 5, 4, 7, 5, 4, 5, 3, 4, 5, 7],
    [4, 6, 5, 6, 4, 2, 6, 5, 4, 4, 3, 3],
    [1, 4, 3, 7, 3, 4, 5, 1, 4, 4, 0, 3],
  ])
  assert.deepEqual(totals, [24, 35, 31, 29, 28, 30, 34, 23, 26, 24, 24, 29])
  assert.deepEqual(ascendantScores, [3, 7, 4, 2, 3, 4, 5, 3, 5, 5, 4, 4])
})

test('Vimshottari Venus period and subperiod order follow the classical 120-year proportions', () => {
  // BPHS chapters 46 and 51. Venus at the start of Bharani gets 20 years.
  // Venus/Venus is 20 × 20 / 120 years, or 1,217.5 days in this app.
  const birth = new Date('2000-01-01T00:00:00Z')
  const [venus, sun] = calculateDashas(40 / 3, birth)
  assert.equal(venus.lord, 'venus')
  assert.deepEqual(venus.subperiods.map(({ lord }) => lord), [
    'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury', 'ketu',
  ])
  assert.deepEqual(venus.subperiods[0].start, birth)
  assert.equal(venus.subperiods[0].end.toISOString(), '2003-05-02T12:00:00.000Z')
  assert.equal(venus.end.toISOString(), '2020-01-01T00:00:00.000Z')
  assert.equal(sun.lord, 'sun')
  assert.deepEqual(sun.start, venus.end)
})

test('Vimshottari birth balance preserves the remaining part of a running subperiod', () => {
  // Halfway through Swati, 9 of Rahu's 18 years remain. Rahu/Mercury ends
  // 10.5 years into the full Rahu period, leaving 1.5 years at birth.
  const birth = new Date('2000-01-01T00:00:00Z')
  const [rahu, jupiter] = calculateDashas(580 / 3, birth)
  assert.equal(rahu.lord, 'rahu')
  assert.equal(rahu.subperiods[0].lord, 'mercury')
  assert.deepEqual(rahu.subperiods[0].start, birth)
  assert.equal(rahu.subperiods[0].end.toISOString(), '2001-07-01T21:00:00.000Z')
  assert.equal(rahu.end.toISOString(), '2008-12-31T06:00:00.000Z')
  assert.equal(jupiter.lord, 'jupiter')
  assert.deepEqual(jupiter.start, rahu.end)
})

test('Ashtottari applies the Rahu condition and preserves the birth balance and Antardasha order', () => {
  const birth = new Date('2000-01-01T00:00:00Z')
  const year = 365.25 * 86_400_000
  const signs = { ascendant: 0, mars: 6, rahu: 9, ketu: 3, sun: 1, moon: 4, mercury: 1, jupiter: 2, saturn: 3, venus: 2 }
  // Rahu is fourth from Mars, the lord of Aries Lagna. Rahu in Lagna is excluded even when seventh from Mars.
  assert.equal(calculateAshtottari(144, birth, { ...signs, rahu: 0 }), null)
  assert.equal(calculateAshtottari(144, birth, { ...signs, rahu: 1 }), null)
  // Rao, example 59: Moon at 24° Leo leaves six years of Moon Mahadasha.
  const [moon, mars, ...following] = calculateAshtottari(144, birth, signs)!
  assert.deepEqual([moon.lord, mars.lord], ['moon', 'mars'])
  assert.equal(moon.start.getTime(), birth.getTime())
  assert.equal(moon.end.getTime(), birth.getTime() + 6 * year)
  assert.equal(moon.subperiods[0].lord, 'jupiter')
  assert.equal(moon.subperiods[0].end.getTime(), birth.getTime() + (7 / 12) * year)
  assert.deepEqual(mars.subperiods.map(({ lord }) => lord), ['mars', 'mercury', 'saturn', 'jupiter', 'rahu', 'venus', 'sun', 'moon'])
  assert.equal(mars.subperiods[0].end.getTime(), mars.start.getTime() + (8 * 8 / 108) * year)
  const all = [moon, mars, ...following]
  for (const [index, period] of all.entries()) {
    if (index > 0) assert.equal(period.start.getTime(), all[index - 1].end.getTime())
    assert.equal(period.subperiods[0].start.getTime(), period.start.getTime())
    assert.equal(period.subperiods.at(-1)!.end.getTime(), period.end.getTime())
    assert.ok(period.subperiods.every((part, i, parts) => i === 0 || part.start.getTime() === parts[i - 1].end.getTime()))
  }
})

test('Ashtottari Rahu spans the Pisces to Aries wrap and ends at Krittika', () => {
  const birth = new Date('2000-01-01T00:00:00Z')
  const year = 365.25 * 86_400_000
  const signs = { ascendant: 0, mars: 6, rahu: 9, ketu: 3, sun: 1, moon: 0, mercury: 1, jupiter: 2, saturn: 3, venus: 2 }
  for (const [longitude, balance] of [[350, 8.25], [0, 6], [10, 3.75]]) {
    const [rahu, venus] = calculateAshtottari(longitude, birth, signs)!
    assert.equal(rahu.lord, 'rahu')
    assert.equal(rahu.end.getTime(), birth.getTime() + balance * year)
    assert.equal(venus.lord, 'venus')
  }
  assert.equal(calculateAshtottari(80 / 3, birth, signs)![0].lord, 'venus')
  const lateVenus = calculateAshtottari(66, birth, signs)!
  assert.deepEqual([lateVenus[0].lord, lateVenus.at(-1)?.lord], ['venus', 'venus'])
  assert.ok(lateVenus.at(-1)!.end.getTime() > birth.getTime() + 100 * year)
})
