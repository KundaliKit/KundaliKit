/**
 * Classical rule tables used by the monthly outlook. Houses are whole signs counted from 1.
 *
 * Sources (verify against your own edition before relying on a reading):
 * - Transit houses and Vedha: Phaladeepika (Mantreswara), chapter 26, slokas 2–8.
 * - Which lordships help or harm, natural friendships and aspects: Brihat Parashara Hora Shastra.
 * Every number here (including the placement and dignity points) is a choice of this app.
 */
import type { PlanetId } from './ephemeris.ts'

export type Graha = PlanetId
type Sevenfold = Exclude<Graha, 'rahu' | 'ketu'>

/** Favourable house from the natal Moon → house that obstructs it (Vedha) when occupied. */
export const gocharaRules: Record<Sevenfold, Readonly<Record<number, number>>> = {
  sun: { 3: 9, 6: 12, 10: 4, 11: 5 },
  moon: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
  mars: { 3: 12, 6: 9, 11: 5 },
  mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
  jupiter: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 3, 12: 6 },
  saturn: { 3: 12, 6: 9, 11: 5 },
}
// Sloka 2 treats Rahu and Ketu like the Sun. No Vedha is applied to them.
const nodeHouses = Object.keys(gocharaRules.sun).map(Number)
// Parent and child do not obstruct each other.
const vedhaExempt: Partial<Record<Graha, Graha>> = { sun: 'saturn', saturn: 'sun', moon: 'mercury', mercury: 'moon' }

export const isNode = (planet: Graha): planet is 'rahu' | 'ketu' => planet === 'rahu' || planet === 'ketu'

export function houseFrom(sign: number, reference: number) {
  return (sign - reference + 12) % 12 + 1
}

export function signOfHouse(house: number, reference: number) {
  return (reference + house - 1) % 12
}

export function isGocharaFavourable(planet: Graha, house: number) {
  return isNode(planet) ? nodeHouses.includes(house) : Object.hasOwn(gocharaRules[planet], house)
}

/** Planets that currently obstruct a favourable transit, given every planet's house from the Moon. */
export function vedhaBy(planet: Graha, house: number, houses: Readonly<Record<Graha, number>>): Graha[] {
  if (isNode(planet)) return []
  const obstruction = gocharaRules[planet][house]
  if (!obstruction) return []
  return (Object.keys(gocharaRules) as Sevenfold[])
    .filter(other => other !== planet && other !== vedhaExempt[planet] && houses[other] === obstruction)
}

export const signLords: readonly Sevenfold[] = [
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
]

const exaltation: Record<Sevenfold, number> = { sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6 }

const friends: Record<Sevenfold, { friends: Graha[]; enemies: Graha[] }> = {
  sun: { friends: ['moon', 'mars', 'jupiter'], enemies: ['venus', 'saturn'] },
  moon: { friends: ['sun', 'mercury'], enemies: [] },
  mars: { friends: ['sun', 'moon', 'jupiter'], enemies: ['mercury'] },
  mercury: { friends: ['sun', 'venus'], enemies: ['moon'] },
  jupiter: { friends: ['sun', 'moon', 'mars'], enemies: ['mercury', 'venus'] },
  venus: { friends: ['mercury', 'saturn'], enemies: ['sun', 'moon'] },
  saturn: { friends: ['mercury', 'venus'], enemies: ['sun', 'moon', 'mars'] },
}

export type Dignity = 'exalted' | 'own' | 'friend' | 'neutral' | 'enemy' | 'debilitated'

export function dignityOf(planet: Graha, sign: number): Dignity | null {
  if (isNode(planet)) return null
  if (sign === exaltation[planet]) return 'exalted'
  if (sign === (exaltation[planet] + 6) % 12) return 'debilitated'
  const lord = signLords[sign]
  if (lord === planet) return 'own'
  if (friends[planet].friends.includes(lord)) return 'friend'
  return friends[planet].enemies.includes(lord) ? 'enemy' : 'neutral'
}

/** Houses aspected (Graha Drishti), counted from the planet's own house. Node aspects are disputed and omitted. */
export function aspectedHouses(planet: Graha, house: number) {
  if (isNode(planet)) return []
  const counts = planet === 'mars' ? [4, 7, 8] : planet === 'jupiter' ? [5, 7, 9]
    : planet === 'saturn' ? [3, 7, 10] : [7]
  return counts.map(count => (house + count - 2) % 12 + 1)
}

export function ownedHouses(planet: Graha, ascendantSign: number) {
  return signLords.flatMap((lord, sign) => lord === planet ? [houseFrom(sign, ascendantSign)] : [])
    .sort((a, b) => a - b)
}

// Functional value of ruling each house (BPHS, chapter on Yogakarakas), from the 1st to the 12th.
// The 3rd, 6th and 11th lords are malefic in rising order; the 4th, 7th and 10th rise in strength.
const lordshipValues = [0.6, 0, -0.2, 0.05, 0.6, -0.3, 0.1, -0.5, 0.7, 0.15, -0.4, -0.1]
const angles = [4, 7, 10]

export function lordshipValue(houses: number[], planet: Graha) {
  // The 8th lordship is excused for the Sun and Moon, and when the same planet also rules the Lagna.
  const excused = planet === 'sun' || planet === 'moon' || houses.includes(1)
  // Kendradhipati: a natural benefic ruling only angles loses its beneficence.
  const kendradhipati = (planet === 'jupiter' || planet === 'venus') &&
    houses.some(house => angles.includes(house)) && !houses.some(house => [1, 5, 9].includes(house))
  const values = houses.map(house => house === 8 && excused ? 0
    : kendradhipati && angles.includes(house) ? -0.1 : lordshipValues[house - 1])
  const yogakaraka = houses.some(house => angles.includes(house)) && houses.some(house => house === 5 || house === 9)
  return { value: values.reduce((sum, value) => sum + value, 0) + (yogakaraka ? 0.4 : 0), yogakaraka, kendradhipati }
}

const placementValues = [0.3, 0.2, 0, 0.3, 0.3, -0.2, 0.3, -0.4, 0.3, 0.3, 0.2, -0.3]
/** Natural malefics. The Moon joins them while waning. */
export function isMalefic(planet: Graha, waningMoon: boolean) {
  return ['sun', 'mars', 'saturn', 'rahu', 'ketu'].includes(planet) || (planet === 'moon' && waningMoon)
}

export function placementValue(house: number, malefic: boolean) {
  // Malefics do well in the Upachaya houses 3 and 6.
  if (malefic && (house === 3 || house === 6)) return 0.25
  return placementValues[house - 1]
}

export const dignityValues: Record<Dignity, number> = {
  exalted: 0.4, own: 0.3, friend: 0.1, neutral: 0, enemy: -0.15, debilitated: -0.4,
}
