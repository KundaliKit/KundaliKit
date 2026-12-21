import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { normalizeDegrees } from '../src/astro/angles.ts'
import { calculateAshtakavarga } from '../src/astro/ashtakavarga.ts'
import { resolveBirth } from '../src/astro/birth.ts'
import { calculateDashas } from '../src/astro/dasha.ts'
import { calculateBirthSiderealTiming } from '../src/astro/nakshatra-timing.ts'
import { ayanamsaAt, calculatePlanetPositions } from '../src/astro/ephemeris.ts'
import {
  calculateBhavas, calculatePanchanga, calculateVargas, generateHoroscope, locateBhava, locateZodiac, type HoroscopeInput,
} from '../src/astro/horoscope.ts'

const { trueChitraTransitions }: { trueChitraTransitions: { utc: string; field: string; after: number; event: string }[] } =
  JSON.parse(readFileSync(new URL('./fixtures/validation/swiss-ephemeris.json', import.meta.url), 'utf8'))

const { windows: drikWindows }: { windows: { kind: 'visha' | 'amrita'; nakshatra: number; start: string }[] } =
  JSON.parse(readFileSync(new URL('./fixtures/validation/drik-nakshatra-windows.json', import.meta.url), 'utf8'))

interface HoroscopeFixture {
  input: HoroscopeInput
  weekday: number
  ascendant: number
  panchanga: number[]
  planets: [longitude: number, retrograde: boolean][]
  vargas: number[][]
  ashtakavarga: number[][]
  bhuktis: [lord: number, bhukti: number, start: string, end: string][]
}

const fixtures: HoroscopeFixture[] = JSON.parse(readFileSync(new URL('./fixtures/horoscope-reference.json', import.meta.url), 'utf8'))
const fixturePoints = ['ascendant', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'moon', 'rahu', 'ketu'] as const
const fixtureDashaLords = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury']
const divisions = [1, 3, 7, 9, 10, 12, 16, 30]

