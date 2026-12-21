import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { generateHoroscope } from '../src/astro/horoscope.ts'
import { bhavaPlacementsBySign, houseInSignCell } from '../src/report/bhavaChart.ts'
import { chartDegreeWithinSign, longitudeWithinSign, northChartHouses } from '../src/report/northChart.ts'

test('displayed degrees stay inside their sign at a rounding boundary', () => {
  assert.equal(chartDegreeWithinSign(59.999), 29.99)
  assert.equal(chartDegreeWithinSign(60), 0)
  assert.equal(chartDegreeWithinSign(62.25), 2.25)
  const twoPlaces = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  assert.equal(twoPlaces.format(longitudeWithinSign(59.996)), '59.99')
  assert.equal(twoPlaces.format(longitudeWithinSign(359.999)), '359.99')
  assert.equal(twoPlaces.format(longitudeWithinSign(60)), '60.00')
  assert.equal(twoPlaces.format(longitudeWithinSign(123.456)), '123.46')
})

test('north Indian houses start at the chart ascendant and wrap through the signs', () => {
  const houses = northChartHouses([{ id: 'ascendant', cell: 9 }, { id: 'sun', cell: 0 }, { id: 'moon', cell: 9 }])
  assert.deepEqual(houses.map(house => house.cell), [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(houses[0].placements.map(item => item.id), ['ascendant', 'moon'])
  assert.deepEqual(houses[3].placements.map(item => item.id), ['sun'])
})

test('the Bhava Chalit chart puts each house in a sign cell, the first in the Lagna sign', () => {
  const report = generateHoroscope({ date: '1990-05-17', time: '08:30', latitude: 12.9716, longitude: 77.5946, method: 'true-lahiri' })
  if (report.mode !== 'horoscope') throw new Error('expected a horoscope')
  const lagna = report.positions.find(({ id }) => id === 'ascendant')!.sign
  assert.notEqual(lagna, 0, 'a Lagna other than Mesha tells sign cells from house numbers')
  const placements = bhavaPlacementsBySign(report.bhavaChart, lagna)
  assert.equal(placements.find(({ id }) => id === 'ascendant')!.cell, lagna)
  // The North Indian chart, which labels cells with sign numbers, then has every house where the Bhava calculation put it.
  const houses = northChartHouses(placements)
  assert.deepEqual(houses.map(({ cell }) => cell), Array.from({ length: 12 }, (_, index) => (lagna + index) % 12))
  for (const { house, cell, placements: points } of houses) {
    assert.equal(houseInSignCell(cell, lagna), house)
    assert.deepEqual(points.map(({ id }) => id), report.bhavaChart.filter(item => item.cell === house - 1).map(({ id }) => id))
  }
  // The CLI field keeps house numbers.
  assert.equal(report.bhavaChart.find(({ id }) => id === 'ascendant')!.cell, 0)
})
