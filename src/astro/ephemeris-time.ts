import { AstroTime, MakeTime } from 'astronomy-engine'

const secondsPerDay = 86_400
const ttMinusTai = 32.184

// Effective UTC dates and TAI–UTC in seconds from IERS Bulletin C 72.
const atomicOffsets = [
  [Date.UTC(1972, 0, 1), 10], [Date.UTC(1972, 6, 1), 11], [Date.UTC(1973, 0, 1), 12],
  [Date.UTC(1974, 0, 1), 13], [Date.UTC(1975, 0, 1), 14], [Date.UTC(1976, 0, 1), 15],
  [Date.UTC(1977, 0, 1), 16], [Date.UTC(1978, 0, 1), 17], [Date.UTC(1979, 0, 1), 18],
  [Date.UTC(1980, 0, 1), 19], [Date.UTC(1981, 6, 1), 20], [Date.UTC(1982, 6, 1), 21],
  [Date.UTC(1983, 6, 1), 22], [Date.UTC(1985, 6, 1), 23], [Date.UTC(1988, 0, 1), 24],
  [Date.UTC(1990, 0, 1), 25], [Date.UTC(1991, 0, 1), 26], [Date.UTC(1992, 6, 1), 27],
  [Date.UTC(1993, 6, 1), 28], [Date.UTC(1994, 6, 1), 29], [Date.UTC(1996, 0, 1), 30],
  [Date.UTC(1997, 6, 1), 31], [Date.UTC(1999, 0, 1), 32], [Date.UTC(2006, 0, 1), 33],
  [Date.UTC(2009, 0, 1), 34], [Date.UTC(2012, 6, 1), 35], [Date.UTC(2015, 6, 1), 36],
  [Date.UTC(2017, 0, 1), 37],
] as const

/**
 * A time whose date and UT are the civil instant and whose TT is UT plus the leap-second TT−UTC. AddDays keeps the
 * same TT−UTC, so light-time back-dating inside Astronomy Engine stays on this time scale instead of its own ΔT.
 */
class LeapSecondTime extends AstroTime {
  readonly ttMinusUt: number

  constructor(date: Date | number, ttMinusUt: number) {
    super(date)
    this.ttMinusUt = ttMinusUt
    this.tt = this.ut + ttMinusUt
  }

  AddDays(days: number): AstroTime {
    return new LeapSecondTime(this.ut + days, this.ttMinusUt)
  }
}

export function ephemerisTime(instant: Date): AstroTime {
  const offset = atomicOffsets.findLast(([effective]) => instant.getTime() >= effective)
  // For dates before the leap-second era, use Astronomy Engine's historical ΔT.
  if (!offset) return MakeTime(instant)
  // Rebuilding from TT instead would move UT and the date by the difference between this ΔT and Astronomy Engine's,
  // which grows to minutes in later centuries.
  return new LeapSecondTime(instant, (offset[1] + ttMinusTai) / secondsPerDay)
}
