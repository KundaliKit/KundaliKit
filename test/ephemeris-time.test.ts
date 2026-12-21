import assert from 'node:assert/strict'
import test from 'node:test'
import { MakeTime } from 'astronomy-engine'
import { ephemerisTime } from '../src/astro/ephemeris-time.ts'

test('ephemeris time keeps the civil instant and sets TT from the leap-second table', () => {
  // TAI-UTC is 37 s from 2017, so TT-UTC is 69.184 s; Astronomy Engine's own ΔT is minutes larger by 2199.
  for (const iso of ['2026-12-21T12:00:00.000Z', '2199-06-01T00:00:00.000Z']) {
    const instant = new Date(iso)
    const time = ephemerisTime(instant)
    assert.equal(time.date.toISOString(), iso)
    assert.equal(time.ut, MakeTime(instant).ut)
    assert.ok(Math.abs((time.tt - time.ut) * 86_400 - 69.184) < 1e-4, iso)
  }
  // Before 1972 the engine's historical ΔT is used unchanged.
  const early = new Date('1950-01-01T00:00:00Z')
  assert.equal(ephemerisTime(early).tt, MakeTime(early).tt)
})
