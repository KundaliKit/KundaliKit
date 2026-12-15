import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { chartDegreeWithinSign, northChartHouses } from '../src/report/northChart.ts'

test('displayed degrees stay inside their sign at a rounding boundary', () => {
  assert.equal(chartDegreeWithinSign(59.999), 29.99)
  assert.equal(chartDegreeWithinSign(60), 0)
  assert.equal(chartDegreeWithinSign(62.25), 2.25)
})

test('north Indian houses start at the chart ascendant and wrap through the signs', () => {
  const houses = northChartHouses([{ id: 'ascendant', cell: 9 }, { id: 'sun', cell: 0 }, { id: 'moon', cell: 9 }])
  assert.deepEqual(houses.map(house => house.cell), [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(houses[0].placements.map(item => item.id), ['ascendant', 'moon'])
  assert.deepEqual(houses[3].placements.map(item => item.id), ['sun'])
})

test('Bhava charts use house positions directly', () => {
  const houses = northChartHouses([{ id: 'ascendant', cell: 0 }, { id: 'sun', cell: 11 }], true)
  assert.equal(houses[0].placements[0].id, 'ascendant')
  assert.equal(houses[11].placements[0].id, 'sun')
})
