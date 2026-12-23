import assert from 'node:assert/strict'
import test from 'node:test'
import { Temporal } from '@js-temporal/polyfill'
import { civilDayWindows } from '../src/astro/civil-days.ts'
import { chartPositions } from '../src/astro/horoscope.ts'
import { calculateDailyPanchanga } from '../src/astro/panchanga-moment.ts'
import { livePanchangaSample, lunarChanges, nextRashiChanges, rashiChanges, rashiFrame } from '../src/astro/rashi.ts'

const place = { latitude: 12.9716, longitude: 77.5946 }
const method = { id: 'custom', name: 'custom', base: 'true-lahiri', correctionArcseconds: -30 } as const

test('the home and planetary views agree immediately after a mid-minute Moon ingress', () => {
  const [[{ start, end }]] = civilDayWindows(Temporal.PlainDate.from('2026-12-23'), 1, 'Asia/Kolkata')
  const home = rashiChanges(start, end, place, 'lahiri')
  const detail = lunarChanges(start, end, 'lahiri')
  const now = Date.parse('2026-12-23T18:26:03+05:30')
  for (const changes of [home, detail]) {
    const moonAt = (epoch: number) => rashiFrame(new Date(livePanchangaSample(epoch, changes)), place, 'lahiri')
      .planets.find(planet => planet.id === 'moon')!
    assert.equal(moonAt(now - 1000).sign, 1)
    assert.equal(moonAt(now).sign, 2)
    assert.equal(livePanchangaSample(now + 60_000, changes), now + 57_000)
  }
})

test('Live Chakra follows the local Lagna and the same sidereal sky as the horoscope', () => {
  const instant = new Date('2026-12-23T06:30:00Z')
  const frame = rashiFrame(instant, place, method)
  const { positions } = chartPositions(instant, place, method)
  assert.equal(frame.rising.longitude, positions[0].longitude)
  assert.equal(frame.planets.length, 9)
  for (const point of frame.planets) {
    const { longitude, sign, nakshatra, pada, retrograde } = positions.find(({ id }) => id === point.id)!
    assert.deepEqual(point, { id: point.id, longitude, sign, nakshatra, pada, retrograde,
      houseFromRising: (sign - frame.rising.sign + 12) % 12 + 1 })
  }
  const other = rashiFrame(instant, { ...place, longitude: -122.33 }, method)
  assert.notEqual(other.rising.sign, frame.rising.sign)
  assert.deepEqual(other.planets.map(p => p.longitude), frame.planets.map(p => p.longitude))
})

test('upcoming changes switch at the crossing itself and include events after midnight', () => {
  const day = calculateDailyPanchanga(Temporal.PlainDate.from('2026-12-18'), 'Asia/Kolkata', method)
  const [{ start, end }] = day.windows
  const changes = rashiChanges(start, end, place, method)
  assert.deepEqual(changes.nakshatra.filter(event => event.instant.getTime() < end)
    .map(event => event.instant.getTime()), day.nakshatra.slice(1).map(item => item.start))
  const at = (epoch: number) => {
    const { rising, planets } = rashiFrame(new Date(epoch), place, method)
    const moon = planets.find(planet => planet.id === 'moon')!
    return { rising: rising.sign, moonSign: moon.sign, nakshatra: moon.nakshatra }
  }
  for (const key of ['rising', 'moonSign', 'nakshatra'] as const) {
    assert.ok(nextRashiChanges(changes, end - 1)[key]!.instant.getTime() >= end)
    for (const event of changes[key]) {
      const time = event.instant.getTime()
      assert.equal(at(time)[key], event.phase)
      assert.notEqual(at(time - 1)[key], event.phase)
      assert.equal(nextRashiChanges(changes, time - 1)[key], event)
      assert.notEqual(nextRashiChanges(changes, time)[key], event)
    }
  }
})

test('Chakra playback includes both repeated hours and skips nonexistent hours', () => {
  const location = { latitude: 47.61, longitude: -122.33 }
  for (const [date, hours] of [['2026-03-08', 23], ['2026-11-01', 25]] as const) {
    const [[{ start, end }]] = civilDayWindows(Temporal.PlainDate.from(date), 1, 'America/Los_Angeles')
    assert.equal(end - start, hours * 3_600_000)
    const changes = rashiChanges(start, end, location, 'lahiri')
    for (let epoch = start; epoch < end; epoch += 3_600_000) {
      const next = nextRashiChanges(changes, epoch).rising!
      const { rising } = rashiFrame(new Date(epoch), location, 'lahiri')
      assert.equal(next.phase, (rising.sign + 1) % 12)
    }
  }
})
