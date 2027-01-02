import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, solveStep, finishSession } from './helpers.js'

test.use({ baseURL: anchorURL })

test('storage denial still allows play and synthesized sound toggling', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Blocked', 'SecurityError') }
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('./')
  await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
  await page.locator('[data-action="progress"]').click()
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#close-drawer').click()
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await solveStep(page, chapters[0])
})

for (const denial of ['startup', 'after startup']) {
  test(`storage getter denial ${denial} keeps progress session-only`, async ({ page }) => {
    const denyStorage = () => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => { throw new DOMException('Blocked', 'SecurityError') },
      })
    }
    if (denial === 'startup') await page.addInitScript(denyStorage)
    await page.goto('./')
    if (denial === 'after startup') await page.evaluate(denyStorage)
    await page.locator('[data-action="progress"]').click()
    await page.locator('#sound').click()
    await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#close-drawer').click()
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="start"]').click()
    await solveStep(page, chapters[0])
    await page.locator('[data-action="home"]').click()
    await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
    await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
  })
}

test('memory checks work with blocked storage and do not save answers', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Blocked', 'SecurityError') }
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="retrieve"]').click()
  const model = chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' ')
  await page.locator('#recall-answer').fill(model)
  await page.locator('[data-action="retrieve-check"]').click()
  await expect(page.locator('.retrieval-feedback')).toContainText('without the model this time')
  await page.locator('[data-action="retrieve"]').click()
  await expect(page.locator('#recall-answer')).toHaveValue('')
})

test('malformed saved progress repairs storage after the next successful save', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bc-french-anchor-progress-v1', '{malformed')
  })
  await page.goto('./')
  await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).not.toContainText('Progress is session-only')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).toEqual({ completed: ['time_frames'], sound: false })
})

test('daily seed repeats solo puzzles without tracking daily history', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T12:00:00') })
  await page.goto('./')
  await page.locator('[data-action="daily"]').click()
  const title = await page.locator('h1').textContent()
  const chapter = chapters.find((item) => item.title === title)
  await page.locator('[data-action="start"]').click()
  const firstBank = await page.locator('.tile-bank button').allTextContents()
  await finishSession(page, chapter)
  await expect(page.locator('.results')).toBeVisible()
  await expect(page.locator('.result-sentence')).toHaveText(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
  await expect(page.locator('[data-action="second-turn"]')).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).not.toHaveProperty('daily')
  expect(saved).not.toHaveProperty('queue')
  expect(saved.completed).toContain(chapter.id)
  expect(saved).not.toHaveProperty('stars')
  await page.reload()
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('h1')).toHaveText(title)
  await page.locator('[data-action="start"]').click()
  expect(await page.locator('.tile-bank button').allTextContents()).toEqual(firstBank)
})

test('legacy saves preserve completed chapters and sound but discard gamification', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('bc-french-anchor-progress-v1')) {
      localStorage.setItem('bc-french-anchor-progress-v1', JSON.stringify({
        completed: ['time_frames', 'time_frames'], stars: 5, sound: true,
        queue: { 'time_frames:past': { chapter_id: 'time_frames', rule_tag: 'past', box: 2, due: '2020-01-01' } },
        daily: { '2020-01-01': [{ chapter_id: 'time_frames' }] },
      }))
    }
  })
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Progress', exact: true })).toBeVisible()
  await expect(page.locator('.home-screen')).not.toContainText(/due|stars|streak|score/i)
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#drawer-content')).toContainText('1/8 chapters completed')
  await expect(page.locator('#drawer-content')).not.toContainText(/Box|Due|daily seeds|stars|streak|score/)
  await fitsPhone(page)
  await page.locator('#drawer-content [data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('[data-action="check"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).toContainText('No schedule, no timer.')
  await page.reload()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).toEqual({ completed: ['time_frames'], sound: true })
  await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})

test('caches every chapter, prunes old app caches, and completes a session offline', async ({ page, context, request }) => {
  const worker = await request.get('./sw.js')
  expect(worker.ok()).toBeTruthy()
  const cacheDeclaration = (await worker.text()).match(/^const CACHE_NAME = ['"]([^'"]+)['"]/m)
  expect(cacheDeclaration).not.toBeNull()
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  const cachedModules = await page.evaluate(async (cacheName) => {
    const cache = await caches.open(cacheName)
    return Promise.all(['dom.js', 'content.js', 'puzzle.js', 'audio.js', 'views.js']
      .map(async (file) => Boolean(await cache.match(new URL(file, location.href)))))
  }, cacheDeclaration[1])
  expect(cachedModules).toEqual([true, true, true, true, true])
  await page.evaluate(async () => {
    await caches.open('petit-ancrage-old')
    await caches.open('another-app-cache')
    const registration = await navigator.serviceWorker.ready
    registration.active.postMessage('test')
  })
  // Re-register after removing the worker to exercise activation cleanup.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.unregister()
  })
  await page.reload()
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  const keys = await page.evaluate(() => caches.keys())
  expect(keys.filter((key) => key.startsWith('petit-ancrage-'))).toEqual([cacheDeclaration[1]])
  expect(keys).not.toContain('petit-ancrage-old')
  expect(keys).toContain('another-app-cache')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.chapter')).toHaveCount(8)
  await page.locator('[data-id="pronoun_order"]').click()
  await page.locator('[data-action="arrange"]').click()
  await expect(page.locator('.grid-tile')).toHaveCount(8)
  await page.getByRole('button', { name: 'Skip to recall', exact: true }).click()
  await finishSession(page, chapters[7])
  await expect(page.locator('.result-sentence')).toHaveText(chapters[7].anchor_chunks.map((chunk) => chunk.text).join(' '))
})

test('game effects in Progress remain in sync when reopening the drawer and reloading', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveText('Game effects: Off')
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#sound')).toHaveText('Game effects: On')
  await page.locator('#close-drawer').click()
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveText('Game effects: On')
  await page.reload()
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})
