import assert from 'node:assert/strict'
import test from 'node:test'
import { ayanamsaAt } from '../src/astro/ephemeris.ts'
import { chartPositions, generateHoroscope } from '../src/astro/horoscope.ts'
import { localSky, localTime, orbitPaths, parseLocalTime, project, solarPositions, solarScale, timeBounds } from '../src/astro/sky.ts'

const location = { latitude: 12.9716, longitude: 77.5946 }
const instant = new Date('2024-04-08T18:00:00Z')

test('a time change gives the same horoscope placements as a fresh report in both ayanamsas', () => {
  for (const method of ['raman', 'true-lahiri'] as const) {
    const input = { ...location, method, date: '2024-04-08', time: '23:30', timeZone: 'Asia/Kolkata' }
    const report = generateHoroscope(input)
    const atTime = chartPositions(instant, location, ayanamsaAt(instant, method))
    assert.deepEqual(atTime.positions, report.positions)
    assert.deepEqual(atTime.bhavas, report.bhavas)
  }
})

test('explorer time travels through a DST overlap and rejects ambiguous or missing local times', () => {
  const zone = 'America/New_York'
  const first = Date.parse('2024-11-03T05:30:00Z')
  const second = first + 3600000
  assert.equal(localTime(first, zone).hour, localTime(second, zone).hour)
  assert.notEqual(localTime(first, zone).offset, localTime(second, zone).offset)
  assert.throws(() => parseLocalTime('2024-11-03T01:30', zone), RangeError)
  assert.throws(() => parseLocalTime('2024-03-10T02:30', zone), RangeError)
  assert.equal(parseLocalTime('2024-04-08T23:30', '+05:30'), instant.getTime())
})

test('the explorer clamps the supported years in local time even across UTC date boundaries', () => {
  for (const zone of ['+14:00', '-09:00', 'Asia/Kolkata']) {
    const { min, max } = timeBounds(zone)
    assert.equal(localTime(min, zone).year, 1800)
    assert.equal(localTime(min - 1000, zone).year, 1799)
    assert.equal(localTime(max, zone).year, 2199)
    assert.equal(localTime(max + 1000, zone).year, 2200)
    assert.throws(() => parseLocalTime('2200-01-01T00:00', zone), RangeError)
  }
})

test('the orbit tracks intersect their planet and camera rotation preserves 3D distances', () => {
  const planets = solarPositions(instant)
  const paths = orbitPaths(instant)
  assert.equal(paths.length, 6)
  for (const { id, points } of paths) {
    const planet = planets.find(p => p.id === id)!
    const middle = points[Math.floor(points.length / 2)]
    assert.equal(middle.x, planet.point.x)
    assert.equal(middle.y, planet.point.y)
    assert.equal(middle.z, planet.point.z)
    const rotated = project(solarScale(planet.point, true), { yaw: 1.2, tilt: 0.8, zoom: 1 })
    assert.ok(Math.abs(Math.hypot(rotated.x, rotated.y, rotated.z) - planet.distance / 10) < 1e-12)
  }
  const earth = planets.find(p => p.id === 'earth')!.point
  const moon = planets.find(p => p.id === 'moon')!.point
  const distance = Math.hypot(earth.x - moon.x, earth.y - moon.y, earth.z - moon.z)
  assert.ok(distance > 0.002 && distance < 0.003)
})

test('the local sky projects the correct hemisphere and switches from day to night at the birthplace', () => {
  const night = localSky(instant, location)
  const day = localSky(new Date('2024-04-08T06:00:00Z'), location)
  assert.ok(day.planets.find(p => p.id === 'sun')!.altitude > 75)
  assert.ok(night.planets.find(p => p.id === 'sun')!.altitude < -50)
  assert.ok(night.lines.every(path => path.every(index => night.points[index])))
  assert.ok(night.points.some(p => p.name === 'Sirius'))
  for (const point of night.points) assert.equal(Math.hypot(point.x, point.y) <= 1, point.above)
})
