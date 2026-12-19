import { normalizeDegrees } from './angles.ts'
import type { PlanetId } from './ephemeris.ts'

/**
 * Classical Asta (combustion) limits from the Sun, in degrees of ecliptic longitude (Brihat Parashara Hora Shastra).
 * Mercury and Venus use a narrower limit while retrograde. The Moon, Rahu and Ketu are not given an Asta state.
 */
const combustionOrbs = {
  mars: [17, 17], mercury: [14, 12], jupiter: [11, 11], venus: [10, 8], saturn: [15, 15],
} as const satisfies Partial<Record<PlanetId, readonly [direct: number, retrograde: number]>>

export function angularSeparation(first: number, second: number) {
  return Math.abs(((normalizeDegrees(first) - normalizeDegrees(second) + 540) % 360) - 180)
}

/** Whether the planet is combust (Asta), or null for bodies the rule does not apply to. */
export function isCombust(id: PlanetId, longitude: number, sunLongitude: number, retrograde: boolean) {
  const orbs = combustionOrbs[id as keyof typeof combustionOrbs]
  if (!orbs) return null
  return angularSeparation(longitude, sunLongitude) < orbs[retrograde ? 1 : 0]
}
