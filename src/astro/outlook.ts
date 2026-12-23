/**
 * Month-by-month outlook in three layers:
 * the birth chart (what is promised), the Vimshottari period (which chapter is running)
 * and Gochara transits (what stirs it now). Scores run from -1 (take care) to +1 (supportive).
 *
 * Each month is read from the sky at local noon on its 1st. Daily samples only time the sign
 * changes that follow, up to the next reading; they count from the next month.
 */
import { Temporal } from '@js-temporal/polyfill'
import { normalizeDegrees } from './angles.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { isCombust } from './combustion.ts'
import { calculatePratyantars } from './dasha.ts'
import { calculatePlanetPositions, siderealLuminaryLongitudes, type PlanetPosition } from './ephemeris.ts'
import {
  aspectedHouses, dignityOf, dignityValues, houseFrom, isGocharaFavourable, isMalefic, isNode, lordshipValue,
  ownedHouses, placementValue, signLords, signOfHouse, vedhaBy, type Dignity, type Graha,
} from './gochara.ts'
import type { HoroscopeReport } from './horoscope.ts'
import { rashiFrame } from './rashi.ts'

export const outlookPlanets: readonly Graha[] = ['saturn', 'jupiter', 'rahu', 'ketu', 'mars', 'sun', 'venus', 'mercury']
/** Slow planets set the tone, so they weigh more. The Moon moves too fast for a monthly view. */
export const transitWeights: Record<Graha, number> = {
  saturn: 3, jupiter: 3, rahu: 1.5, ketu: 1.5, mars: 1.5, sun: 1, venus: 1, mercury: 1, moon: 0,
}
export const layerWeights = { promise: 0.2, period: 0.45, transit: 0.35 }
export const periodLevels = ['maha', 'bhukti', 'pratyantar'] as const
export type PeriodLevel = typeof periodLevels[number]
const periodWeights: Record<PeriodLevel, number> = { maha: 0.45, bhukti: 0.35, pratyantar: 0.2 }

export const lifeAreas = ['career', 'money', 'relationships', 'health', 'home', 'learning', 'growth'] as const
export type LifeArea = typeof lifeAreas[number]
/** Houses from the Lagna (with their relevance) and natural significators of each area. */
export const areaRules: Record<LifeArea, { houses: Record<number, number>; karakas: Graha[] }> = {
  career: { houses: { 10: 1, 6: 0.5, 11: 0.4 }, karakas: ['saturn', 'sun'] },
  money: { houses: { 2: 1, 11: 1, 9: 0.3 }, karakas: ['jupiter'] },
  relationships: { houses: { 7: 1, 5: 0.3, 2: 0.3 }, karakas: ['venus'] },
  health: { houses: { 1: 1, 6: 0.7, 8: 0.7 }, karakas: ['sun', 'moon'] },
  home: { houses: { 4: 1, 2: 0.4 }, karakas: ['moon', 'mars'] },
  learning: { houses: { 5: 1, 4: 0.5, 9: 0.4 }, karakas: ['mercury', 'jupiter'] },
  growth: { houses: { 9: 1, 12: 0.7, 3: 0.3 }, karakas: ['jupiter', 'ketu'] },
}

export interface OutlookOptions {
  promise: boolean
  period: boolean
  transit: boolean
  vedha: boolean
  ashtakavarga: boolean
}
export const allLayers: OutlookOptions = { promise: true, period: true, transit: true, vedha: true, ashtakavarga: true }

export type Reason = { effect: number } & (
  | { code: 'rules'; houses: number[] }
  | { code: 'yogakaraka' }
  | { code: 'placed'; house: number }
  | { code: 'dignity'; dignity: Dignity }
  | { code: 'combust' }
  | { code: 'node'; dispositor: Graha }
  | { code: 'relation'; house: number; from: Graha; fromLevel: PeriodLevel }
  | { code: 'gochara'; house: number }
  | { code: 'vedha'; by: Graha[] }
  | { code: 'bindus'; count: number }
  | { code: 'sadeSati'; phase: 1 | 2 | 3 }
  | { code: 'shani'; house: 4 | 8 }
  | { code: 'aspects'; houses: number[] }
  | { code: 'retrograde' }
  | { code: 'kendradhipati' }
  | { code: 'areaRules' | 'areaSits' | 'areaAspects'; house: number }
  | { code: 'areaFrom'; house: number; from: number }
)

