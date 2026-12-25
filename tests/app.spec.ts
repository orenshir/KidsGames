import { expect, test } from '@playwright/test'

test('loads the app and installable manifest at the GitHub Pages base path', async ({
  page,
  request,
}) => {
  const failedRequests: string[] = []
  page.on('requestfailed', (request) => failedRequests.push(request.url()))
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(response.url())
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'KidsGames', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Let the fun begin!' })).toBeVisible()
  await expect(page.locator('.app-icon')).toHaveJSProperty('naturalWidth', 192)
  const manifestPath = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(manifestPath).toBe('/KidsGames/manifest.webmanifest')
  const response = await request.get(manifestPath!)
  expect(response.ok()).toBeTruthy()
  const manifest = await response.json()
  expect(manifest).toMatchObject({
    name: 'KidsGames',
    start_url: '/KidsGames/',
    scope: '/KidsGames/',
    display: 'standalone',
  })
  for (const icon of manifest.icons) {
    const iconResponse = await request.get(new URL(icon.src, response.url()).href)
    expect(iconResponse.ok()).toBeTruthy()
    expect(iconResponse.headers()['content-type']).toContain('image/png')
  }
  expect(failedRequests).toEqual([])
})

test('reloads offline after the service worker caches the app', async ({
  page,
  context,
}) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true,
        })
      })
    }
  })
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  expect(new URL(scope).pathname).toBe('/KidsGames/')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'KidsGames', exact: true })).toBeVisible()
  await expect(page.locator('.app-icon')).toHaveJSProperty('naturalWidth', 192)
})
