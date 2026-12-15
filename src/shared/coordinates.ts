export function splitCoordinates(value: string) {
  const separator = value.indexOf(',')
  return separator < 0
    ? { latitude: value.trim(), longitude: '' }
    : { latitude: value.slice(0, separator).trim(), longitude: value.slice(separator + 1).trim() }
}
