import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { isAyanamsaCorrection, isAyanamsaMethod, type AyanamsaMethod } from '../astro/ayanamsa.ts'
import { readCoordinates, resolveTimeZone } from '../astro/birth.ts'
import { languages, type Language } from '../shared/language.ts'

interface ProfilePlace {
  place: string
  latitude: string | number
  longitude: string | number
  timeZone?: string
}

export interface CliProfile {
  schemaVersion: 1
  language?: Language
  ayanamsa?: AyanamsaMethod
  correctionArcseconds?: number
  defaultPlace?: string
  places: ProfilePlace[]
}

const messages = {
  en: {
    json: 'Enter a UTF-8 JSON profile.',
    field: 'Invalid profile field',
    place: 'No saved place matches',
    coordinates: 'The profile has no default place. Use --saved-place or supply --lat and --lon.',
  },
  kn: {
    json: 'UTF-8 JSON ಪ್ರೊಫೈಲ್ ಅನ್ನು ನಮೂದಿಸಿ.',
    field: 'ಅಮಾನ್ಯ ಪ್ರೊಫೈಲ್ ಕ್ಷೇತ್ರ',
    place: 'ಹೊಂದುವ ಉಳಿಸಿದ ಸ್ಥಳವಿಲ್ಲ',
    coordinates: 'ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಪೂರ್ವನಿಯೋಜಿತ ಸ್ಥಳವಿಲ್ಲ. --saved-place ಬಳಸಿ ಅಥವಾ --lat ಮತ್ತು --lon ನೀಡಿ.',
  },
  hi: {
    json: 'UTF-8 JSON प्रोफ़ाइल दें।',
    field: 'प्रोफ़ाइल का अमान्य फ़ील्ड',
    place: 'इस नाम से कोई सहेजा गया स्थान नहीं है',
    coordinates: 'प्रोफ़ाइल में कोई डिफ़ॉल्ट स्थान नहीं है। --saved-place का उपयोग करें या --lat और --lon दें।',
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function parseProfile(source: string, language: Language): CliProfile {
  const words = messages[language]
  function invalid(field: string): never {
    throw new Error(`${words.field} ${field}`)
  }
  let value: unknown
  try {
    value = JSON.parse(source.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error(words.json)
  }
  if (!isRecord(value)) invalid('profile')
  for (const key of Object.keys(value)) {
    if (!['schemaVersion', 'language', 'ayanamsa', 'correctionArcseconds', 'defaultPlace', 'places'].includes(key)) invalid(key)
  }
  if (value.schemaVersion !== 1) invalid('schemaVersion')
  const savedLanguage = languages.find(([id]) => id === value.language)?.[0]
  if (value.language !== undefined && !savedLanguage) invalid('language')
  const { ayanamsa, correctionArcseconds, defaultPlace } = value
  if (ayanamsa !== undefined && !isAyanamsaMethod(ayanamsa)) invalid('ayanamsa')
  if (correctionArcseconds !== undefined && !isAyanamsaCorrection(correctionArcseconds)) invalid('correctionArcseconds')
  if (!Array.isArray(value.places)) invalid('places')
  const names = new Set<string>()
  const places = value.places.map((entry: unknown, index): ProfilePlace => {
    const field = `places[${index}]`
    if (!isRecord(entry)) invalid(field)
    for (const key of Object.keys(entry)) {
      if (!['place', 'latitude', 'longitude', 'timeZone'].includes(key)) invalid(`${field}.${key}`)
    }
    const { place, latitude, longitude, timeZone } = entry
    if (typeof place !== 'string' || !place.trim() || names.has(place.trim())) invalid(`${field}.place`)
    if (typeof latitude !== 'number' && typeof latitude !== 'string') invalid(`${field}.latitude`)
    if (typeof longitude !== 'number' && typeof longitude !== 'string') invalid(`${field}.longitude`)
    if (timeZone !== undefined && typeof timeZone !== 'string') invalid(`${field}.timeZone`)
    let point
    try {
      point = readCoordinates(latitude, longitude)
    } catch {
      invalid(`${field}.latitude/longitude`)
    }
    if (timeZone?.trim()) {
      try {
        resolveTimeZone(point, timeZone)
      } catch {
        invalid(`${field}.timeZone`)
      }
    }
    const name = place.trim()
    names.add(name)
    return { place: name, latitude, longitude, timeZone }
  })
  if (defaultPlace !== undefined && (typeof defaultPlace !== 'string' || !names.has(defaultPlace.trim()))) invalid('defaultPlace')
  return { schemaVersion: 1, language: savedLanguage, ayanamsa, correctionArcseconds, defaultPlace: defaultPlace?.trim(), places }
}

export async function readProfile(path: string, language: Language) {
  return parseProfile(await readFile(path, 'utf8'), language)
}

export async function writeProfile(path: string, source: string, language: Language) {
  const profile = parseProfile(source === '-' ? await text(process.stdin) : await readFile(source, 'utf8'), language)
  const target = resolve(path)
  const parent = dirname(target)
  await mkdir(parent, { recursive: true })
  const temporary = join(parent, `.kundali-profile-${randomUUID()}.tmp`)
  const file = await open(temporary, 'wx', 0o600)
  try {
    try {
      await file.writeFile(`${JSON.stringify(profile, null, 2)}\n`)
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(temporary, target)
  } finally {
    await rm(temporary, { force: true })
  }
  return profile
}

export function selectPlace(profile: CliProfile, name: string | undefined, language: Language) {
  const key = name?.trim() ?? profile.defaultPlace
  const words = messages[language]
  if (key === undefined) throw new Error(words.coordinates)
  const place = profile.places.find(entry => entry.place === key)
  if (!place) throw new Error(`${words.place} ${JSON.stringify(key)}`)
  return place
}
