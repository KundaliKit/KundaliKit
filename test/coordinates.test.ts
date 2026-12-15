import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { splitCoordinates } from '../src/shared/coordinates.ts'
import { readCoordinates } from '../src/astro/birth.ts'

test('parses a Google Maps coordinate pair without losing precision', () => {
  const pair = splitCoordinates(' 47.638212708788835, -122.15511980929949 ')
  assert.deepEqual(pair, { latitude: '47.638212708788835', longitude: '-122.15511980929949' })
  assert.deepEqual(readCoordinates(pair.latitude, pair.longitude), { latitude: 47.638212708788835, longitude: -122.15511980929949 })
})

test('incomplete or malformed pairs remain invalid', () => {
  for (const input of ['47.6', '47.6,', '47.6, -122, 1']) {
    const { latitude, longitude } = splitCoordinates(input)
    assert.throws(() => readCoordinates(latitude, longitude))
  }
})
