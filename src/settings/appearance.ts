import { readStoredValue, writeStoredValue } from './storage.ts'

export const palettes = ['saffron', 'slate'] as const
export const colorModes = ['system', 'light', 'dark'] as const

export interface Appearance {
  palette: (typeof palettes)[number]
  mode: (typeof colorModes)[number]
}

const storageKey = 'appearance'
const defaults: Appearance = { palette: 'saffron', mode: 'light' }

export function readAppearance(): Appearance {
  try {
    const saved: Partial<Record<keyof Appearance, unknown>> | null = JSON.parse(readStoredValue(storageKey) ?? 'null')
    const appearance = {
      palette: palettes.find((palette) => palette === saved?.palette) ?? defaults.palette,
      mode: colorModes.find((mode) => mode === saved?.mode) ?? defaults.mode,
    }
    if (saved?.palette === 'sapphire') writeStoredValue(storageKey, JSON.stringify(appearance))
    return appearance
  } catch {
    return defaults
  }
}

export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement
  root.dataset.palette = appearance.palette
  root.dataset.mode = appearance.mode
  const styles = getComputedStyle(root)
  for (const systemMode of ['light', 'dark'] as const) {
    const mode = appearance.mode === 'system' ? systemMode : appearance.mode
    const color = styles.getPropertyValue(`--canvas-${mode}`).trim()
    const meta = document.querySelector<HTMLMetaElement>(`meta[name="theme-color"][media="(prefers-color-scheme: ${systemMode})"]`)
    if (meta && color) meta.content = color
  }
}

export function saveAppearance(appearance: Appearance) {
  applyAppearance(appearance)
  writeStoredValue(storageKey, JSON.stringify(appearance))
}