export interface NatalPlanet {
  id: Graha
  sign: number
  house: number
  /** Functional quality for this Lagna, including lordship. */
  quality: number
  /** Strength of placement and dignity alone, used to judge the houses it rules. */
  condition: number
  malefic: boolean
  owned: number[]
  reasons: Reason[]
}

/** A planet's stay in one sign between one month's reading and the next. */
export interface TransitSegment {
  start: Date
  end: Date
  sign: number
  houseFromMoon: number
  houseFromLagna: number
}

/** One planet as it stands on the 1st of the month, followed by its movements. */
export interface TransitFactor {
  id: Graha
  value: number
  sign: number
  houseFromMoon: number
  houseFromLagna: number
  reasons: Reason[]
  segments: TransitSegment[]
}

export interface PeriodFactor {
  level: PeriodLevel
  id: Graha
  /** The lord of the period above this one. */
  parent: Graha | null
  value: number
  reasons: Reason[]
  /** The same lord judged for each life area. */
  areas: Record<LifeArea, { value: number; reasons: Reason[] }>
}

export interface Score {
  total: number
  promise: number
  period: number | null
  transit: number
}

export interface OutlookMonth {
  key: string
  start: Date
  end: Date
  /** Local noon on the 1st: the moment the month is read from. */
  asOf: Date
  /** The next month's reading. Changes after `asOf` and up to here are this month's news. */
  until: Date
  overall: Score
  areas: Record<LifeArea, Score>
  transits: TransitFactor[]
  periods: PeriodFactor[]
  /** Positions on the 1st, for drawing the sky. */
  sky: { id: Graha; longitude: number; sign: number; retrograde: boolean }[]
  /** Houses from the Lagna that Saturn and Jupiter both occupy or aspect on the 1st. */
  doubleTransit: number[]
  sadeSati: 1 | 2 | 3 | null
  chandrashtama: { start: Date; end: Date }[]
}

export interface Outlook {
  months: OutlookMonth[]
  natal: Record<Graha, NatalPlanet>
  moonSign: number
  ascendantSign: number
  periods: { level: PeriodLevel; lord: Graha; start: Date; end: Date }[]
}

/** A single frame of the transit wheel. All three house counts use whole signs. */
export function transitFrame(report: HoroscopeReport, instant: Date) {
  const { rising, planets } = rashiFrame(instant, report.birth, report.input.method)
  const birthLagna = report.positions.find(point => point.id === 'ascendant')!.sign
  const birthMoon = report.positions.find(point => point.id === 'moon')!.sign
  return {
    instant, rising, birthLagna, birthMoon,
    planets: planets.map(({ id, longitude, sign, retrograde, houseFromRising }) => ({
      id, longitude, sign, retrograde,
      houseFromLagna: houseFrom(sign, birthLagna),
      houseFromMoon: houseFrom(sign, birthMoon),
      houseFromRising,
    })),
  }
}

export interface SkyDay {
  instant: Date
  positions: PlanetPosition[]
}

export interface SkyMonth {
  key: string
  start: Date
  end: Date
  /** The sky at local noon on the 1st, which the month is read from. */
  first: SkyDay
  /** Local noon on the next 1st. */
  until: Date
  /** Exact times at which a planet entered a sign between those two noons, in order. */
  ingresses: { id: Graha; at: Date; sign: number }[]
}

const signOf = (day: SkyDay, id: Graha) => Math.floor(day.positions.find(position => position.id === id)!.longitude / 30)

