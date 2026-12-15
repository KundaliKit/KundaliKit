import type { AyanamsaMethod } from '../astro/ephemeris.ts'
import type { Language } from '../shared/language.ts'
import { readStoredValue, writeStoredValue } from './storage.ts'

const ayanamsaKey = 'default-ayanamsa'
export type Digits = 'latn' | 'knda' | 'deva'
export type DateFormat = 'dmy' | 'mdy'
export type ChartStyle = 'south' | 'north'

export function readChartStyle(): ChartStyle {
  return readStoredValue('chart-style') === 'north' ? 'north' : 'south'
}

export function saveChartStyle(style: ChartStyle) {
  writeStoredValue('chart-style', style)
}

export function readDateFormat(): DateFormat {
  return readStoredValue('date-format') === 'mdy' ? 'mdy' : 'dmy'
}

export function saveDateFormat(format: DateFormat) {
  writeStoredValue('date-format', format)
}

export function readDefaultLanguage(): Language {
  const language = readStoredValue('default-language')
  return language === 'kn' || language === 'hi' ? language : 'en'
}

export function saveDefaultLanguage(language: Language) {
  writeStoredValue('default-language', language)
}

export function readDefaultAyanamsa(): AyanamsaMethod {
  return readStoredValue(ayanamsaKey) === 'lahiri' ? 'lahiri' : 'raman'
}

export function saveDefaultAyanamsa(method: AyanamsaMethod) {
  writeStoredValue(ayanamsaKey, method)
}

export function readDigits(): Digits {
  const digits = readStoredValue('digits') ?? readStoredValue('kannada-digits')
  return digits === 'knda' || digits === 'deva' ? digits : 'latn'
}

export function saveDigits(digits: Digits) {
  writeStoredValue('digits', digits)
}

export interface SavedPlace {
  place: string
  latitude: string
  longitude: string
  timeZone: string
}

const placesKey = 'places'
const starterPlaces: SavedPlace[] = [
  { place: 'Sirsi', latitude: '14.623671709322005', longitude: '74.83865895878472', timeZone: '' },
  { place: 'Bengaluru', latitude: '12.980441958967242', longitude: '77.59487379755367', timeZone: '' },
]
const starterPlacesKey = 'starter-places-v2-added'

export function readSavedPlaces(): SavedPlace[] {
  try {
    const value: unknown = JSON.parse(readStoredValue(placesKey) || '[]')
    if (!Array.isArray(value)) return starterPlaces.map(place => ({ ...place }))
    let places = value.filter((item): item is SavedPlace => item && typeof item.place === 'string' &&
      typeof item.latitude === 'string' && typeof item.longitude === 'string' && typeof item.timeZone === 'string')
    if (readStoredValue(starterPlacesKey) === '1') return places
    const oldName = places.find(place => place.place.trim().toLocaleLowerCase() === 'bangalore')
    if (oldName && !places.some(place => place.place.trim().toLocaleLowerCase() === 'bengaluru')) {
      places = places.map(place => place === oldName ? { ...place, place: 'Bengaluru' } : place)
      if (readDefaultPlace() === oldName.place) saveDefaultPlace('Bengaluru')
    }
    const names = new Set(places.map(place => place.place.trim().toLocaleLowerCase()))
    const combined = [...places, ...starterPlaces.filter(place => !names.has(place.place.toLocaleLowerCase())).map(place => ({ ...place }))]
    savePlaces(combined)
    if (!readStoredValue('default-place')) saveDefaultPlace('Sirsi')
    return combined
  } catch { return starterPlaces.map(place => ({ ...place })) }
}

export function savePlaces(places: SavedPlace[]) {
  writeStoredValue(placesKey, JSON.stringify(places))
  writeStoredValue(starterPlacesKey, '1')
}

export function readDefaultPlace() {
  return readStoredValue('default-place') ?? 'Sirsi'
}

export function saveDefaultPlace(place: string) {
  writeStoredValue('default-place', place)
}
