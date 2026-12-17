import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { summarizeCalculationAccuracy } from './test/calculation-validation.ts'

const require = createRequire(import.meta.url)

export default defineConfig(() => {
  const buildTime = Date.now()
  return {
    define: {
      __APP_BUILD_TIME__: JSON.stringify(buildTime),
      __CALCULATION_ACCURACY__: JSON.stringify(summarizeCalculationAccuracy()),
    },
    plugins: [react(), {
      name: 'build-metadata',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ buildTime }) })
        this.emitFile({ type: 'asset', fileName: 'LICENSE', source: readFileSync(new URL('./LICENSE', import.meta.url)) })
        for (const font of ['noto-sans-kannada', 'noto-sans-devanagari']) {
          this.emitFile({ type: 'asset', fileName: `${font}-LICENSE.txt`, source: readFileSync(require.resolve(`@fontsource-variable/${font}/LICENSE`)) })
        }
      },
      writeBundle(options, bundle) {
        const output = resolve(options.dir ?? 'dist')
        const publicDir = resolve('public')
        const publicFiles = readdirSync(publicDir, { withFileTypes: true, recursive: true })
          .filter(entry => entry.isFile())
          .map(entry => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join('/'))
        const files = [...new Set([...Object.keys(bundle), ...publicFiles])].sort().filter(name => name !== 'version.json')
        const assets = Object.fromEntries(files.map(name => {
          const hash = createHash('sha256').update(readFileSync(join(output, name))).digest('base64')
          return [name, `sha256-${hash}`]
        }))
        writeFileSync(join(output, 'offline-assets.json'), JSON.stringify({ buildTime, assets }))
        const worker = readFileSync(new URL('./src/offline/service-worker.js', import.meta.url), 'utf8')
        writeFileSync(join(output, 'service-worker.js'), worker.replace('__APP_BUILD_TIME__', String(buildTime)))
      },
    }],
  }
})
