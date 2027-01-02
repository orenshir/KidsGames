import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { chapters, finishSession } from './helpers.js'

const apps = ['petit-ancrage', 'french-scroll', 'verb-patterns', 'branching-stories', 'word-garden']

test('the retired Word Families route is not published', async ({ request }) => {
  for (const path of ['word-families/', 'word-families/index.html', 'word-families/manifest.json', 'word-families/sw.js']) {
    expect((await request.get(`./${path}`)).status()).toBe(404)
  }
})

test('legacy and relocated manifests preserve the original installed app identity', async ({ page, request }) => {
  await page.goto('./')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './directory.webmanifest')
  const legacyURL = new URL('./manifest.json', page.url())
  const appURL = new URL('./petit-ancrage/manifest.json', page.url())
  const legacy = await (await request.get(legacyURL.href)).json()
  const app = await (await request.get(appURL.href)).json()
  // Manifest IDs resolve against the start URL's origin, not the manifest path.
  const legacyOrigin = new URL(legacy.start_url, legacyURL).origin
  const appOrigin = new URL(app.start_url, appURL).origin
  expect(legacy.id).toBe('./')
  expect(new URL(app.id, appOrigin).href).toBe(new URL(legacy.id, legacyOrigin).href)
  expect(new URL(legacy.start_url, legacyURL).href).toBe(new URL(app.start_url, appURL).href)
  expect(legacy.scope).toBe('./')
  expect(app.scope).toBe('./')
  for (const icon of legacy.icons) {
    expect((await request.get(new URL(icon.src, legacyURL).href)).ok()).toBe(true)
  }
})

test('app installations preserve distinct identities and PNG artwork', async ({ page, context, request }) => {
  const cdp = await context.newCDPSession(page)
  const identities = new Set()
  const names = new Set()
  const shortNames = new Set()
  const artwork = new Map([['192x192', new Set()], ['512x512', new Set()]])
  for (const [path, name] of [
    ['', 'KidsGames · French learning apps'],
    ['petit-ancrage/', 'Petit Ancrage · B.C. Core French'],
    ['french-scroll/', 'French Scroll'],
    ['verb-patterns/', 'Verb Memory'],
    ['branching-stories/', 'French Paths'],
    ['word-garden/', 'Word Garden · French vocabulary'],
  ]) {
    await page.goto(`./${path}`)
    const { manifest, errors } = await cdp.send('Page.getAppManifest')
    expect(errors).toEqual([])
    expect(manifest.name).toBe(name)
    identities.add(manifest.id)
    names.add(manifest.name)
    const manifestURL = new URL(await page.locator('link[rel="manifest"]').getAttribute('href'), page.url())
    const authored = await (await request.get(manifestURL.href)).json()
    shortNames.add(authored.short_name)
    for (const icon of authored.icons) {
      const response = await request.get(new URL(icon.src, manifestURL).href)
      expect(response.ok()).toBe(true)
      const png = await response.body()
      expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes)
      artwork.get(icon.sizes).add(createHash('sha256').update(png).digest('hex'))
    }
    const smallIcon = authored.icons.find((icon) => icon.sizes === '192x192')
    for (const rel of ['icon', 'apple-touch-icon']) {
      expect(new URL(await page.locator(`link[rel="${rel}"]`).getAttribute('href'), page.url()).href)
        .toBe(new URL(smallIcon.src, manifestURL).href)
    }
  }
  expect(identities.size).toBe(6)
  expect(names.size).toBe(6)
  expect(shortNames.size).toBe(6)
  for (const hashes of artwork.values()) expect(hashes.size).toBe(6)
})

test('installed directory opens its own start URL online and offline without the legacy redirect', async ({ page, context, request }) => {
  await context.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => query === '(display-mode: standalone)'
      ? { matches: true } : matchMedia(query)
  })
  const manifest = await (await request.get('./directory.webmanifest')).json()
  await page.goto(manifest.start_url)
  await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5)
})

