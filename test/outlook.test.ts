import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { calculateDashas, calculatePratyantars } from '../src/astro/dasha.ts'
import { gocharaRules, isGocharaFavourable, lordshipValue, ownedHouses, signLords, vedhaBy, type Graha } from '../src/astro/gochara.ts'
import { calculatePlanetPositions } from '../src/astro/ephemeris.ts'
import { generateHoroscope } from '../src/astro/horoscope.ts'
import { allLayers, areaFit, areaRules, calculateOutlook, chandrashtama, conditionReasons, drivers, lifeAreas, natalPlanets, sampleSky, transitFrame } from '../src/astro/outlook.ts'
import { factorBand } from '../src/outlook/format.ts'

const report = generateHoroscope({ date: '1990-05-17', time: '08:30', latitude: 12.9716, longitude: 77.5946, method: 'true-lahiri' })
const sky = sampleSky(Temporal.PlainYearMonth.from('2027-01'), 3, report.birth.timeZone, 'true-lahiri')
const outlook = calculateOutlook(report, sky)

test('Rashi Motion agrees with the monthly sky at noon and keeps the natal houses anchored', () => {
  for (const month of outlook.months) {
    const frame = transitFrame(report, month.asOf)
    assert.equal(frame.birthMoon, outlook.moonSign)
    assert.equal(frame.birthLagna, outlook.ascendantSign)
    assert.equal(frame.planets.length, 9)
    assert.deepEqual(frame.planets.map(({ id, longitude, sign, retrograde }) =>
      ({ id, longitude, sign, retrograde })), month.sky)
    for (const transit of month.transits) {
      const point = frame.planets.find(planet => planet.id === transit.id)!
      assert.equal(point.houseFromMoon, transit.houseFromMoon)
      assert.equal(point.houseFromLagna, transit.houseFromLagna)
    }
  }
  const birth = transitFrame(report, report.birth.instant)
  assert.equal(birth.rising.sign, outlook.ascendantSign)
  assert.equal(birth.planets.find(planet => planet.id === 'moon')!.houseFromMoon, 1)
  for (const planet of birth.planets) assert.equal(planet.houseFromRising, planet.houseFromLagna)
})

const houses = (values: Partial<Record<Graha, number>>) =>
  ({ sun: 0, moon: 0, mars: 0, mercury: 0, jupiter: 0, venus: 0, saturn: 0, rahu: 0, ketu: 0, ...values })

test('Gochara houses and Vedha follow Phaladeepika chapter 26', () => {
  assert.deepEqual(Object.keys(gocharaRules.jupiter).map(Number), [2, 5, 7, 9, 11])
  assert.equal(isGocharaFavourable('saturn', 11), true)
  assert.equal(isGocharaFavourable('saturn', 8), false)
  assert.equal(isGocharaFavourable('rahu', 10), true)
  assert.deepEqual(vedhaBy('jupiter', 2, houses({ mars: 12, rahu: 12 })), ['mars'])
  assert.deepEqual(vedhaBy('sun', 3, houses({ saturn: 9 })), [])
  assert.deepEqual(vedhaBy('mercury', 2, houses({ moon: 5 })), [])
  assert.deepEqual(vedhaBy('saturn', 8, houses({ mars: 12 })), [])
})

test('a Kendra and Trikona lord is a Yogakaraka', () => {
  // Saturn rules the 9th and 10th from a Taurus Lagna.
  assert.deepEqual(ownedHouses('saturn', 1), [9, 10])
  assert.equal(lordshipValue([9, 10], 'saturn').yogakaraka, true)
  assert.equal(lordshipValue([1, 8], 'mars').value > 0, true)
  // The Sun is not blamed for the 8th, and Jupiter ruling only angles loses its beneficence.
  assert.equal(lordshipValue([8], 'sun').value, 0)
  assert.equal(lordshipValue([7, 10], 'jupiter').value < 0, true)
})

test('Pratyantar periods fill their Bhukti without gaps', () => {
  const dashas = calculateDashas(100, new Date('1990-05-17T03:00:00Z'))
  for (const maha of dashas.slice(0, 3)) for (const bhukti of maha.subperiods) {
    const periods = calculatePratyantars(maha.lord, bhukti)
    assert.equal(periods[0].start.getTime(), bhukti.start.getTime())
    assert.ok(Math.abs(periods.at(-1)!.end.getTime() - bhukti.end.getTime()) <= 1)
    for (let index = 1; index < periods.length; index += 1) {
      assert.ok(Math.abs(periods[index].start.getTime() - periods[index - 1].end.getTime()) <= 1)
    }
  }
})

