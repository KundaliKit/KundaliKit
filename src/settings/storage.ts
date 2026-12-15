const currentPrefix = 'kundali-kit-'

export function readStoredValue(name: string): string | null {
  try {
    return localStorage.getItem(currentPrefix + name)
  } catch {
    return null
  }
}

export function writeStoredValue(name: string, value: string) {
  try {
    localStorage.setItem(currentPrefix + name, value)
  } catch {
    // The current session still uses the selected value.
  }
}
