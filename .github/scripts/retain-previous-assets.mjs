import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'

const [published, build] = process.argv.slice(2)
if (!published || !build) throw new Error('Expected published and build directories')

const outputAssets = path.join(build, 'assets')
const publishedAssets = path.join(published, 'assets')
const manifestName = '.asset-history.json'
const { buildTime } = JSON.parse(await readFile(path.join(build, 'version.json'), 'utf8'))
if (!Number.isSafeInteger(buildTime)) throw new Error('Missing build time')

const currentAssets = await readdir(outputAssets)
let history
try {
  history = JSON.parse(await readFile(path.join(published, manifestName), 'utf8'))
  if (!Array.isArray(history)) throw new Error('Invalid asset history')
} catch {
  try {
    history = [{ buildTime, assets: await readdir(publishedAssets) }]
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    history = []
  }
}

const retained = history.filter(entry => entry && Number.isSafeInteger(entry.buildTime) &&
  entry.buildTime >= buildTime - 24 * 60 * 60 * 1000 && Array.isArray(entry.assets))
await mkdir(outputAssets, { recursive: true })
for (const entry of retained) {
  for (const name of entry.assets) {
    if (typeof name !== 'string' || !name || name === '.' || name === '..' || name !== path.basename(name)) continue
    try {
      await copyFile(path.join(publishedAssets, name), path.join(outputAssets, name), constants.COPYFILE_EXCL)
    } catch (error) {
      if (error.code !== 'EEXIST' && error.code !== 'ENOENT') throw error
    }
  }
}
await writeFile(path.join(build, manifestName), JSON.stringify([...retained, { buildTime, assets: currentAssets }]))
