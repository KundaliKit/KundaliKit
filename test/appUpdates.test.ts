import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { canRefreshAutomatically, isNewerBuild, updateUrl } from '../src/shared/appUpdates.ts'

test('only newer, valid build manifests trigger an update', () => {
  assert.equal(isNewerBuild({ buildTime: 101 }, 100), true)
  assert.equal(isNewerBuild({ buildTime: 100 }, 100), false)
  assert.equal(isNewerBuild({ buildTime: 99 }, 100), false)
  for (const value of [null, {}, { buildTime: '101' }, { buildTime: Infinity }]) {
    assert.equal(isNewerBuild(value, 100), false)
  }
})

test('reload URLs bypass cached pages while preserving existing navigation', () => {
  const url = new URL(updateUrl('https://kundalikit.github.io/?example=1#settings', 123, 456))
  assert.equal(url.searchParams.get('example'), '1')
  assert.equal(url.searchParams.get('__kk_build'), '123')
  assert.equal(url.searchParams.get('__kk_reload'), '456')
  assert.equal(url.hash, '#settings')
})

test('does not automatically reload after user interaction or repeat an attempted update', () => {
  assert.equal(canRefreshAutomatically(false, null, 123), true)
  assert.equal(canRefreshAutomatically(true, null, 123), false)
  assert.equal(canRefreshAutomatically(false, '123', 123), false)
})