/** Sample the sky for the requested months and time every sign change to the minute. */
export function sampleSky(from: Temporal.PlainYearMonth, count: number, timeZone: string, method: AyanamsaSelection): SkyMonth[] {
  const instantAt = (date: Temporal.PlainDate, time?: string) =>
    new Date(date.toZonedDateTime({ timeZone, plainTime: time }).epochMilliseconds)
  const sample = (instant: Date): SkyDay => ({ instant, positions: calculatePlanetPositions(instant, method) })
  const enteredAt = (id: Graha, before: SkyDay, after: SkyDay) => {
    const sign = signOf(before, id)
    let low = before.instant.getTime()
    let high = after.instant.getTime()
    while (high - low > 60_000) {
      const middle = Math.round((low + high) / 2)
      if (signOf(sample(new Date(middle)), id) === sign) low = middle
      else high = middle
    }
    return new Date(high)
  }
  const firsts = Array.from({ length: count + 1 }, (_, offset) => from.add({ months: offset }).toPlainDate({ day: 1 }))
  const boundaries = firsts.map(first => instantAt(first))
  return firsts.slice(0, count).map((first, index) => {
    const month = from.add({ months: index })
    const steps = Array.from({ length: month.daysInMonth + 1 }, (_, day) => sample(instantAt(first.add({ days: day }), '12:00')))
    const ingresses = steps.slice(1).flatMap((after, step) => outlookPlanets
      .filter(id => signOf(steps[step], id) !== signOf(after, id))
      .map(id => ({ id, at: enteredAt(id, steps[step], after), sign: signOf(after, id) })))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
    return {
      key: month.toString(), start: boundaries[index], end: boundaries[index + 1],
      first: steps[0], until: steps.at(-1)!.instant, ingresses,
    }
  })
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value))
const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
const weightedMean = (items: { value: number; weight: number }[]) => {
  const total = items.reduce((sum, item) => sum + item.weight, 0)
  return total ? items.reduce((sum, item) => sum + item.value * item.weight, 0) / total : 0
}

export function natalPlanets(report: HoroscopeReport): Record<Graha, NatalPlanet> {
  const position = (id: string) => report.positions.find(item => item.id === id)!
  const ascendant = position('ascendant').sign
  const sun = position('sun').longitude
  const waningMoon = normalizeDegrees(position('moon').longitude - sun) > 180
  return Object.fromEntries((['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const).map(id => {
    const { sign, longitude, retrograde } = position(id)
    const house = houseFrom(sign, ascendant)
    const owned = ownedHouses(id, ascendant)
    const reasons: Reason[] = []
    // A node gives the results of the lord of the sign it occupies.
    const dispositor = isNode(id) ? signLords[sign] : null
    if (dispositor) reasons.push({ code: 'node', dispositor, effect: 0 })
    const ruled = dispositor ? ownedHouses(dispositor, ascendant) : owned
    const lordship = lordshipValue(ruled, dispositor ?? id)
    const lordshipPart = lordship.value * (dispositor ? 0.25 : 0.5)
    reasons.push({ code: 'rules', houses: ruled, effect: Math.sign(lordship.value) })
    if (lordship.yogakaraka) reasons.push({ code: 'yogakaraka', effect: 1 })
    if (lordship.kendradhipati) reasons.push({ code: 'kendradhipati', effect: -1 })
    const malefic = isMalefic(id, waningMoon)
    const placement = placementValue(house, malefic)
    reasons.push({ code: 'placed', house, effect: Math.sign(placement) })
    const dignity = dignityOf(id, sign)
    if (dignity) reasons.push({ code: 'dignity', dignity, effect: Math.sign(dignityValues[dignity]) })
    const combust = isCombust(id, longitude, sun, retrograde)
    if (combust) reasons.push({ code: 'combust', effect: -1 })
    const condition = clamp(placement + (dignity ? dignityValues[dignity] : 0) - (combust ? 0.2 : 0))
    const quality = clamp(lordshipPart + condition)
    return [id, { id, sign, house, quality, condition, malefic, owned, reasons }]
  })) as Record<Graha, NatalPlanet>
}

const conditionCodes = new Set<Reason['code']>(['placed', 'dignity', 'combust'])

/** The reasons behind a planet's condition alone (placement, dignity, combustion), leaving out the lordship that only its quality counts. */
export const conditionReasons = (planet: NatalPlanet) => planet.reasons.filter(reason => conditionCodes.has(reason.code))

