import type { Temporal } from '@js-temporal/polyfill'
import { Body, Observer, SearchAltitude } from 'astronomy-engine'
import { civilDayWindows } from './civil-days.ts'
import { convertGhatiReading, millisecondsPerGhati, type GhatiConversion } from './ghati-time.ts'

const dayMilliseconds = 86_400_000
const crossingToleranceMilliseconds = 100
export const sunriseLookbackDays = 2

export interface SunriseLocation {
  latitude: number
  longitude: number
  timeZone: string
}

export function searchGeometricSunrise(instant: Date, observer: Observer, days: number) {
  return SearchAltitude(Body.Sun, observer, 1, instant, days, 0)?.date ?? null
}

export function calculateGhatiTiming(instant: Date, observer: Observer) {
  // Astronomy Engine solves the crossing to within 0.1 seconds. Include the
  // boundary so a search from a computed sunrise can recognize that sunrise.
  const epoch = instant.getTime()
  const boundary = new Date(epoch + crossingToleranceMilliseconds)
  const sunrise = searchGeometricSunrise(boundary, observer, -sunriseLookbackDays)
  return sunrise ? { sunrise, elapsedGhatis: Math.max(0, epoch - sunrise.getTime()) / millisecondsPerGhati } : null
}

export function geometricSunrisesOnDate(date: Temporal.PlainDate, location: SunriseLocation) {
  const [windows] = civilDayWindows(date, 1, location.timeZone)
  const observer = new Observer(location.latitude, location.longitude, 0)
  const sunrises: Date[] = []
  for (const { start, end } of windows) {
    let cursor = start
    while (cursor < end) {
      const sunrise = searchGeometricSunrise(new Date(cursor), observer, (end - cursor) / dayMilliseconds)
      if (!sunrise || sunrise.getTime() >= end) break
      sunrises.push(sunrise)
      // Advance beyond the engine's root-finding tolerance.
      cursor = sunrise.getTime() + 1000
    }
  }
  return sunrises
}

export function resolveGhatiReading(date: Temporal.PlainDate, location: SunriseLocation,
  ghati: string, vighati: string, vipala: string): Exclude<GhatiConversion, { instant: Date }>
    | { error: 'noSunrise' | 'twoSunrises' }
    | { instant: Date; sunrise: Date; nextSunrise: Date | null } {
  const [sunrise, anotherSunrise] = geometricSunrisesOnDate(date, location)
  if (!sunrise) return { error: 'noSunrise' }
  if (anotherSunrise) return { error: 'twoSunrises' }
  const observer = new Observer(location.latitude, location.longitude, 0)
  const nextSunrise = searchGeometricSunrise(new Date(sunrise.getTime() + 1000), observer, sunriseLookbackDays)
  const conversion = convertGhatiReading(sunrise, nextSunrise, ghati, vighati, vipala)
  return 'instant' in conversion ? { instant: conversion.instant, sunrise, nextSunrise } : conversion
}