test('monthly scores stay in range and every month is covered', () => {
  assert.deepEqual(outlook.months.map(month => month.key), ['2027-01', '2027-02', '2027-03'])
  for (const month of outlook.months) {
    for (const score of [month.overall, ...lifeAreas.map(area => month.areas[area])]) {
      assert.ok(score.total >= -1 && score.total <= 1)
    }
    for (const factor of month.transits) {
      assert.equal(factor.segments[0].start.getTime(), month.asOf.getTime())
      assert.equal(factor.segments[0].sign, factor.sign)
      assert.equal(factor.segments.at(-1)!.end.getTime(), month.until.getTime())
      for (let index = 1; index < factor.segments.length; index += 1) {
        assert.equal(factor.segments[index].start.getTime(), factor.segments[index - 1].end.getTime())
      }
    }
    assert.deepEqual(month.periods.map(period => period.level), ['maha', 'bhukti', 'pratyantar'])
  }
})

test('each month is read from local noon on its 1st', () => {
  assert.deepEqual(outlook.months.map(month => month.asOf.toISOString()),
    ['2027-01-01T06:30:00.000Z', '2027-02-01T06:30:00.000Z', '2027-03-01T06:30:00.000Z'])
  for (const [index, month] of outlook.months.entries()) {
    const positions = calculatePlanetPositions(month.asOf, 'true-lahiri')
    for (const factor of month.transits) {
      assert.equal(factor.sign, Math.floor(positions.find(({ id }) => id === factor.id)!.longitude / 30))
    }
    assert.equal(month.asOf, sky[index].first.instant)
    // The stretch this month reports on ends exactly where the next reading begins.
    if (index) assert.equal(outlook.months[index - 1].until.getTime(), month.asOf.getTime())
  }
})

test('sign changes are timed to the minute', () => {
  const signAt = (id: Graha, time: number) =>
    Math.floor(calculatePlanetPositions(new Date(time), 'true-lahiri').find(planet => planet.id === id)!.longitude / 30)
  const ingresses = sky.flatMap(month => month.ingresses)
  assert.ok(ingresses.length > 5)
  for (const { id, at, sign } of ingresses) {
    assert.equal(signAt(id, at.getTime()), sign)
    assert.notEqual(signAt(id, at.getTime() - 120_000), sign)
  }
})

test('drivers add up to the score in every month and area, with and without layers', () => {
  for (const options of [allLayers, { ...allLayers, promise: false }, { ...allLayers, period: false }]) {
    for (const month of calculateOutlook(report, sky, options).months) {
      for (const area of [undefined, ...lifeAreas]) {
        const score = area ? month.areas[area] : month.overall
        const pushed = drivers(outlook.natal, month, area, options).reduce((sum, driver) => sum + driver.push, 0)
        const activeWeight = (options.promise ? 0.2 : 0) + (options.period ? 0.45 : 0) + 0.35
        const promise = options.promise ? score.promise * 0.2 / activeWeight : 0
        assert.ok(Math.abs(promise + pushed - score.total) < 1e-9)
      }
    }
  }
})

test('one lord of all three periods is still judged separately for each life area', () => {
  const month = outlook.months[0]
  for (const factor of month.periods) {
    assert.ok(new Set(lifeAreas.map(area => factor.areas[area].value)).size > 1)
  }
})

test('Chandrashtama spans are short visits of the Moon to the 8th sign', () => {
  const spans = chandrashtama(outlook.moonSign, sky[0].start, sky[2].end, 'true-lahiri')
  assert.ok(spans.length >= 3 && spans.length <= 4)
  for (const { start, end } of spans) {
    const days = (end.getTime() - start.getTime()) / 86_400_000
    assert.ok(days > 0 && days < 3)
  }
})

test('wellbeing treats the 6th and 8th lords as a strain', () => {
  // From a Gemini Lagna Saturn rules the 8th and Mars the 6th.
  for (const lord of ['saturn', 'mars'] as const) {
    const { reasons } = areaFit(outlook.natal, lord, 'health')
    assert.ok(reasons.some(reason => reason.code === 'areaRules' && reason.effect < 0))
  }
})

test('a node answers for the houses its sign lord rules', () => {
  const lord = signLords[outlook.natal.rahu.sign]
  const area = lifeAreas.find(key => outlook.natal[lord].owned.some(house => house in areaRules[key].houses))!
  assert.ok(areaFit(outlook.natal, 'rahu', area).reasons.some(reason => reason.code === 'areaRules'))
})

test('a sum that lands on a band edge stays on it', () => {
  assert.equal(factorBand(-0.55 + 0.1), -2)
  assert.equal(factorBand(0.7 - 0.1 * 2 - 0.05), 2)
})

test('a house lord is shown with only the reasons behind its condition', () => {
  // From this Lagna Mars is a Yogakaraka, yet it is badly placed: its condition, which judges the houses it rules, is weak.
  const mars = natalPlanets(generateHoroscope({ date: '2000-09-03', time: '06:00', latitude: 12.9716, longitude: 77.5946, method: 'true-lahiri' })).mars
  assert.ok(mars.reasons.some(reason => reason.code === 'yogakaraka'))
  assert.equal(factorBand(mars.condition), -2)
  const shown = conditionReasons(mars)
  assert.deepEqual(shown.map(reason => reason.code).filter(code => !['placed', 'dignity', 'combust'].includes(code)), [])
  assert.ok(shown.every(reason => reason.effect <= 0))
})