// Most houses are unfavourable for the slow planets, so a hard transit counts for less than a
// helpful one. This keeps an ordinary month near the middle of the scale.
const goodTransit = 0.7
const hardTransit = -0.4
// Positions that tradition singles out as heavier.
const heavyTransits: Partial<Record<Graha, Record<number, number>>> = {
  saturn: { 1: -0.6, 2: -0.45, 4: -0.5, 8: -0.65, 12: -0.5 }, mars: { 8: -0.55 },
}

/** The houses a lord answers for. A node has none of its own and takes its sign lord's. */
const linkedHouses = (natal: Record<Graha, NatalPlanet>, lord: Graha) =>
  isNode(lord) ? natal[signLords[natal[lord].sign]].owned : natal[lord].owned

/** How one period lord bears on one life area: what it rules, occupies or aspects there. */
export function areaFit(natal: Record<Graha, NatalPlanet>, lord: Graha, area: LifeArea) {
  const planet = natal[lord]
  const aspects = aspectedHouses(lord, planet.house)
  const owned = linkedHouses(natal, lord)
  const items = Object.entries(areaRules[area].houses).map(([key, weight]) => {
    const house = Number(key)
    // For wellbeing, a period lord of the 6th or 8th, or one sitting there, is a strain.
    const harmful = area === 'health' && (house === 6 || house === 8)
    let value: number
    let reason: Reason
    if (owned.includes(house)) {
      // The Lagna lord is excused, as are the Sun and Moon for the 8th.
      const excused = owned.includes(1) || (house === 8 && (lord === 'sun' || lord === 'moon'))
      value = !harmful ? 0.5 : excused ? 0 : -0.3
      reason = { code: 'areaRules', house, effect: Math.sign(value) }
    } else if (planet.house === house) {
      value = harmful ? -0.3 : planet.malefic ? -0.2 : 0.5
      reason = { code: 'areaSits', house, effect: Math.sign(value) }
    } else if (aspects.includes(house)) {
      value = planet.malefic ? -0.2 : 0.3
      reason = { code: 'areaAspects', house, effect: Math.sign(value) }
    } else {
      const from = houseFrom(house, planet.house)
      // No link at all is neutral; only an awkward distance from the house counts against it.
      value = [6, 8, 12].includes(from) ? -0.35 : 0
      reason = { code: 'areaFrom', house, from, effect: Math.sign(value) }
    }
    return { value, weight, reason }
  })
  // A significator adds its own strength.
  const karaka = areaRules[area].karakas.includes(lord) ? planet.condition * 0.3 : 0
  return {
    value: clamp(planet.quality * 0.5 + weightedMean(items) + karaka),
    reasons: items.filter(item => item.weight >= 0.5 || item.reason.effect !== 0).map(item => item.reason),
  }
}

/** Value of one planet's transit on one day, with the reasons behind it. */
function transitOnDay(planet: Graha, day: SkyDay, moonSign: number, ascendantSign: number,
  bindus: Partial<Record<Graha, number[]>>, options: OutlookOptions) {
  const houses = Object.fromEntries(day.positions.map(({ id, longitude }) =>
    [id, houseFrom(Math.floor(longitude / 30), moonSign)])) as Record<Graha, number>
  const position = day.positions.find(({ id }) => id === planet)!
  const sign = Math.floor(position.longitude / 30)
  const house = houses[planet]
  const good = isGocharaFavourable(planet, house)
  // The Moon changes sign every two days, so its Vedha cannot speak for a month.
  const obstructors = options.vedha && good ? vedhaBy(planet, house, houses).filter(other => other !== 'moon') : []
  const count = options.ashtakavarga ? bindus[planet]?.[sign] : undefined
  const base = obstructors.length ? 0 : good ? goodTransit : heavyTransits[planet]?.[house] ?? hardTransit
  const value = clamp(base + (count === undefined ? 0 : (count - 4) * 0.1))
  return {
    value, sign, good, obstructors, count, houseFromMoon: house,
    houseFromLagna: houseFrom(sign, ascendantSign), retrograde: position.retrograde && !isNode(planet),
  }
}

