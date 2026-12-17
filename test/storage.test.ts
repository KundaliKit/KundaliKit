import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import type { CustomAyanamsa } from '../src/astro/ayanamsa.ts'
import { readStoredValue, writeStoredValue } from '../src/settings/storage.ts'
import { readAppearance } from '../src/settings/appearance.ts'
import { readTimeFormat, saveTimeFormat } from '../src/settings/settings.ts'
import { readChartStyle, readCustomAyanamsas, readDateFormat, readDefaultAyanamsa, readDefaultLanguage, readDefaultPlace, readDigits, readSavedPlaces, saveChartStyle, saveCustomAyanamsas, saveDateFormat, saveDefaultAyanamsa, saveDefaultLanguage, saveDefaultPlace, saveDigits, savePlaces } from '../src/settings/settings.ts'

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
    assert.deepEqual(readAppearance(), { palette: 'saffron', mode: 'light' })
    writeStoredValue('appearance', JSON.stringify({ palette: 'sapphire', mode: 'dark' }))
    assert.deepEqual(readAppearance(), { palette: 'saffron', mode: 'dark' })
    assert.deepEqual(JSON.parse(readStoredValue('appearance')!), { palette: 'saffron', mode: 'dark' })
    writeStoredValue('appearance', JSON.stringify({ palette: 'slate', mode: 'system' }))
    assert.deepEqual(readAppearance(), { palette: 'slate', mode: 'system' })
    assert.equal(readDefaultLanguage(), 'en')
    assert.equal(readDefaultAyanamsa(), 'true-lahiri')
    for (const method of ['true-lahiri', 'raman']) {
      values.set('kundali-kit-default-ayanamsa', method)
      assert.equal(readDefaultAyanamsa(), method)
    }
    const custom: CustomAyanamsa = { id: 'custom:1', name: 'Adjusted Raman', base: 'raman', correctionArcseconds: -3723.125 }
    saveCustomAyanamsas([custom])
    saveDefaultAyanamsa(custom.id)
    assert.deepEqual(readCustomAyanamsas(), [custom])
    assert.equal(readDefaultAyanamsa(), custom.id)
    values.set('kundali-kit-default-ayanamsa', 'lahiri')
    assert.equal(readDefaultAyanamsa(), 'true-lahiri')
    assert.equal(values.get('kundali-kit-default-ayanamsa'), 'true-lahiri')
    writeStoredValue('custom-ayanamsas', JSON.stringify([{ ...custom, base: 'lahiri' }]))
    saveDefaultAyanamsa(custom.id)
    const migrated = [{ ...custom, base: 'true-lahiri' }]
    assert.deepEqual(readCustomAyanamsas(), migrated)
    assert.deepEqual(JSON.parse(readStoredValue('custom-ayanamsas')!), migrated)
    assert.equal(readDefaultAyanamsa(), custom.id)
    writeStoredValue('custom-ayanamsas', JSON.stringify([null, { ...custom, base: 'unknown' }, { ...custom, correctionArcseconds: 1_296_000 }]))
    assert.deepEqual(readCustomAyanamsas(), [])
    assert.equal(readDefaultAyanamsa(), 'true-lahiri')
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
    assert.equal(readTimeFormat(), '12h')
    saveTimeFormat('24h')
    assert.equal(readTimeFormat(), '24h')
    saveTimeFormat('12h')
    assert.equal(readTimeFormat(), '12h')
    writeStoredValue('time-format', 'invalid')
    assert.equal(readTimeFormat(), '12h')
    saveDefaultPlace('Sirsi')
    assert.equal(readDefaultPlace(), 'Sirsi')
    saveDefaultPlace('')
    assert.equal(readDefaultPlace(), '')
    saveDefaultLanguage('hi')
    assert.equal(readDefaultLanguage(), 'hi')
    values.set('kundali-kit-default-language', 'invalid')
    assert.equal(readDefaultLanguage(), 'en')

    values.clear()
    const seededPlaces = readSavedPlaces()
    assert.deepEqual(seededPlaces.map(place => place.place), ['Sirsi', 'Bengaluru'])
    const [sirsi, bengaluru] = seededPlaces
    assert.equal(sirsi.latitude, '14.623612040200598')
    assert.equal(sirsi.longitude, '74.83862591610387')
    assert.equal(readDefaultPlace(), 'Sirsi')
    savePlaces([])
    assert.deepEqual(readSavedPlaces(), [])
    assert.equal(readStoredValue('starter-places-v2-added'), '1')

    const oldSirsi = { ...sirsi, latitude: '14.623671709322005', longitude: '74.83865895878472', timeZone: 'Asia/Kolkata' }
    const customSirsi = { ...oldSirsi, latitude: '14.62' }
    for (const [stored, expected] of [
      [[oldSirsi, bengaluru], [{ ...sirsi, timeZone: oldSirsi.timeZone }, bengaluru]],
      [[customSirsi, bengaluru], [customSirsi, bengaluru]],
      [[bengaluru], [bengaluru]],
    ] as const) {
      values.clear()
      writeStoredValue('starter-places-v2-added', '1')
      writeStoredValue('places', JSON.stringify(stored))
      saveDefaultPlace('Bengaluru')
      assert.deepEqual(readSavedPlaces(), expected)
      assert.deepEqual(JSON.parse(readStoredValue('places')!), expected)
      assert.equal(readDefaultPlace(), 'Bengaluru')
    }

    values.clear()
    writeStoredValue('starter-places-v2-added', '2')
    writeStoredValue('places', '[]')
    assert.deepEqual(readSavedPlaces(), [])
    assert.equal(readStoredValue('starter-places-v2-added'), '1')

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
