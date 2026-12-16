import { readStoredValue, writeStoredValue } from '../settings/storage.ts'
import { isAppleMobile, isInstalled } from '../offline/platform.ts'

declare const __APP_BUILD_TIME__: number

const checkKey = 'offline-update-check'
const day = 24 * 60 * 60 * 1000

export function isNewerBuild(value: unknown, currentBuild: number): value is { buildTime: number } {
  if (!value || typeof value !== 'object' || !('buildTime' in value)) return false
  const buildTime = value.buildTime
  return typeof buildTime === 'number' && Number.isSafeInteger(buildTime) && buildTime > currentBuild
}

export function isUpdateCheckDue(now: number, lastCheck: number) {
  return !lastCheck || lastCheck > now || now - lastCheck >= day
}

export interface AppAvailability {
  offline: 'preparing' | 'ready' | 'unavailable'
  update: ServiceWorker | null
}

function workerBuild(worker: ServiceWorker | null | undefined) {
  return worker ? Number(new URL(worker.scriptURL).searchParams.get('build')) || 0 : 0
}

export function refreshForBuild(worker: ServiceWorker) {
  const serviceWorker = navigator.serviceWorker
  const reload = () => {
    if (workerBuild(serviceWorker.controller) < workerBuild(worker)) return
    serviceWorker.removeEventListener('controllerchange', reload)
    location.reload()
  }
  if (workerBuild(serviceWorker.controller) >= workerBuild(worker)) {
    reload()
  } else {
    serviceWorker.addEventListener('controllerchange', reload)
    worker.postMessage('activate-update')
  }
}

export function monitorAppUpdates(onState: (state: AppAvailability) => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return () => {}
  // Home screen apps on iOS have separate storage from the browser.
  if (isAppleMobile() && !isInstalled()) return () => {}

  const serviceWorker = navigator.serviceWorker
  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let registration: ServiceWorkerRegistration | undefined
  let lastCheck = 0
  let checking = false

  function publish() {
    if (lifetime.signal.aborted) return
    const active = serviceWorker.controller
    const update = registration?.waiting ?? active
    onState({
      offline: workerBuild(active) ? 'ready' : registration?.installing || registration?.active ? 'preparing' : 'unavailable',
      update: workerBuild(update) > __APP_BUILD_TIME__ ? update : null,
    })
  }

  function watchInstallation() {
    registration?.installing?.addEventListener('statechange', publish, options)
    publish()
  }

  async function register(build: number) {
    const url = new URL('service-worker.js', base)
    url.searchParams.set('build', String(build))
    registration = await serviceWorker.register(url, { updateViaCache: 'all' })
    if (lifetime.signal.aborted) return
    registration.addEventListener('updatefound', watchInstallation, options)
    watchInstallation()
  }

  async function check() {
    if (lifetime.signal.aborted || checking || !navigator.onLine || document.visibilityState !== 'visible') return
    checking = true
    try {
      registration ??= await serviceWorker.getRegistration(base.href)
      if (lifetime.signal.aborted) return
      if (!registration?.active && !registration?.installing && !registration?.waiting) {
        await register(__APP_BUILD_TIME__)
        return
      }

      registration.addEventListener('updatefound', watchInstallation, options)
      watchInstallation()
      if (!serviceWorker.controller || registration.installing || registration.waiting) return
      const now = Date.now()
      if (!isUpdateCheckDue(now, Math.max(lastCheck, Number(readStoredValue(checkKey)) || 0))) return
      lastCheck = now
      writeStoredValue(checkKey, String(now))

      const url = new URL('version.json', base)
      url.searchParams.set('t', String(now))
      const response = await fetch(url, { cache: 'no-store', signal: lifetime.signal })
      if (!response.ok) return
      const release: unknown = await response.json()
      if (!lifetime.signal.aborted && isNewerBuild(release, Math.max(__APP_BUILD_TIME__, workerBuild(registration.active)))) {
        await register(release.buildTime)
      }
    } catch {
      publish()
    } finally {
      checking = false
    }
  }

  serviceWorker.addEventListener('controllerchange', publish, options)
  window.addEventListener('online', check, options)
  document.addEventListener('visibilitychange', check, options)
  const timer = window.setInterval(check, 15 * 60 * 1000)
  if (serviceWorker.controller) publish()
  void check()
  return () => {
    lifetime.abort()
    window.clearInterval(timer)
  }
}