function transitReasons(planet: Graha, sample: ReturnType<typeof transitOnDay>): Reason[] {
  const { houseFromMoon: house, houseFromLagna, good, count, obstructors, retrograde } = sample
  const reasons: Reason[] = [{ code: 'gochara', house, effect: good ? 1 : -1 }]
  if (obstructors.length) reasons.push({ code: 'vedha', by: obstructors, effect: -1 })
  if (count !== undefined) reasons.push({ code: 'bindus', count, effect: Math.sign(count - 4) })
  if (planet === 'saturn') {
    if (house === 12 || house === 1 || house === 2) reasons.push({ code: 'sadeSati', phase: house === 12 ? 1 : house === 1 ? 2 : 3, effect: -1 })
    if (house === 4 || house === 8) reasons.push({ code: 'shani', house, effect: -1 })
  }
  const aspects = aspectedHouses(planet, houseFromLagna)
  if (aspects.length) reasons.push({ code: 'aspects', houses: aspects, effect: 0 })
  if (retrograde) reasons.push({ code: 'retrograde', effect: 0 })
  return reasons
}

/** How strongly a planet at these houses bears on a life area, from 0 to 1. */
function relevance(area: LifeArea, planet: Graha, strong: number[], aspected: number[]) {
  const { houses, karakas } = areaRules[area]
  const direct = Math.max(0, ...strong.map(house => houses[house] ?? 0))
  const byAspect = 0.6 * Math.max(0, ...aspected.map(house => houses[house] ?? 0))
  return Math.min(1, Math.max(direct, byAspect) + (karakas.includes(planet) ? 0.4 : 0))
}

// Every planet in office colours every area a little; connected planets much more.
const baseRelevance = 0.15

/** Weight of a period lord for one life area, before its level's weight. */
function periodBearing(natal: Record<Graha, NatalPlanet>, lord: Graha, area: LifeArea) {
  const { house } = natal[lord]
  return baseRelevance + relevance(area, lord, [house, ...linkedHouses(natal, lord)], aspectedHouses(lord, house))
}

/** Weight of a transit for one life area, before its planet's weight. */
function transitBearing(planet: Graha, houseFromLagna: number, area: LifeArea) {
  return baseRelevance + relevance(area, planet, [houseFromLagna], aspectedHouses(planet, houseFromLagna))
}

export interface Driver {
  layer: 'period' | 'transit'
  id: Graha
  level?: PeriodLevel
  parent?: Graha | null
  value: number
  /** Share of this layer's weight, from 0 to 1. */
  share: number
  /** Signed push on the total score. */
  push: number
}

/** The period lords and transits behind one area's score. */
function areaDrivers(natal: Record<Graha, NatalPlanet>, month: OutlookMonth, area: LifeArea, options: OutlookOptions) {
  const active = (options.promise ? layerWeights.promise : 0)
    + (options.period && month.periods.length ? layerWeights.period : 0) + (options.transit ? layerWeights.transit : 0)
  const shares = <T extends Omit<Driver, 'share' | 'push'> & { weight: number }>(items: T[], enabled: boolean) => {
    const total = items.reduce((sum, item) => sum + item.weight, 0)
    return enabled && total ? items.map(({ weight, ...item }): Driver => {
      const share = weight / total
      return { ...item, share, push: item.value * share * layerWeights[item.layer] / active }
    }) : []
  }
  return [
    ...shares(month.periods.map(factor => ({
      layer: 'period' as const, id: factor.id, level: factor.level, parent: factor.parent, value: factor.areas[area].value,
      weight: periodWeights[factor.level] * periodBearing(natal, factor.id, area),
    })), options.period),
    ...shares(month.transits.map(factor => ({
      layer: 'transit' as const, id: factor.id, value: factor.value,
      weight: transitWeights[factor.id] * transitBearing(factor.id, factor.houseFromLagna, area),
    })), options.transit),
  ]
}

/** What drives one month, strongest first. Without an area, the average over all of them. */
export function drivers(natal: Record<Graha, NatalPlanet>, month: OutlookMonth, area?: LifeArea,
  options: OutlookOptions = allLayers): Driver[] {
  const lists = (area ? [area] : lifeAreas).map(key => areaDrivers(natal, month, key, options))
  return lists[0].map((driver, index) => {
    const same = lists.map(list => list[index])
    return { ...driver, value: mean(same.map(item => item.value)), share: mean(same.map(item => item.share)), push: mean(same.map(item => item.push)) }
  }).sort((a, b) => Math.abs(b.push) - Math.abs(a.push))
}

