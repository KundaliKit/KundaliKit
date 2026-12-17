import { isAppleMobile, isInstalled } from '../offline/platform.ts'

declare const __APP_BUILD_TIME__: number

const minute = 60 * 1000

export function isNewerBuild(value: unknown, currentBuild: number): value is { buildTime: number } {
  if (!value || typeof value !== 'object' || !('buildTime' in value)) return false
  const buildTime = value.buildTime
  return typeof buildTime === 'number' && Number.isSafeInteger(buildTime) && buildTime > currentBuild
}

export function isUpdateCheckDue(now: number, lastCheck: number) {
  return !lastCheck || lastCheck > now || now - lastCheck >= 5 * minute
}

export interface AppAvailability {
  offline: 'preparing' | 'ready' | 'unavailable'
  update: number | null
}

export function refreshForBuild(build: number) {
  const url = new URL(location.href)
  url.searchParams.set('build', String(build))
  location.replace(url.href)
}

export function monitorAppUpdates(onState: (state: AppAvailability) => void) {
  if (!import.meta.env.PROD) return () => {}

  // Home screen apps on iOS have separate storage from the browser.
  const serviceWorker = isAppleMobile() && !isInstalled() ? undefined : navigator.serviceWorker
  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  const workerUrl = new URL('service-worker.js', base)
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let registration: ServiceWorkerRegistration | undefined
  let update: number | null = null
  let lastCheck = 0
  let checking = false

  function publish() {
    if (lifetime.signal.aborted) return
    onState({
      offline: serviceWorker?.controller ? 'ready' : registration?.installing || registration?.active ? 'preparing' : 'unavailable',
      update,
    })
  }

  function watchInstallation() {
    registration?.installing?.addEventListener('statechange', publish, options)
    publish()
  }

  async function updateWorker() {
    if (!serviceWorker) return
    if (registration) {
      await registration.update()
      return
    }
    registration = await serviceWorker.register(workerUrl, { updateViaCache: 'none' })
    registration.addEventListener('updatefound', watchInstallation, options)
    watchInstallation()
  }

  async function checkRelease(now: number) {
    const url = new URL('version.json', base)
    url.searchParams.set('t', String(now))
    const response = await fetch(url, { cache: 'no-store', signal: lifetime.signal })
    if (!response.ok) return
    const release: unknown = await response.json()
    if (isNewerBuild(release, __APP_BUILD_TIME__)) update = release.buildTime
    publish()
  }

  async function check() {
    if (checking || !navigator.onLine || document.visibilityState !== 'visible') return
    const now = Date.now()
    if (!isUpdateCheckDue(now, lastCheck)) return
    checking = true
    lastCheck = now
    await Promise.allSettled([checkRelease(now), updateWorker()])
    checking = false
  }

  serviceWorker?.addEventListener('controllerchange', publish, options)
  window.addEventListener('online', () => {
    lastCheck = 0
    void check()
  }, options)
  window.addEventListener('pageshow', check, options)
  document.addEventListener('visibilitychange', check, options)
  const timer = window.setInterval(check, minute)
  publish()
  void check()
  return () => {
    lifetime.abort()
    window.clearInterval(timer)
  }
}
