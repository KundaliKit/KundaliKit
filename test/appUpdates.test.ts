import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { isNewerBuild, isUpdateCheckDue } from '../src/shared/appUpdates.ts'

test('only newer, valid build manifests trigger an update', () => {
  assert.equal(isNewerBuild({ buildTime: 101 }, 100), true)
  assert.equal(isNewerBuild({ buildTime: 100 }, 100), false)
  assert.equal(isNewerBuild({ buildTime: 99 }, 100), false)
  for (const value of [null, {}, { buildTime: '101' }, { buildTime: Infinity }]) {
    assert.equal(isNewerBuild(value, 100), false)
  }
})

test('checks for updates at most once per 24 hours while tolerating clock changes', () => {
  const lastCheck = 2_000_000_000_000
  const day = 24 * 60 * 60 * 1000
  assert.equal(isUpdateCheckDue(lastCheck, 0), true)
  assert.equal(isUpdateCheckDue(lastCheck, lastCheck), false)
  assert.equal(isUpdateCheckDue(lastCheck + day - 1, lastCheck), false)
  assert.equal(isUpdateCheckDue(lastCheck + day, lastCheck), true)
  assert.equal(isUpdateCheckDue(lastCheck - 1, lastCheck), true)
})