function combine(promise: number, period: number | null, transit: number, options: OutlookOptions): Score {
  return {
    promise, period, transit,
    total: weightedMean([
      { value: promise, weight: options.promise ? layerWeights.promise : 0 },
      { value: period ?? 0, weight: options.period && period !== null ? layerWeights.period : 0 },
      { value: transit, weight: options.transit ? layerWeights.transit : 0 },
    ]),
  }
}

export function calculateOutlook(report: HoroscopeReport, sky: SkyMonth[], options: OutlookOptions = allLayers): Outlook {
  const natal = natalPlanets(report)
  const moonSign = natal.moon.sign
  const ascendantSign = report.positions.find(({ id }) => id === 'ascendant')!.sign
  const bindus = Object.fromEntries(report.ashtakavarga.rows.map(({ planet, scores }) => [planet, scores])) as Partial<Record<Graha, number[]>>
  const rangeStart = sky[0].start.getTime()
  // Up to noon on the following 1st, so the last month's changes are complete.
  const rangeEnd = sky.at(-1)!.until.getTime()
  const overlaps = (period: { start: Date; end: Date }) => period.end.getTime() > rangeStart && period.start.getTime() < rangeEnd

  const periods: Outlook['periods'] = report.dashas.filter(overlaps).flatMap(maha => [
    { level: 'maha' as const, lord: maha.lord, start: maha.start, end: maha.end },
    ...maha.subperiods.filter(overlaps).flatMap(bhukti => [
      { level: 'bhukti' as const, lord: bhukti.lord, start: bhukti.start, end: bhukti.end },
      ...calculatePratyantars(maha.lord, bhukti).filter(overlaps)
        .map(period => ({ level: 'pratyantar' as const, ...period })),
    ]),
  ])
  const periodAt = (level: PeriodLevel, instant: Date) =>
    periods.find(period => period.level === level && period.start <= instant && instant < period.end)

  // The quality of the sign's Sarvashtakavarga total, around the average of 28.
  const signStrength = (sign: number) => clamp((report.ashtakavarga.totals[sign] - 28) / 10)
  const houseStrength = (house: number) => {
    const sign = signOfHouse(house, ascendantSign)
    const lord = natal[signLords[sign]].condition
    return options.ashtakavarga ? (lord + signStrength(sign)) / 2 : lord
  }
  const areaPromise = Object.fromEntries(lifeAreas.map(area => [area, weightedMean(
    Object.entries(areaRules[area].houses).map(([house, weight]) => ({ value: houseStrength(Number(house)), weight })),
  )])) as Record<LifeArea, number>

  const months = sky.map((month): OutlookMonth => {
    const { first, until } = month
    const transits = outlookPlanets.map((planet): TransitFactor => {
      const today = transitOnDay(planet, first, moonSign, ascendantSign, bindus, options)
      const changes = month.ingresses.filter(ingress => ingress.id === planet)
      const edges = [first.instant, ...changes.map(change => change.at), until]
      const signs = [today.sign, ...changes.map(change => change.sign)]
      return {
        id: planet, value: today.value, sign: today.sign, houseFromMoon: today.houseFromMoon,
        houseFromLagna: today.houseFromLagna, reasons: transitReasons(planet, today),
        segments: signs.map((sign, index) => ({
          start: edges[index], end: edges[index + 1], sign,
          houseFromMoon: houseFrom(sign, moonSign), houseFromLagna: houseFrom(sign, ascendantSign),
        })),
      }
    })

    // In the month of birth the periods are read from the moment of birth.
    const periodInstant = new Date(Math.max(first.instant.getTime(), report.birth.instant.getTime()))
    const periodFactors: PeriodFactor[] = []
    let parent: Graha | null = null
    let parentLevel: PeriodLevel = 'maha'
    for (const level of periodLevels) {
      const active = periodAt(level, periodInstant)
      if (!active) continue
      const lord = active.lord
      const reasons = [...natal[lord].reasons]
      let adjust = 0
      if (parent && lord !== parent) {
        // Counted from the lord above: angles, trines, 3rd and 11th help; 6th, 8th and 12th hinder.
        const house = houseFrom(natal[lord].sign, natal[parent].sign)
        const effect = [6, 8, 12].includes(house) ? -1 : [1, 3, 4, 5, 9, 10, 11].includes(house) ? 1 : 0
        reasons.push({ code: 'relation', house, from: parent, fromLevel: parentLevel, effect })
        adjust = effect < 0 ? -0.25 : effect > 0 ? 0.15 : 0
      }
      const areas = Object.fromEntries(lifeAreas.map(area => {
        const fit = areaFit(natal, lord, area)
        return [area, { value: clamp(fit.value + adjust), reasons: fit.reasons }]
      })) as PeriodFactor['areas']
      periodFactors.push({ level, id: lord, parent, reasons, value: mean(lifeAreas.map(area => areas[area].value)), areas })
      parent = lord
      parentLevel = level
    }

    const periodScore = (area: LifeArea) => periodFactors.length ? weightedMean(periodFactors.map(factor => (
      { value: factor.areas[area].value, weight: periodWeights[factor.level] * periodBearing(natal, factor.id, area) }
    ))) : null

    const transitScore = (area: LifeArea) => weightedMean(transits.map(factor => (
      { value: factor.value, weight: transitWeights[factor.id] * transitBearing(factor.id, factor.houseFromLagna, area) }
    )))

    const areas = Object.fromEntries(lifeAreas.map(area =>
      [area, combine(areaPromise[area], periodScore(area), transitScore(area), options)])) as Record<LifeArea, Score>
    // Overall is the plain average of the life areas, so the two can never tell different stories.
    const average = (pick: (score: Score) => number) => mean(lifeAreas.map(area => pick(areas[area])))
    const overall: Score = {
      promise: average(score => score.promise),
      period: periodFactors.length ? average(score => score.period!) : null,
      transit: average(score => score.transit), total: average(score => score.total),
    }

    const transit = (planet: Graha) => transits.find(factor => factor.id === planet)!
    const activated = Array.from({ length: 12 }, (_, index) => index + 1).filter(house =>
      (['saturn', 'jupiter'] as const).every(planet => {
        const occupied = transit(planet).houseFromLagna
        return occupied === house || aspectedHouses(planet, occupied).includes(house)
      }))
    const saturn = transit('saturn').houseFromMoon
    return {
      key: month.key, start: month.start, end: month.end, asOf: first.instant, until,
      overall, areas,
      transits, periods: periodFactors,
      sky: first.positions.map(({ id, longitude, retrograde }) => ({ id, longitude, retrograde, sign: Math.floor(longitude / 30) })),
      doubleTransit: activated,
      sadeSati: saturn === 12 ? 1 : saturn === 1 ? 2 : saturn === 2 ? 3 : null,
      chandrashtama: chandrashtama(moonSign, month.start, month.end, report.input.method),
    }
  })

  return { months, natal, moonSign, ascendantSign, periods }
}

/** Times the Moon spends in the 8th sign from the natal Moon, clipped to the given range. */
export function chandrashtama(moonSign: number, start: Date, end: Date, method: AyanamsaSelection) {
  const target = (moonSign + 7) % 12
  const inside = (time: number) => Math.floor(siderealLuminaryLongitudes(new Date(time), method)[1] / 30) === target
  // The Moon stays more than two days in a sign, so half-day steps cannot miss a visit.
  const step = 12 * 3_600_000
  const boundary = (before: number, after: number) => {
    const initial = inside(before)
    while (after - before > 60_000) {
      const middle = (before + after) / 2
      if (inside(middle) === initial) before = middle
      else after = middle
    }
    return new Date(after)
  }
  const spans: { start: Date; end: Date }[] = []
  let opened = inside(start.getTime()) ? start : null
  for (let time = start.getTime(); time < end.getTime(); time += step) {
    const next = Math.min(time + step, end.getTime())
    if (inside(next) === (opened !== null)) continue
    const change = boundary(time, next)
    if (opened) spans.push({ start: opened, end: change })
    opened = opened ? null : change
  }
  if (opened) spans.push({ start: opened, end })
  return spans
}
