import { Temporal } from '@js-temporal/polyfill'
import { Body, Observer, SearchRiseSet } from 'astronomy-engine'
import { civilDayWindows, type CivilWindow } from './civil-days.ts'

const millisecondsPerDay = 86_400_000

function findHorizonCrossing(body: Body, observer: Observer, direction: 1 | -1, start: number, end: number) {
  if (end <= start) return null
  const event = SearchRiseSet(body, observer, direction, new Date(start), (end - start) / millisecondsPerDay)
  return event && event.date.getTime() < end ? event.date : null
}

/**
 * The engine stops its rise and set search within 0.1 s of the root, so the result depends a little on where the
 * search starts. Searching again from the local mean noon before the event gives the same instant whichever search
 * found it first, so the Panchanga card and the Vedic Clock share their apparent sunrise and sunset to the millisecond.
 */
export function settleSunEvent(observer: Observer, direction: 1 | -1, approximate: Date) {
  const noonOffset = (0.5 - observer.longitude / 360) * millisecondsPerDay
  const anchor = Math.floor((approximate.getTime() - noonOffset) / millisecondsPerDay) * millisecondsPerDay + noonOffset
  const event = SearchRiseSet(Body.Sun, observer, direction, new Date(anchor), 1)?.date
  return event && Math.abs(event.getTime() - approximate.getTime()) < 60_000 ? event : approximate
}

export function calculateRiseSet(date: string, location: { latitude: number; longitude: number; timeZone: string }) {
  const day = Temporal.PlainDate.from(date)
  const [windows] = civilDayWindows(day, 1, location.timeZone)
  const observer = new Observer(location.latitude, location.longitude, 0)
  return calculateRiseSetInWindows(windows, observer)
}

export function calculateRiseSetInWindows(windows: readonly CivilWindow[], observer: Observer) {
  function search(body: Body, direction: 1 | -1) {
    const events: Date[] = []
    for (const { start, end } of windows) {
      let cursor = start
      while (cursor < end) {
        const event = findHorizonCrossing(body, observer, direction, cursor, end)
        if (!event) break
        const settled = body === Body.Sun ? settleSunEvent(observer, direction, event) : event
        events.push(settled.getTime() >= start && settled.getTime() < end ? settled : event)
        // Advance past the engine's 0.1-second root tolerance before looking for another crossing.
        cursor = event.getTime() + 1000
      }
    }
    return events
  }

  return {
    sunrise: search(Body.Sun, 1), sunset: search(Body.Sun, -1),
    moonrise: search(Body.Moon, 1), moonset: search(Body.Moon, -1),
  }
}
