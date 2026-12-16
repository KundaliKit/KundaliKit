import { lunarElongation } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'

export const degreesPerTithi = 12
const scanStep = 6 * 60 * 60 * 1000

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

/** Locate each crossing in the half-open UTC interval [start, end). */
export function findTithiChanges(start: number, end: number): TithiChange[] {
  const changes: TithiChange[] = []
  // In six hours the Moon gains much less than 12° on the Sun, so each step can cross at most one boundary.
  let previous = start - 1
  let before = tithiAt(previous)
  while (previous < end - 1) {
    const next = Math.min(previous + scanStep, end - 1)
    const after = tithiAt(next)
    if (before !== after) {
      let lo = previous
      let hi = next
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        if (tithiAt(mid) === before) lo = mid
        else hi = mid
      }
      changes.push({ instant: new Date(hi), tithi: after })
    }
    previous = next
    before = after
  }
  return changes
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
