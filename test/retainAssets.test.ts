import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

test('retains only recent deployment assets without replacing new files', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'kundalikit-assets-'))
  const published = path.join(root, 'published')
  const build = path.join(root, 'build')
  try {
    mkdirSync(path.join(published, 'assets'), { recursive: true })
    mkdirSync(path.join(build, 'assets'), { recursive: true })
    const now = 2_000_000_000_000
    writeFileSync(path.join(build, 'version.json'), JSON.stringify({ buildTime: now }))
    writeFileSync(path.join(build, 'assets', 'current.js'), 'new')
    writeFileSync(path.join(published, 'assets', 'current.js'), 'old')
    writeFileSync(path.join(published, 'assets', 'recent.js'), 'recent')
    writeFileSync(path.join(published, 'assets', 'expired.js'), 'expired')
    writeFileSync(path.join(published, '.asset-history.json'), JSON.stringify([
      { buildTime: now - 1000, assets: ['recent.js', 'current.js', '../outside.js'] },
      { buildTime: now - 25 * 60 * 60 * 1000, assets: ['expired.js'] },
    ]))
    execFileSync(process.execPath, ['.github/scripts/retain-previous-assets.mjs', published, build])
    assert.equal(readFileSync(path.join(build, 'assets', 'current.js'), 'utf8'), 'new')
    assert.equal(readFileSync(path.join(build, 'assets', 'recent.js'), 'utf8'), 'recent')
    assert.equal(existsSync(path.join(build, 'assets', 'expired.js')), false)
    const history = JSON.parse(readFileSync(path.join(build, '.asset-history.json'), 'utf8'))
    assert.deepEqual(history.at(-1), { buildTime: now, assets: ['current.js'] })
  } finally {
    if (path.dirname(root) === path.resolve(tmpdir()) && path.basename(root).startsWith('kundalikit-assets-')) {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('retains existing assets when deploying the first version with asset history', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'kundalikit-assets-'))
  const published = path.join(root, 'published')
  const build = path.join(root, 'build')
  try {
    mkdirSync(path.join(published, 'assets'), { recursive: true })
    mkdirSync(path.join(build, 'assets'), { recursive: true })
    writeFileSync(path.join(published, 'assets', 'previous.js'), 'previous')
    writeFileSync(path.join(build, 'assets', 'current.js'), 'current')
    writeFileSync(path.join(build, 'version.json'), JSON.stringify({ buildTime: Date.now() }))
    execFileSync(process.execPath, ['.github/scripts/retain-previous-assets.mjs', published, build])
    assert.equal(readFileSync(path.join(build, 'assets', 'previous.js'), 'utf8'), 'previous')
  } finally {
    if (path.dirname(root) === path.resolve(tmpdir()) && path.basename(root).startsWith('kundalikit-assets-')) {
      rmSync(root, { recursive: true, force: true })
    }
  }
})