function near(actual: number, expected: number, label: string, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected}, got ${actual}`)
}

for (const [index, reference] of fixtures.entries()) {
  test(`horoscope ${index + 1} (${reference.input.method}) assembles chart placements`, () => {
    const report = generateHoroscope(reference.input)
    const chartPoints = [...report.positions, ...report.upagrahas]
    const positions = Object.fromEntries(chartPoints.map((position) => [position.id, position]))
    assert.equal(report.panchanga.weekday, reference.weekday)
    assert.equal(report.bhavas.houses.length, 12)

    assert.equal(report.positions.length, fixturePoints.length)
    report.bhavas.houses.forEach((house, index) => {
      assert.equal(house.number, index + 1)
      assert.equal(locateBhava(house.midpoint, report.bhavas.houses), house.number)
      assert.equal(locateBhava(house.start, report.bhavas.houses), house.number)
    })
    assert.equal(positions.ascendant.longitude, report.bhavas.houses[0].midpoint)
    assert.deepEqual(report.charts.map((chart) => chart.division), divisions)
    report.charts.forEach(({ placements }, divisionIndex) => {
      const byPlanet = Object.fromEntries(placements.map(({ id, cell }) => [id, cell]))
      assert.deepEqual(fixturePoints.map((id) => byPlanet[id]), fixturePoints.map((id) => positions[id].vargas[divisionIndex]))
    })
    assert.equal(report.bhavaChart.find(({ id }) => id === 'ascendant')?.cell, 0)
    for (const { id, cell } of report.bhavaChart) {
      const { start } = report.bhavas.houses[cell]
      const { start: end } = report.bhavas.houses[(cell + 1) % 12]
      assert.ok(normalizeDegrees(positions[id].longitude - start) < normalizeDegrees(end - start), `${id} lies within house ${cell + 1}`)
    }
  })

  test(`reference longitudes ${index + 1} match the recorded Vargas, Ashtakavarga, and Bhuktis`, () => {
    const longitudes = [reference.ascendant, ...reference.planets.map(([longitude]) => longitude)]
    const vargas = longitudes.map(calculateVargas)
    assert.deepEqual(vargas, reference.vargas)
    const [ascendant, sun, mercury, venus, mars, jupiter, saturn, moon] = vargas.map(([sign]) => sign)
    const ashtakavarga = calculateAshtakavarga({ ascendant, sun, mercury, venus, mars, jupiter, saturn, moon })
    assert.deepEqual(ashtakavarga.rows.map(({ scores }) => scores), reference.ashtakavarga)
    assert.equal(ashtakavarga.totals.reduce((sum, score) => sum + score), 337)

    const { instant } = resolveBirth(reference.input)
    const bhuktis = calculateDashas(reference.planets[6][0], instant).flatMap(({ lord, subperiods, start, end }) => {
      assert.equal(start, subperiods[0].start)
      assert.equal(end, subperiods.at(-1)?.end)
      return subperiods.map((period) => [
        fixtureDashaLords.indexOf(lord), fixtureDashaLords.indexOf(period.lord), period.start, period.end,
      ] as const)
    })
    assert.equal(bhuktis.length, reference.bhuktis.length)
    for (const [index, [lord, bhukti, start, end]] of bhuktis.entries()) {
      const [expectedLord, expectedBhukti, expectedStart, expectedEnd] = reference.bhuktis[index]
      assert.deepEqual([lord, bhukti], [expectedLord, expectedBhukti])
      near(start.getTime(), Date.parse(expectedStart), 'Bhukti start in milliseconds', 1)
      near(end.getTime(), Date.parse(expectedEnd), 'Bhukti end in milliseconds', 1)
    }
  })

  test(`standalone Panchanga ${index + 1} matches four reference decimal values and shares the horoscope results`, () => {
    const report = generateHoroscope(reference.input, 'panchanga')
    const { tithiValue, nakshatraValue, yogaValue, rasiValue, tithi, nakshatra, yoga, sign, pada } =
      calculatePanchanga(reference.planets[0][0], reference.planets[6][0], reference.weekday)
    const actual = [tithiValue, nakshatraValue, yogaValue, rasiValue]
    for (const [position, expected] of reference.panchanga.entries()) near(actual[position], expected, `Panchanga field ${position}`)
    assert.deepEqual([tithi, nakshatra, yoga, sign], reference.panchanga.map(Math.floor))
    assert.equal(pada, Math.floor((reference.panchanga[1] % 1) * 4) + 1)
    assert.equal(report.panchanga.weekday, reference.weekday)
    const horoscope = generateHoroscope(reference.input)
    assert.deepEqual(report.panchanga, horoscope.panchanga)
    assert.ok(report.ghatiTiming)
    assert.deepEqual(report.ghatiTiming.sunrise, horoscope.birthPanchanga.sunrise)
    assert.equal(report.ghatiTiming.elapsedGhatis, horoscope.birthPanchanga.janmaGhatis)
    assert.equal(report.mode, 'panchanga')
  })
}

const phaseBoundaryInput = { date: '2016-03-20', latitude: 0, longitude: 90, timeZone: '+06:00', method: 'true-lahiri' } as const

test('birth phase timings distinguish the sunrise values and the transition at birth', () => {
  const before = generateHoroscope({ ...phaseBoundaryInput, time: '12:03' })
  const after = generateHoroscope({ ...phaseBoundaryInput, time: '12:04', method: 'raman' })
  assert.deepEqual([before.panchanga.tithi, before.panchanga.karana], [11, 2])
  assert.deepEqual([after.panchanga.tithi, after.panchanga.karana], [12, 3])
  assert.deepEqual(before.birthPhaseTiming, after.birthPhaseTiming)
  const { tithi, karana } = after.birthPhaseTiming
  assert.deepEqual([tithi.atSunrise, karana.atSunrise], [11, 2])
  assert.ok(tithi.change && karana.change)
  near(+tithi.change.instant, Date.parse('2016-03-20T06:03:02Z'), 'Swiss Ephemeris geometric tithi crossing', 15_000)
  assert.deepEqual(karana.change.instant, tithi.change.instant)
  assert.deepEqual([tithi.change.value, karana.change.value], [12, 3])

  const preDawn = generateHoroscope({ ...phaseBoundaryInput, time: '01:01' })
  assert.equal(preDawn.birthPhaseTiming.tithi.atSunrise, 10)
  assert.equal(preDawn.birthPhaseTiming.tithi.change?.instant.toISOString().slice(0, 10), '2016-03-19')
  assert.equal(preDawn.birthPhaseTiming.tithi.change?.value, preDawn.panchanga.tithi)
  const { tithi: previousTithi, karana: previousKarana } = preDawn.birthPhaseTiming
  assert.equal(previousKarana.change?.value, preDawn.panchanga.karana)
  assert.ok(previousKarana.change && previousTithi.change && previousKarana.change.instant > previousTithi.change.instant)
})

test('the opening Mahadasha balance and Navamsa sensitivity agree with their charts', () => {
  const report = generateHoroscope({ ...phaseBoundaryInput, time: '12:10' })
  const first = report.dashas[0]
  assert.equal(report.dashaBalance.lord, 'ketu')
  assert.deepEqual(report.dashaBalance.end, first.end)
  assert.equal(report.dashaBalance.yearDays, 365.25)
  // The Swiss Ephemeris geometric Moon at this instant gives 2544.8095 remaining days.
  near(report.dashaBalance.remainingDays, 2544.8095, 'remaining Ketu days', 0.25)

  const earlier = generateHoroscope({ ...phaseBoundaryInput, time: '12:05' })
  const later = generateHoroscope({ ...phaseBoundaryInput, time: '12:15' })
  const navamsa = (value: typeof report) => value.charts.find(({ division }) => division === 9)?.placements.find(({ id }) => id === 'ascendant')?.cell
  assert.notEqual(navamsa(earlier), navamsa(later))
  assert.deepEqual(report.navamsaTimeSensitivity, { minutes: 5, earlierSign: navamsa(earlier), laterSign: navamsa(later) })
  assert.equal(generateHoroscope({ ...phaseBoundaryInput, time: '12:18' }).navamsaTimeSensitivity, null)
})

test('Mandi uses the midpoint of Saturn’s Friday day and night portions across midnight', () => {
  const location = { latitude: 0, longitude: 0, timeZone: 'UTC', method: 'true-lahiri' } as const
  const friday = generateHoroscope({ ...location, date: '2000-01-07', time: '12:00' })
  const afterMidnight = generateHoroscope({ ...location, date: '2000-01-08', time: '01:00' })
  const saturday = generateHoroscope({ ...location, date: '2000-01-08', time: '12:00' })
  const { sunrise, sunset } = friday.birthPanchanga
  const nextSunrise = saturday.birthPanchanga.sunrise
  assert.ok(sunrise && sunset && nextSunrise && friday.mandi && afterMidnight.mandi)
  assert.equal(afterMidnight.birth.weekday, 6)
  assert.equal(afterMidnight.birthPanchanga.vedicWeekday, 5)

  // Saturday’s lord is second in the Friday daytime sequence and fifth in the night sequence.
  const dayReference = +sunrise + (1.5 / 8) * (+sunset - +sunrise)
  const nightReference = +sunset + (4.5 / 8) * (+nextSunrise - +sunset)
  near(+friday.mandi.instant, dayReference, 'Friday day Mandi point', 1)
  near(+afterMidnight.mandi.instant, nightReference, 'Friday night Mandi point', 1000)

  for (const report of [friday, afterMidnight]) {
    const mandi = report.upagrahas.find(({ id }) => id === 'mandi')
    assert.ok(mandi)
    assert.equal(report.mandi, mandi)
    const offset = ayanamsaAt(mandi.instant, location.method)
    const { ascendant } = calculateBhavas(mandi.instant, location.latitude, location.longitude, offset)
    near(mandi.longitude, ascendant, 'Mandi longitude')
    assert.equal(mandi.house, locateBhava(ascendant, report.bhavas.houses))
    assert.equal(mandi.retrograde, null)
    assert.deepEqual(report.charts.map(({ placements }) => placements.find(({ id }) => id === 'mandi')?.cell), mandi.vargas)
    assert.deepEqual(report.bhavaChart.find(({ id }) => id === 'mandi'), { id: 'mandi', cell: mandi.house - 1 })
  }
})

test('Mandi is unavailable when the polar day has no sunrise or sunset', () => {
  const report = generateHoroscope({
    date: '2024-06-21', time: '12:00', latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo', method: 'true-lahiri',
  })
  assert.equal(report.mandi, null)
  assert.deepEqual(report.upagrahas, [])
  assert.ok(report.charts.every(({ placements }) => placements.every(({ id }) => id !== 'mandi')))
  const { nakshatra, yoga } = report.birthSiderealTiming
  for (const phase of [...Object.values(report.birthPhaseTiming), nakshatra, yoga]) {
    assert.equal(phase.atSunrise, null)
    assert.ok(phase.change && phase.change.instant > report.birth.instant)
  }
})

test('polar Bhava midpoints progress once around the zodiac', () => {
  const instant = new Date('2024-05-01T12:00:00Z')
  for (const latitude of [-89, 89]) {
    const { houses } = calculateBhavas(instant, latitude, 75, 24)
    const arcs = houses.map((house, index) => normalizeDegrees(houses[(index + 1) % 12].midpoint - house.midpoint))
    assert.ok(arcs.every((arc) => arc > 0))
    near(arcs.reduce((sum, arc) => sum + arc, 0), 360, 'full circle')
  }
})

test('Panchanga rise and set times depend on the civil date, independent of the selected instant and ayanamsa', () => {
  const input = { date: '2023-11-05', time: '01:30', latitude: 47.6, longitude: -122.33, timeZone: 'America/Los_Angeles' }
  const earlier = generateHoroscope({ ...input, disambiguation: 'earlier', method: 'true-lahiri' }, 'panchanga')
  const later = generateHoroscope({ ...input, disambiguation: 'later', method: 'raman' }, 'panchanga')
  assert.equal(later.birth.instant.getTime() - earlier.birth.instant.getTime(), 3_600_000)
  assert.deepEqual(later.riseSet, earlier.riseSet)
  assert.equal(earlier.riseSet.moonrise.length, 1)
  assert.deepEqual(later.geometricSunrises, earlier.geometricSunrises)
  const [sunrise] = earlier.geometricSunrises
  assert.ok(sunrise > earlier.riseSet.sunrise[0])
  assert.ok(sunrise > later.birth.instant)
  assert.ok(earlier.ghatiTiming && later.ghatiTiming)
  assert.equal(earlier.ghatiTiming.sunrise.toISOString().slice(0, 10), '2023-11-04')
  near(later.ghatiTiming.elapsedGhatis - earlier.ghatiTiming.elapsedGhatis, 2.5, 'Ghatis in the repeated hour', 0.001)
})

test('Panchanga leaves geometric sunrise and Ghati timing unavailable during polar day', () => {
  const report = generateHoroscope({
    date: '2024-06-21', time: '12:00', latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo', method: 'true-lahiri',
  }, 'panchanga')
  assert.deepEqual(report.geometricSunrises, [])
  assert.equal(report.ghatiTiming, null)
})

test('assigns the house beginning exactly at a cusp, including a house spanning Aries zero', () => {
  const houses = Array.from({ length: 12 }, (_, index) => ({ start: normalizeDegrees(350 + index * 30), number: index + 1 }))
  assert.equal(locateBhava(349.9999, houses), 12)
  assert.equal(locateBhava(350, houses), 1)
  assert.equal(locateBhava(0, houses), 1)
  assert.equal(locateBhava(19.9999, houses), 1)
  assert.equal(locateBhava(20, houses), 2)
})

test('normalizes longitudes and resolves sign, nakshatra and pada boundaries', () => {
  assert.equal(normalizeDegrees(-0.5), 359.5)
  assert.equal(normalizeDegrees(720), 0)
  assert.deepEqual(locateZodiac(0), { sign: 0, nakshatra: 0, pada: 1 })
  assert.deepEqual(locateZodiac(30), { sign: 1, nakshatra: 2, pada: 2 })
  assert.deepEqual(locateZodiac(40), { sign: 1, nakshatra: 3, pada: 1 })
  assert.deepEqual(locateZodiac(40 - 0.000001), { sign: 1, nakshatra: 2, pada: 4 })
  assert.deepEqual(locateZodiac(-0.000001), { sign: 11, nakshatra: 26, pada: 4 })
})

test('calculates tithi, paksha, yoga, and the fixed and repeating karanas', () => {
  const sample = calculatePanchanga(350, 12, 1)
  assert.deepEqual([sample.weekday, sample.sign, sample.nakshatra, sample.pada, sample.tithi, sample.karana, sample.paksha, sample.yoga],
    [1, 0, 0, 4, 1, 3, 0, 0])
  assert.deepEqual([0, 6, 42, 48, 336, 342, 348, 354, 360].map((moon) => calculatePanchanga(0, moon, 2).karana), [0, 1, 7, 1, 7, 8, 9, 10, 0])
  assert.deepEqual([179.999, 180, 359.999, 360].map((moon) => {
    const { tithi, paksha } = calculatePanchanga(0, moon, 2)
    return [tithi, paksha]
  }), [[14, 0], [15, 1], [29, 1], [0, 0]])
  assert.equal(calculatePanchanga(1, 359, 2).yogaValue, 0)
})

test('calculates all eight divisional placements and handles division boundaries', () => {
  assert.deepEqual(calculateVargas(42), [1, 5, 9, 0, 1, 5, 10, 11])
  assert.deepEqual(calculateVargas(20), [0, 8, 4, 6, 6, 8, 10, 2])
  assert.deepEqual(calculateVargas(359.9), [11, 7, 11, 11, 4, 10, 11, 7])
  assert.deepEqual(calculateVargas(360), calculateVargas(0))
})

test('Trimsamsa uses the Parashari intervals across all twelve signs', () => {
  const oddSigns = [0, 10, 8, 2, 6] // Aries, Aquarius, Sagittarius, Gemini, Libra
  const evenSigns = [1, 5, 11, 9, 7] // Taurus, Virgo, Pisces, Capricorn, Scorpio
  for (let sign = 0; sign < 12; sign += 1) {
    const isOddSign = sign % 2 === 0
    const lowerBounds = isOddSign ? [0, 5, 10, 18, 25] : [0, 5, 12, 20, 25]
    const expected = isOddSign ? oddSigns : evenSigns
    for (const [index, lower] of lowerBounds.entries()) {
      const upper = lowerBounds[index + 1] ?? 30
      for (const degree of [lower, (lower + upper) / 2, upper - 0.000001]) {
        assert.equal(calculateVargas(sign * 30 + degree)[7], expected[index], `sign ${sign + 1} at ${degree}°`)
      }
    }
  }
})

test('Ashtakavarga rotates contributor points by sign and sums all 337 points', () => {
  const signs = { sun: 3, moon: 1, mars: 0, mercury: 4, jupiter: 3, venus: 3, saturn: 8, ascendant: 4 }
  const { rows, totals } = calculateAshtakavarga(signs)
  assert.deepEqual(rows.map(({ scores }) => scores.reduce((sum, score) => sum + score)), [48, 49, 39, 54, 56, 52, 39])
  assert.deepEqual(totals, [28, 41, 31, 25, 24, 20, 33, 23, 27, 31, 28, 26])
  assert.equal(totals.reduce((sum, score) => sum + score), 337)
  const shifted = Object.fromEntries(Object.entries(signs).map(([planet, sign]) => [planet, (sign + 1) % 12])) as typeof signs
  assert.deepEqual(calculateAshtakavarga(shifted).totals, [totals.at(-1), ...totals.slice(0, -1)])
})

test('Vimshottari starts with the birth balance and clips the current Bhukti', () => {
  const birth = new Date('2008-06-12T16:53:00Z')
  const yearMs = 365.25 * 86_400_000
  const [moon, mars] = calculateDashas(130 / 3, birth)
  assert.equal(moon.lord, 'moon')
  assert.deepEqual(moon.start, birth)
  assert.deepEqual(moon.subperiods[0], { lord: 'rahu', start: birth, end: new Date(birth.getTime() + 5 * yearMs / 12) })
  assert.equal(moon.end.getTime() - birth.getTime(), 7.5 * yearMs)
  assert.equal(mars.lord, 'mars')
  assert.deepEqual(mars.start, moon.end)
  assert.equal(mars.end.getTime() - mars.start.getTime(), 7 * yearMs)
})

test('Vimshottari cycles across the ninth lord and stops after completing the period past age 100', () => {
  const birth = new Date('2008-06-12T16:53:00Z')
  const horizon = birth.getTime() + 100 * 365.25 * 86_400_000
  const sinceRevati = calculateDashas(350, birth)
  assert.equal(sinceRevati[0].lord, 'mercury')
  assert.equal(sinceRevati[1].lord, 'ketu')
  assert.deepEqual(sinceRevati[0].start, birth)
  const penultimate = sinceRevati.at(-2)
  const final = sinceRevati.at(-1)
  assert.ok(penultimate && penultimate.end.getTime() <= horizon)
  assert.ok(final && final.end.getTime() > horizon)
  const dates = sinceRevati.flatMap(({ subperiods }) => subperiods)
  dates.forEach(({ start, end }, index) => {
    assert.ok(end > start)
    if (index > 0) assert.deepEqual(start, dates[index - 1].end)
  })
})

test('Rahu birth balance uses the full lunar longitude and a 365.25-day year', () => {
  const longitude = 194 + (randomInt(1, 99) + 0.237) / 100
  const birth = new Date(Date.UTC(2007, 8, randomInt(1, 28), randomInt(24), randomInt(60)))
  const [rahu, jupiter] = calculateDashas(longitude, birth)
  const elapsedMs = (200 - longitude) / (40 / 3) * 18 * 365.25 * 86_400_000
  assert.equal(rahu.lord, 'rahu')
  assert.equal(jupiter.lord, 'jupiter')
  near(jupiter.start.getTime() - birth.getTime(), elapsedMs, 'Rahu balance in milliseconds', 1)
  assert.notDeepEqual(calculateDashas(Number(longitude.toFixed(2)), birth)[0].end, rahu.end)
})

test('Vimshottari uses one shared transition instant on leap day', () => {
  const birth = new Date('2023-03-01T06:00:00Z')
  const moon = 200 - (40 / 3) / 18 // Exactly one Rahu year remains.
  const [rahu, jupiter] = calculateDashas(moon, birth)
  assert.equal(rahu.end.toISOString(), '2024-02-29T12:00:00.000Z')
  assert.deepEqual(jupiter.start, rahu.end)
  assert.equal(calculateDashas(200, birth)[0].lord, 'jupiter')
})

test('a Bhukti ending exactly at birth is excluded from the schedule', () => {
  const birth = new Date('2007-06-12T16:53:00Z')
  const moon = (40 / 3) * (7 / 120) // Ketu's first Bhukti has just ended.
  const [ketu] = calculateDashas(moon, birth)
  assert.equal(ketu.lord, 'ketu')
  assert.equal(ketu.subperiods[0].lord, 'venus')
  assert.deepEqual(ketu.subperiods[0].start, birth)
})

test('randomized charts have one valid sign and Bhava per point throughout the supported years', () => {
  for (let trial = 0; trial < 64; trial += 1) {
    const year = randomInt(1800, 2200)
    const month = String(randomInt(1, 13)).padStart(2, '0')
    const day = String(randomInt(1, 29)).padStart(2, '0')
    const hour = String(randomInt(24)).padStart(2, '0')
    const minute = String(randomInt(60)).padStart(2, '0')
    const input: HoroscopeInput = {
      date: `${year}-${month}-${day}`, time: `${hour}:${minute}`, timeZone: 'UTC',
      latitude: randomInt(-8900, 8901) / 100, longitude: randomInt(-18000, 18001) / 100, method: trial % 2 ? 'raman' : 'true-lahiri',
    }
    const report = generateHoroscope(input)
    const context = JSON.stringify(input)
    assert.equal(report.positions.length, 10, context)
    assert.ok(report.positions.every(({ longitude, house, vargas }) => longitude >= 0 && longitude < 360
      && house >= 1 && house <= 12 && vargas.every((sign) => sign >= 0 && sign < 12)), context)
    const rahu = report.positions.find(({ id }) => id === 'rahu')
    const ketu = report.positions.find(({ id }) => id === 'ketu')
    assert.ok(rahu && ketu, context)
    near(normalizeDegrees(rahu.longitude - ketu.longitude), 180, context)
    assert.ok(rahu.retrograde && ketu.retrograde, context)
  }
})

test('the Sun stays direct when the Raman position crosses zero', () => {
  const start = Date.UTC(2012, 3, 12)
  const minutes = 60_000
  const samples = Array.from({ length: 4 * 24 * 6 }, (_, step) => new Date(start + step * 10 * minutes))
  const getSun = (instant: Date) => calculatePlanetPositions(instant, ayanamsaAt(instant, 'raman'))[0]
  const beforeCrossing = samples.find((instant) => getSun(instant).longitude > 359.9
    && getSun(new Date(instant.getTime() + 60 * minutes)).longitude < 0.1)
  assert.ok(beforeCrossing)
  assert.equal(getSun(beforeCrossing).retrograde, false)
})

test('birth nakshatra and yoga changes match the Swiss Ephemeris transitions', () => {
  const fields = trueChitraTransitions.filter(({ field }) => field === 'nakshatra' || field === 'yoga')
  assert.ok(fields.length >= 4)
  for (const { utc, field, after, event } of fields) {
    const later = new Date(Date.parse(utc) + 10 * 60_000).toISOString()
    const { birthSiderealTiming: timing } = generateHoroscope({ date: later.slice(0, 10), time: later.slice(11, 16),
      latitude: 0, longitude: 0, timeZone: 'UTC', method: 'true-lahiri' })
    const change = timing[field as 'nakshatra' | 'yoga'].change
    assert.ok(change, event)
    assert.equal(change.value, after, event)
    near(+change.instant, Date.parse(utc), event, 30_000)
    if (field === 'nakshatra') {
      assert.deepEqual(timing.nakshatraSpan.start, change.instant)
      const hours = (+timing.nakshatraSpan.end - +timing.nakshatraSpan.start) / 3_600_000
      assert.ok(hours > 19 && hours < 28, event)
    }
  }
})

test('a pre-dawn birth reports the nakshatra and yoga of the preceding sunrise', () => {
  const report = generateHoroscope({ ...phaseBoundaryInput, time: '01:01', method: 'lahiri' })
  const sunrise = report.birthPanchanga.sunrise!
  assert.ok(sunrise < report.birth.instant && report.birthPanchanga.nextSunrise! > report.birth.instant)
  const [sun, moon] = calculatePlanetPositions(sunrise, 'lahiri')
  const { nakshatra, yoga } = calculatePanchanga(sun.longitude, moon.longitude, 0)
  assert.equal(report.birthSiderealTiming.nakshatra.atSunrise, nakshatra)
  assert.equal(report.birthSiderealTiming.yoga.atSunrise, yoga)
})

test('Visha and Amrita Ghati match Drik Panchang for every nakshatra in the fixture', () => {
  assert.equal(new Set(drikWindows.filter(({ kind }) => kind === 'amrita').map(({ nakshatra }) => nakshatra)).size, 27)
  for (const { kind, nakshatra, start } of drikWindows) {
    const inside = new Date(Date.parse(start) + 10 * 60_000)
    const timing = calculateBirthSiderealTiming(inside, null, null, 'lahiri')
    const [window] = kind === 'visha' ? timing.vishaGhati : timing.amritaGhati
    assert.ok(window, `${kind} ${start}`)
    assert.equal(window.nakshatra, nakshatra, `${kind} ${start}`)
    near(+window.start, Date.parse(start), `${kind} ${start}`, 90_000) // Drik prints whole minutes.
  }
})

test('Visha and Amrita Ghati are listed for the sunrise-to-sunrise day of a birth', () => {
  const { birthSiderealTiming: timing } = generateHoroscope({ date: '2026-12-01', time: '12:00', timeZone: 'Asia/Kolkata',
    latitude: 12.9716, longitude: 77.5946, method: 'lahiri' })
  // Drik Panchang prints the first Amrita and the Visha window for Bengaluru on this day.
  near(+timing.amritaGhati[0].start, Date.parse('2026-12-01T06:40+05:30'), 'amrita', 90_000)
  near(+timing.vishaGhati[0].start, Date.parse('2026-12-01T16:58+05:30'), 'visha', 90_000)
  assert.equal(timing.vishaGhati.length, 1)
  // The next nakshatra's Amrita starts after midnight and still belongs to this Vedic day.
  assert.equal(timing.amritaGhati.length, 2)
  assert.ok(+timing.amritaGhati[1].start > Date.parse('2026-12-02T00:00+05:30'))
})

test('birth timing keeps every change between sunrise and a birth late in the Vedic day', () => {
  const report = generateHoroscope({ date: '2024-01-07', time: '05:00', timeZone: 'Asia/Kolkata', latitude: 14.6, longitude: 74.8, method: 'lahiri' })
  const { atSunrise, change, changes } = report.birthPhaseTiming.karana
  assert.equal(changes.length, 2)
  assert.notEqual(changes[0].value, atSunrise)
  assert.notEqual(changes[1].value, changes[0].value)
  assert.equal(changes[1].value, report.panchanga.karana)
  assert.deepEqual(change, changes[1])
  assert.ok(changes.every(({ instant }) => instant <= report.birth.instant))
})
