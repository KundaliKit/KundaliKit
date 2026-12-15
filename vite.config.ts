import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(() => {
  const buildTime = Date.now()
  return {
    define: { __APP_BUILD_TIME__: JSON.stringify(buildTime) },
    plugins: [react(), {
      name: 'build-version',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ buildTime }) })
      },
    }],
  }
})
