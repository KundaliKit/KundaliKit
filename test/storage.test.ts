import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readStoredValue, writeStoredValue } from '../src/settings/storage.ts'
import { readAppearance } from '../src/settings/appearance.ts'
import { readChartStyle, readDateFormat, readDefaultLanguage, readDefaultPlace, readDigits, readSavedPlaces, saveChartStyle, saveDateFormat, saveDefaultLanguage, saveDefaultPlace, saveDigits, savePlaces } from '../src/settings/settings.ts'

test('reads and saves settings using the current storage keys', () => {
  const values = new Map<string, string>([['kundali-kit-places', '["saved"]']])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  } })
  try {
    assert.equal(readStoredValue('places'), '["saved"]')
    assert.equal(values.get('kundali-kit-places'), '["saved"]')
    writeStoredValue('places', '["new"]')
    assert.equal(readStoredValue('places'), '["new"]')
    writeStoredValue('appearance', JSON.stringify({ palette: 'removed-theme', mode: 'dark' }))
    assert.deepEqual(readAppearance(), { palette: 'slate', mode: 'dark' })
    assert.equal(readDefaultLanguage(), 'en')
    values.set('kundali-kit-kannada-digits', 'knda')
    assert.equal(readDigits(), 'knda')
    saveDigits('deva')
    assert.equal(readDigits(), 'deva')
    assert.equal(readDefaultPlace(), 'Sirsi')
    assert.equal(readChartStyle(), 'south')
    saveChartStyle('north')
    assert.equal(readChartStyle(), 'north')
    assert.equal(readDateFormat(), 'dmy')
    saveDateFormat('mdy')
    assert.equal(readDateFormat(), 'mdy')
    saveDefaultPlace('Sirsi')
    assert.equal(readDefaultPlace(), 'Sirsi')
    saveDefaultPlace('')
    assert.equal(readDefaultPlace(), '')
    saveDefaultLanguage('hi')
    assert.equal(readDefaultLanguage(), 'hi')
    values.set('kundali-kit-default-language', 'invalid')
    assert.equal(readDefaultLanguage(), 'en')

    values.clear()
    assert.deepEqual(readSavedPlaces().map(place => place.place), ['Sirsi', 'Bengaluru'])
    assert.equal(readDefaultPlace(), 'Sirsi')
    savePlaces([])
    assert.deepEqual(readSavedPlaces(), [])

    values.clear()
    values.set('kundali-kit-starter-places-added', '1')
    values.set('kundali-kit-places', '[]')
    values.set('kundali-kit-default-place', '')
    assert.deepEqual(readSavedPlaces().map(place => place.place), ['Sirsi', 'Bengaluru'])
    assert.equal(readDefaultPlace(), 'Sirsi')
    savePlaces([])
    saveDefaultPlace('')
    assert.deepEqual(readSavedPlaces(), [])
    assert.equal(readDefaultPlace(), '')

    values.clear()
    values.set('kundali-kit-places', JSON.stringify([{ place: 'Bangalore', latitude: '12.5', longitude: '77.5', timeZone: 'Asia/Kolkata' }]))
    saveDefaultPlace('Bangalore')
    const places = readSavedPlaces()
    assert.deepEqual(places.map(place => place.place), ['Bengaluru', 'Sirsi'])
    assert.equal(places[0].latitude, '12.5')
    assert.equal(readDefaultPlace(), 'Bengaluru')
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
