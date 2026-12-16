import { Temporal } from '@js-temporal/polyfill'
import { Body, Observer, SearchRiseSet } from 'astronomy-engine'
import { civilDayWindows, type CivilWindow } from './civil-days.ts'

const millisecondsPerDay = 86_400_000

function findHorizonCrossing(body: Body, observer: Observer, direction: 1 | -1, start: number, end: number) {
  if (end <= start) return null
  const event = SearchRiseSet(body, observer, direction, new Date(start), (end - start) / millisecondsPerDay)
  return event && event.date.getTime() < end ? event.date : null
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
        events.push(event)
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
