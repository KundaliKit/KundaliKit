import { Temporal } from '@js-temporal/polyfill'
import { maxBirthYear, minBirthYear } from '../astro/birth.ts'
import type { SavedPlace } from '../settings/settings.ts'
import { readStoredValue, writeStoredValue } from '../settings/storage.ts'

const placeKey = 'daily-place'

export function readDailyPlace(): SavedPlace | null {
  try {
    const place = JSON.parse(readStoredValue(placeKey) ?? 'null')
    return place && ['place', 'latitude', 'longitude', 'timeZone'].every(key => typeof place[key] === 'string') ? place : null
  } catch { return null }
}

export function saveDailyPlace(place: SavedPlace | null) {
  writeStoredValue(placeKey, JSON.stringify(place))
}

export function parseMobileDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  try {
    const date = Temporal.PlainDate.from(value)
    return date.year >= minBirthYear && date.year <= maxBirthYear ? date : null
  } catch { return null }
}

export function withBackLink(href: string, back: string) {
  return `${href}${href.includes('?') ? '&' : '?'}back=${encodeURIComponent(back || '#home')}`
}

const appRoutes = new Set(['home', 'panchang', 'calendar', 'horoscope', 'more', 'clock', 'planets',
  'panchanga-report', 'ghati', 'location', 'settings', 'calculations'])

export function backLink(hash: string, fallback: string) {
  const back = new URLSearchParams(hash.split('?')[1]).get('back')
  return back?.startsWith('#') && appRoutes.has(back.slice(1).split(/[/?]/)[0]) ? back : fallback
}

export function isAppRoute(route: string) {
  return appRoutes.has(route)
}

const mobileMedia = '(max-width: 700px)'
export const isMobileViewport = () => window.matchMedia(mobileMedia).matches
export function subscribeMobileViewport(update: () => void) {
  const media = window.matchMedia(mobileMedia)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}
