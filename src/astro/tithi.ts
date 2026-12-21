import { lunarElongation } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'

export const degreesPerTithi = 12
const scanStep = 6 * 60 * 60 * 1000
export const phaseLookahead = 36 * 60 * 60 * 1000

export interface TithiChange {
  instant: Date
  tithi: number
}

export interface TithiInterval {
  tithi: number
  start: Date
  end: Date
}

function tithiAt(epochMilliseconds: number) {
  return Math.floor(lunarElongation(ephemerisTime(new Date(epochMilliseconds))) / degreesPerTithi)
}

export function karanaFromHalfTithi(halfTithi: number) {
  return halfTithi === 0 ? 0 : halfTithi >= 57 ? halfTithi - 49 : (halfTithi - 1) % 7 + 1
}

/** Locate each crossing in the half-open UTC interval [start, end). */
export function findPhaseChanges(start: number, end: number, phaseAt: (epoch: number) => number, step = scanStep) {
  const changes: { instant: Date; phase: number }[] = []
  // The step must be short enough to cross at most one boundary of the sampled phase.
  let previous = start - 1
  let before = phaseAt(previous)
  while (previous < end - 1) {
    const next = Math.min(previous + step, end - 1)
    const after = phaseAt(next)
    if (before !== after) {
      let lo = previous
      let hi = next
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        if (phaseAt(mid) === before) lo = mid
        else hi = mid
      }
      changes.push({ instant: new Date(hi), phase: after })
    }
    previous = next
    before = after
  }
  return changes
}

export function findTithiChanges(start: number, end: number): TithiChange[] {
  return findPhaseChanges(start, end, tithiAt).map(({ instant, phase }) => ({ instant, tithi: phase }))
}

/**
 * Every change since sunrise up to birth, so that no value in between is skipped. When the sunrise value still holds
 * at birth, its end. `change` is the latest of these.
 */
export function birthPhaseChanges(events: ReturnType<typeof findPhaseChanges>, birth: number, valueOf: (phase: number) => number) {
  const past = events.filter(({ instant }) => instant.getTime() <= birth)
  const changes = (past.length > 0 ? past : events.slice(0, 1)).map(({ instant, phase }) => ({ instant, value: valueOf(phase) }))
  return { change: changes.at(-1) ?? null, changes }
}

export function calculateBirthPhaseTiming(instant: Date, sunrise: Date | null) {
  const birth = instant.getTime()
  const sunriseEpoch = sunrise?.getTime()
  const halfTithiAt = (epoch: number) => Math.floor(lunarElongation(ephemerisTime(new Date(epoch))) / (degreesPerTithi / 2))
  const sunriseHalfTithi = sunriseEpoch === undefined ? null : halfTithiAt(sunriseEpoch)
  const changes = findPhaseChanges(Math.min(sunriseEpoch ?? birth, birth) + 1, birth + phaseLookahead, halfTithiAt)

  const toTithi = (halfTithi: number) => Math.floor(halfTithi / 2)
  return {
    tithi: {
      atSunrise: sunriseHalfTithi === null ? null : toTithi(sunriseHalfTithi),
      ...birthPhaseChanges(changes.filter(({ phase }) => phase % 2 === 0), birth, toTithi),
    },
    karana: {
      atSunrise: sunriseHalfTithi === null ? null : karanaFromHalfTithi(sunriseHalfTithi),
      ...birthPhaseChanges(changes, birth, karanaFromHalfTithi),
    },
  }
}

export function calculateTithiIntervals(start: number, end: number): TithiInterval[] {
  if (start >= end) return []
  const intervals: TithiInterval[] = []
  let from = new Date(start)
  let tithi = tithiAt(start)
  // A crossing exactly at the start is already represented by tithiAt(start).
  for (const change of findTithiChanges(start + 1, end)) {
    intervals.push({ tithi, start: from, end: change.instant })
    from = change.instant
    tithi = change.tithi
  }
  intervals.push({ tithi, start: from, end: new Date(end) })
  return intervals
}