test('directory reports precache failures after worker registration succeeds', async ({ page, context }) => {
  await context.route('**/directory.css', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText('Directory offline saving unavailable. You can still open each app online.')
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5)
})

for (const app of apps) {
  test(`directory offline warning appears without service workers in ${app}`, async ({ page }) => {
    await page.addInitScript(() => {
      delete Navigator.prototype.serviceWorker
    })
    await page.goto(`./${app}/`)
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Menu' }))
      .toContainText('Directory offline saving unavailable. Open All French apps online.')
  })

  test(`directory precache failure remains visible in ${app} menu`, async ({ page, context }) => {
    await context.route('**/directory.css', (route) => route.abort())
    await page.goto(`./${app}/`)
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    const warning = menu.getByText('Directory offline saving unavailable. Open All French apps online.')
    await expect(warning).toBeVisible()
    await menu.getByLabel('Speech speed').selectOption('1')
    await expect(warning).toBeVisible()
    await menu.getByRole('button', { name: 'Back to practice' }).click()
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(warning).toBeVisible()
    await expect(menu.getByRole('link', { name: 'All French apps' })).toBeVisible()
  })

  test(`All French apps works offline after visiting only ${app}`, async ({ page, context }) => {
    await page.goto(`./${app}/`)
    await expect.poll(() => page.evaluate(async () => {
      const own = await navigator.serviceWorker.getRegistration()
      const directory = await navigator.serviceWorker.getRegistration('../')
      return [own?.scope === location.href && !!own.active, !!directory?.active]
    })).toEqual([true, true])
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain(`/${app}/sw.js`)
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('h1')).toBeVisible()
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('link', { name: 'All French apps' }).click()
    await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
    await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5)
  })
}

