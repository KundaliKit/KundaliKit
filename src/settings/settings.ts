import { defaultAyanamsaMethod, isAyanamsaMethod, type CustomAyanamsa } from '../astro/ayanamsa.ts'
import type { Language } from '../shared/language.ts'
import { readStoredValue, writeStoredValue } from './storage.ts'

const ayanamsaKey = 'default-ayanamsa'
const customsKey = 'custom-ayanamsas'
const legacyAyanamsa = 'lahiri'
export type Digits = 'latn' | 'knda' | 'deva'
export type DateFormat = 'dmy' | 'mdy'
export type TimeFormat = '12h' | '24h'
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

export function readTimeFormat(): TimeFormat {
  return readStoredValue('time-format') === '24h' ? '24h' : '12h'
}

export function saveTimeFormat(format: TimeFormat) {
  writeStoredValue('time-format', format)
}

export function readDefaultLanguage(): Language {
  const language = readStoredValue('default-language')
  return language === 'kn' || language === 'hi' ? language : 'en'
}

export function saveDefaultLanguage(language: Language) {
  writeStoredValue('default-language', language)
}

export function readCustomAyanamsas(): CustomAyanamsa[] {
  try {
    const stored: unknown = JSON.parse(readStoredValue(customsKey) ?? '[]')
    if (!Array.isArray(stored)) return []
    const ids = new Set<string>()
    let migrated = false
    const customs = stored.flatMap((item): CustomAyanamsa[] => {
      const base = item?.base === legacyAyanamsa ? defaultAyanamsaMethod : item?.base
      if (!item || typeof item.id !== 'string' || !item.id.startsWith('custom:') ||
        typeof item.name !== 'string' || !item.name.trim() || !isAyanamsaMethod(base) ||
        !Number.isFinite(item.correctionArcseconds) || Math.abs(item.correctionArcseconds) >= 360 * 3600 ||
        ids.has(item.id)) return []
      ids.add(item.id)
      if (base !== item.base) migrated = true
      return [{ id: item.id, name: item.name, base, correctionArcseconds: item.correctionArcseconds }]
    })
    if (migrated) saveCustomAyanamsas(customs)
    return customs
  } catch { return [] }
}

export function saveCustomAyanamsas(customs: readonly CustomAyanamsa[]) {
  writeStoredValue(customsKey, JSON.stringify(customs))
}

export function readDefaultAyanamsa(customs = readCustomAyanamsas()) {
  const stored = readStoredValue(ayanamsaKey)
  if (stored === legacyAyanamsa) {
    saveDefaultAyanamsa(defaultAyanamsaMethod)
    return defaultAyanamsaMethod
  }
  return isAyanamsaMethod(stored) || (stored && customs.some(custom => custom.id === stored)) ? stored : defaultAyanamsaMethod
}

export function saveDefaultAyanamsa(method: string) {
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
const sirsi: SavedPlace = { place: 'Sirsi', latitude: '14.623612040200598', longitude: '74.83862591610387', timeZone: '' }
const starterPlaces: SavedPlace[] = [
  sirsi,
  { place: 'Bengaluru', latitude: '12.980441958967242', longitude: '77.59487379755367', timeZone: '' },
]
const starterPlacesKey = 'starter-places-v2-added'
const sirsiCoordinatesKey = 'sirsi-coordinates-updated'

export function readSavedPlaces(): SavedPlace[] {
  try {
    const value: unknown = JSON.parse(readStoredValue(placesKey) || '[]')
    if (!Array.isArray(value)) return starterPlaces.map(place => ({ ...place }))
    let places = value.filter((item): item is SavedPlace => item && typeof item.place === 'string' &&
      typeof item.latitude === 'string' && typeof item.longitude === 'string' && typeof item.timeZone === 'string')
    const version = readStoredValue(starterPlacesKey)
    const alreadySeeded = version === '1' || version === '2'
    if (version === '1' && readStoredValue(sirsiCoordinatesKey) === '1') return places
    places = places.map(place =>
      place.place === sirsi.place && place.latitude === '14.623671709322005' && place.longitude === '74.83865895878472'
        ? { ...place, latitude: sirsi.latitude, longitude: sirsi.longitude }
        : place)
    if (alreadySeeded) {
      savePlaces(places)
      return places
    }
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
  writeStoredValue(sirsiCoordinatesKey, '1')
}

export function readDefaultPlace() {
  return readStoredValue('default-place') ?? 'Sirsi'
}

export function saveDefaultPlace(place: string) {
  writeStoredValue('default-place', place)
}
