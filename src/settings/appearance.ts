import { readStoredValue, writeStoredValue } from './storage.ts'

export const palettes = ['slate', 'sapphire'] as const
export const colorModes = ['system', 'light', 'dark'] as const

export interface Appearance {
  palette: (typeof palettes)[number]
  mode: (typeof colorModes)[number]
}

const storageKey = 'appearance'
const defaults: Appearance = { palette: 'slate', mode: 'system' }

export function readAppearance(): Appearance {
  try {
    const saved: Partial<Appearance> | null = JSON.parse(readStoredValue(storageKey) ?? 'null')
    return {
      palette: palettes.find((palette) => palette === saved?.palette) ?? defaults.palette,
      mode: colorModes.find((mode) => mode === saved?.mode) ?? defaults.mode,
    }
  } catch {
    return defaults
  }
}

export function applyAppearance(appearance: Appearance) {
  document.documentElement.dataset.palette = appearance.palette
  document.documentElement.dataset.mode = appearance.mode
}

export function saveAppearance(appearance: Appearance) {
  applyAppearance(appearance)
  writeStoredValue(storageKey, JSON.stringify(appearance))
}