for (const width of [320, 480]) {
  test(`app directory links to five learning apps and fits ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
    await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(5)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    for (const app of apps) {
      const link = page.locator(`a[href="./${app}/"]`)
      await expect(link).toBeInViewport()
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(48)
    }
    expect(await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }))).toEqual({ width, height: width === 320 ? 640 : 854 })
    for (const app of apps) {
      await page.locator(`a[href="./${app}/"]`).click()
      await expect(page).toHaveURL(new RegExp(`/${app}/$`))
      await expect(page.locator('h1')).toBeVisible()
      // French Scroll keeps its edge-to-edge cards and bottom bar, so it has no header.
      // French Paths opens inside a story, so its top-left control first goes up to Stories.
      if (app === 'branching-stories') await page.getByRole('button', { name: 'Stories', exact: true }).click()
      if (app !== 'french-scroll') await expect(page.locator('.app-bar [data-apps]')).toBeVisible()
      if (['french-scroll', 'word-garden'].includes(app)) await page.getByRole('button', { name: 'Menu', exact: true }).click()
      await expect(page.getByText(/Saved for offline/)).toBeVisible()
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller.scriptURL)).toContain(`/${app}/sw.js`)
      // Every app shares the same way back: ☰ Menu → All French apps.
      if (!['french-scroll', 'word-garden'].includes(app)) await page.getByRole('button', { name: 'Menu', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Menu' }).getByLabel('Speech speed')).toBeVisible()
      await page.getByRole('link', { name: 'All French apps' }).click()
      await expect(page).toHaveURL(/\/KidsGames\/\?directory=1$/)
    }
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
    for (const app of apps) {
      await page.locator(`a[href="./${app}/"]`).click()
      await expect(page.locator('h1')).toBeVisible()
      await page.goto('./')
    }
  })
}

test('Petit Ancrage does not mistake the directory worker for a successful offline installation', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.route('**/petit-ancrage/icon-512.png', (route) => route.abort())
  await page.getByRole('link', { name: /Petit Ancrage/ }).click()
  await expect(page.getByText('Offline saving is unavailable. Use HTTPS or localhost.')).toBeAttached()
  await expect(page.getByText('Saved for offline', { exact: true })).toHaveCount(0)
  await expect(page.locator('.chapter')).toHaveCount(8)
})

for (const standalone of [false, true]) {
test(`updating the old root worker preserves progress and caches in ${standalone ? 'installed' : 'browser'} launches`, async ({ browser }) => {
  const files = ['index.html', 'directory.css', 'directory.js', 'sw.js', 'manifest.json',
    'directory.webmanifest', 'icon-192.png', 'icon-512.png',
    ...['index.html', 'app.js', 'dom.js', 'content.js', 'puzzle.js', 'audio.js', 'views.js',
      'progress.js', 'styles.css', 'explanations.css', 'puzzles.json', 'manifest.json',
      'icon-192.png', 'icon-512.png', 'sw.js', 'tools/make-icons.html'].map((file) => `petit-ancrage/${file}`),
    ...['speech-settings.js', 'speech-settings.css', 'speech.js'].map((file) => `shared/${file}`)]
  const resources = new Map(await Promise.all(files.map(async (file) => [
    `/KidsGames/${file}`, await readFile(new URL(`../${file}`, import.meta.url)),
  ])))
  let legacy = true
  const legacyWorker = `
    self.addEventListener('install', event => event.waitUntil(
      caches.open('bc-french-anchor-legacy').then(cache => cache.addAll(['./', './index.html'])).then(() => self.skipWaiting())))
    self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
    self.addEventListener('fetch', event => event.respondWith(
      caches.open('bc-french-anchor-legacy').then(async cache => (await cache.match(event.request)) || fetch(event.request))))
  `
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html')
    const body = legacy && path === '/KidsGames/sw.js' ? legacyWorker
      : legacy && path === '/KidsGames/index.html'
        ? '<h1>Legacy anchor</h1><script>navigator.serviceWorker.register("./sw.js")</script>'
        : resources.get(path)
    if (!body) { response.writeHead(404).end(); return }
    const type = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css'
      : path.endsWith('.json') ? 'application/json' : path.endsWith('.webmanifest') ? 'application/manifest+json'
      : path.endsWith('.png') ? 'image/png' : 'text/html'
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } })
  if (standalone) await context.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => query === '(display-mode: standalone)'
      ? { matches: true } : matchMedia(query)
  })
  try {
    const page = await context.newPage()
    const base = `http://127.0.0.1:${server.address().port}/KidsGames/`
    await page.goto(`${base}index.html`)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    const progress = { completed: ['time_frames'], sound: true }
    await page.evaluate(async (saved) => {
      localStorage.setItem('bc-french-anchor-progress-v1', JSON.stringify(saved))
      localStorage.setItem('bc-french-proofreader-v1', JSON.stringify({ queue: [] }))
      await caches.open('word-families-preserved')
    }, progress)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Legacy anchor' })).toBeVisible()
    legacy = false
    await page.evaluate(async () => {
      const changed = new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
      await (await navigator.serviceWorker.getRegistration()).update()
      await changed
    })
    await page.reload()
    if (!standalone) {
      await expect(page.getByRole('heading', { name: 'French learning apps' })).toBeVisible()
      await page.getByRole('link', { name: /Petit Ancrage/ }).click()
    }
    await expect(page).toHaveURL(`${base}petit-ancrage/`)
    await expect(page.locator('.chapter')).toHaveCount(8)
    await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))).toEqual(progress)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-proofreader-v1')))).toEqual({ queue: [] })
    const keys = await page.evaluate(() => caches.keys())
    expect(keys).toEqual(expect.arrayContaining(['bc-french-anchor-legacy', 'word-families-preserved']))
    expect(keys.some((key) => key.startsWith('petit-ancrage-'))).toBe(true)
    await context.setOffline(true)
    await page.reload()
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="start"]').click()
    await finishSession(page, chapters[0])
  } finally {
    await context.close()
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})
}
