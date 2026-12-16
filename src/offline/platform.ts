export const standaloneMode = '(display-mode: standalone)'

export function isInstalled() {
  return window.matchMedia(standaloneMode).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function isAppleMobile() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
