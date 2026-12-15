declare const __APP_BUILD_TIME__: number

const buildParameter = '__kk_build'
const reloadParameter = '__kk_reload'

export function isNewerBuild(value: unknown, currentBuild: number): value is { buildTime: number } {
  if (!value || typeof value !== 'object' || !('buildTime' in value)) return false
  const buildTime = value.buildTime
  return typeof buildTime === 'number' && Number.isSafeInteger(buildTime) && buildTime > currentBuild
}

export function updateUrl(currentUrl: string, buildTime: number, nonce: number) {
  const url = new URL(currentUrl)
  url.searchParams.set(buildParameter, String(buildTime))
  url.searchParams.set(reloadParameter, String(nonce))
  return url.toString()
}

export function canRefreshAutomatically(interacted: boolean, attempted: string | null, buildTime: number) {
  return !interacted && attempted !== String(buildTime)
}

export function refreshForBuild(buildTime: number) {
  window.location.replace(updateUrl(window.location.href, buildTime, Date.now()))
}

export function monitorAppUpdates(onUpdate: (buildTime: number) => void) {
  if (!import.meta.env.PROD) return () => {}

  let interacted = false
  let stopped = false
  let checking = false
  const markInteracted = () => { interacted = true }
  const events = ['pointerdown', 'keydown', 'input', 'change'] as const
  for (const event of events) window.addEventListener(event, markInteracted, { capture: true, once: true })

  async function check() {
    if (stopped || checking) return
    checking = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    try {
      const url = new URL(`${import.meta.env.BASE_URL}version.json`, window.location.origin)
      url.searchParams.set('t', String(Date.now()))
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) return
      const data: unknown = await response.json()
      if (stopped || !isNewerBuild(data, __APP_BUILD_TIME__)) return
      const attempted = new URL(window.location.href).searchParams.get(buildParameter)
      if (canRefreshAutomatically(interacted, attempted, data.buildTime)) refreshForBuild(data.buildTime)
      else onUpdate(data.buildTime)
    } catch {
      // The app remains usable offline or while a deployment is in progress.
    } finally {
      window.clearTimeout(timeout)
      checking = false
    }
  }

  const onVisibility = () => { if (document.visibilityState === 'visible') void check() }
  void check()
  const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void check() }, 60_000)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    stopped = true
    window.clearInterval(interval)
    document.removeEventListener('visibilitychange', onVisibility)
    for (const event of events) window.removeEventListener(event, markInteracted, { capture: true })
  }
}
