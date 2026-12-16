import { Temporal } from '@js-temporal/polyfill'

const dayMilliseconds = 86_400_000

export interface CivilWindow {
  start: number
  end: number
}

export function civilDayWindows(firstDate: Temporal.PlainDate, days: number, timeZone: string): CivilWindow[][] {
  const firstMidnight = firstDate.toZonedDateTime('UTC').epochMilliseconds
  const windows = Array.from({ length: days }, (): CivilWindow[] => [])
  // A local midnight can lie on either side of its UTC date. Allow one day for the offset.
  const rangeEnd = firstMidnight + (days + 1) * dayMilliseconds
  let rangeStart = firstMidnight - dayMilliseconds
  while (rangeStart < rangeEnd) {
    const zoned = Temporal.Instant.fromEpochMilliseconds(rangeStart).toZonedDateTimeISO(timeZone)
    const nextTransition = zoned.getTimeZoneTransition('next')
    const end = Math.min(rangeEnd, nextTransition?.epochMilliseconds ?? rangeEnd)
    const offset = zoned.offsetNanoseconds / 1_000_000

    // Intersect each civil date with this constant-offset UTC window. A rollback
    // across midnight can make the same date appear in two separate windows.
    for (const [index, day] of windows.entries()) {
      const midnight = firstMidnight + index * dayMilliseconds - offset
      const windowStart = Math.max(rangeStart, midnight)
      const windowEnd = Math.min(end, midnight + dayMilliseconds)
      if (windowStart >= windowEnd) continue
      const previous = day.at(-1)
      if (previous?.end === windowStart) previous.end = windowEnd
      else day.push({ start: windowStart, end: windowEnd })
    }
    rangeStart = end
  }
  return windows
}
