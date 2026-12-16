import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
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
    }],
  }
})
