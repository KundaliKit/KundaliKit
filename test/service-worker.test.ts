import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const scope = 'https://example.test/kit/'
const source = readFileSync(new URL('../src/offline/service-worker.js', import.meta.url), 'utf8')

test('a worker fetched through an older registration installs and activates the deployed build', async () => {
  let installHandler: ((event: unknown) => void) | undefined
  let activated = false
  let releaseBuild = 100
  runInNewContext(source.replace('__APP_BUILD_TIME__', '200'), {
    URL,
    self: {
      registration: { scope }, location: { href: `${scope}service-worker.js?build=100` },
      addEventListener(name: string, handler: (event: unknown) => void) {
        if (name === 'install') installHandler = handler
      },
      skipWaiting() { activated = true },
    },
    caches: { match: async () => undefined, open: async () => ({ put: async () => {} }), keys: async () => [] },
    fetch: async (url: URL) => {
      assert.equal(url.searchParams.get('build'), '200')
      return Response.json({ buildTime: releaseBuild, assets: {} })
    },
  })
  const install = installHandler
  assert.ok(install)
  const runInstall = () => new Promise<void>((resolve, reject) => {
    install({ waitUntil: (work: Promise<void>) => work.then(resolve, reject) })
  })
  await assert.rejects(runInstall(), /different build/)
  assert.equal(activated, false)

  releaseBuild = 200
  await runInstall()
  assert.equal(activated, true)
})

test('revalidates the app shell and public files with an offline fallback', async () => {
  let fetchHandler: ((event: unknown) => void) | undefined
  let online = true
  runInNewContext(source.replace('__APP_BUILD_TIME__', '200'), {
    URL, Response,
    self: {
      registration: { scope },
      addEventListener(name: string, handler: (event: unknown) => void) {
        if (name === 'fetch') fetchHandler = handler
      },
    },
    caches: { open: async () => ({ match: async (input: URL | Request) => {
      const path = input instanceof URL ? input.pathname : new URL(input.url).pathname
      return new Response(`cached ${path}`)
    } }) },
    fetch: async (request: Request, options: RequestInit) => {
      assert.equal(options.cache, 'no-cache')
      if (!online) throw new TypeError('Offline')
      return new Response(`network ${new URL(request.url).pathname}`)
    },
  })
  const fetchThroughWorker = async (file: string, mode = 'same-origin') => {
    let response: Promise<Response> | undefined
    fetchHandler?.({ request: { url: scope + file, method: 'GET', mode }, respondWith: (value: Promise<Response>) => { response = value } })
    return (await response)?.text()
  }
  assert.equal(await fetchThroughWorker('', 'navigate'), 'network /kit/')
  assert.equal(await fetchThroughWorker('app-icon.png'), 'network /kit/app-icon.png')
  assert.equal(await fetchThroughWorker('assets/index-DIGEST.js'), 'cached /kit/assets/index-DIGEST.js')
  online = false
  assert.equal(await fetchThroughWorker('?build=200', 'navigate'), 'cached /kit/index.html')
  assert.equal(await fetchThroughWorker('app-icon.png'), 'cached /kit/app-icon.png')
  assert.equal(await fetchThroughWorker('version.json?t=200'), undefined)
})
