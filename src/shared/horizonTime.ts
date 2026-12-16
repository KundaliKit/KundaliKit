import { Temporal } from '@js-temporal/polyfill'
import type { TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from './clockTime.ts'

export function formatHorizonTime(event: Date, timeZone: string, locale: string, timeFormat: TimeFormat) {
  const exact = Temporal.Instant.fromEpochMilliseconds(event.getTime()).toZonedDateTimeISO(timeZone)
  const rounded = exact.round('minute')
  // Keep rounding from moving an event onto a different date or across a clock change.
  const wall = exact.toPlainDate().equals(rounded.toPlainDate()) && exact.offset === rounded.offset ? rounded : exact
  const local = wall.toPlainDateTime()
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' })
  const later = local.toZonedDateTime(timeZone, { disambiguation: 'later' })
  const time = formatClockTime(local.toPlainTime(), locale, timeFormat)
  return earlier.offset === later.offset ? time : `${time} (${wall.offset})`
}

export function formatHorizonTimes(events: Date[], timeZone: string, locale: string, timeFormat: TimeFormat, noEvents: string) {
  if (!events.length) return noEvents
  const times = events.map(event => formatHorizonTime(event, timeZone, locale, timeFormat))
  return new Intl.ListFormat(locale, { type: 'unit' }).format(times)
}
