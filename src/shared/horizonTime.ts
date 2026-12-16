import { Temporal } from '@js-temporal/polyfill'

export function formatHorizonTime(event: Date, timeZone: string, locale: string) {
  const exact = Temporal.Instant.fromEpochMilliseconds(event.getTime()).toZonedDateTimeISO(timeZone)
  const rounded = exact.round('minute')
  // Keep rounding from moving an event onto a different date or across a clock change.
  const wall = exact.toPlainDate().equals(rounded.toPlainDate()) && exact.offset === rounded.offset ? rounded : exact
  const local = wall.toPlainDateTime()
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' })
  const later = local.toZonedDateTime(timeZone, { disambiguation: 'later' })
  const time = local.toPlainTime().toLocaleString(locale, { timeStyle: 'short', hourCycle: 'h23' })
  return earlier.offset === later.offset ? time : `${time} (${wall.offset})`
}

export function formatHorizonTimes(events: Date[], timeZone: string, locale: string, noEvents: string) {
  if (!events.length) return noEvents
  const times = events.map(event => formatHorizonTime(event, timeZone, locale))
  return new Intl.ListFormat(locale, { type: 'unit' }).format(times)
}
