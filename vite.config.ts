import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => {
  const buildTime = Date.now()
  return {
    define: { __APP_BUILD_TIME__: JSON.stringify(buildTime) },
    plugins: [react(), {
      name: 'build-metadata',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ buildTime }) })
        this.emitFile({ type: 'asset', fileName: 'LICENSE', source: readFileSync(new URL('./LICENSE', import.meta.url)) })
      },
    }],
  }
})
