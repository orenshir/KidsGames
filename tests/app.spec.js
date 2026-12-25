import { expect, test } from '@playwright/test'
import { chapters, fitsPhone, solveStep, finishSession } from './helpers.js'

test('loads all eight chapters and real PNG manifest icons at a subpath', async ({ page, request }) => {
  const failures = []
  page.on('response', (response) => { if (response.status() >= 400) failures.push(response.url()) })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Petit Ancrage' })).toBeVisible()
  await expect(page.locator('.chapter')).toHaveCount(8)
  await expect(page.locator('.mode-picker button')).toHaveCount(2)
  await expect(page.getByRole('button', { name: '2 players', exact: true })).toHaveCount(0)
  const manifest = await (await request.get('./manifest.json')).json()
  expect(manifest).toMatchObject({ start_url: './index.html', scope: './', display: 'standalone', orientation: 'portrait' })
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src)
    expect(response.ok()).toBeTruthy()
    const png = await response.body()
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes)
  }
  expect(failures).toEqual([])
  await fitsPhone(page)
})

test('curriculum has four mutations and exactly one sabotage per chapter', () => {
  expect(chapters).toHaveLength(8)
  expect(new Set(chapters.map((chapter) => chapter.id)).size).toBe(8)
  for (const chapter of chapters) {
    expect(chapter.micro_rule.split(/\s+/).length).toBeGreaterThanOrEqual(12)
    expect(chapter.micro_rule.split(/\s+/).length).toBeLessThanOrEqual(18)
    expect(chapter.anchor_chunks).toHaveLength(4)
    expect(chapter.mutator_rounds).toHaveLength(4)
    expect(chapter.busted_cards).toHaveLength(3)
    expect(chapter.busted_cards.filter((card) => card.valid)).toHaveLength(2)
    for (const mutation of chapter.mutator_rounds) {
      expect(chapter.rule_clauses[mutation.rule_tag]).toBeTruthy()
      mutation.options.forEach((options, index) => {
        expect(new Set(options).size).toBe(3)
        expect(options).toContain(mutation.answers[index])
      })
    }
    for (const card of chapter.busted_cards) {
      expect(chapter.rule_clauses[card.rule_tag]).toBeTruthy()
      if (!card.valid) {
        expect(card.chunks[card.broken_index]).toBeTruthy()
        expect(card.correction).toBeTruthy()
      }
    }
  }
})

for (const chapter of chapters) {
  test(`completes ${chapter.id} in nine steps at 320×640`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await fitsPhone(page)
    await page.locator(`[data-action="chapter"][data-id="${chapter.id}"]`).click()
    await expect(page.locator('.entry-goal')).toHaveText(`You’ll learn: ${chapter.learning_goal}`)
    await expect(page.getByRole('heading', { name: 'Pattern to notice' })).toBeVisible()
    await expect(page.locator('.contrast')).toContainText(chapter.contrast_example)
    await fitsPhone(page)
    await page.locator('[data-action="start"]').click()
    await finishSession(page, chapter)
    await expect(page.locator('.result-sentence')).toHaveText(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
    await expect(page.locator('.results')).not.toContainText(/stars|streak|accuracy|score|peeks/i)
    await fitsPhone(page)
    await page.reload()
    await expect(page.locator(`[data-id="${chapter.id}"] small`)).toHaveText('✓ Completed')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
    expect(saved).not.toHaveProperty('stars')
    expect(saved).not.toHaveProperty('queue')
    expect(saved).not.toHaveProperty('daily')
  })
}

test('mistakes explain the rule and repeated anchor reminders have no penalties', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await expect(page.locator('.feedback')).toContainText(chapters[0].rule_clauses.past)
  await expect(page.locator('.feedback')).not.toContainText(chapters[0].rule_clauses.future)
  for (let reminder = 0; reminder < 2; reminder++) {
    await page.locator('#anchor').click()
    await expect(page.locator('#peek')).toBeVisible()
    await expect(page.locator('#announcement')).toHaveText('Example sentence shown for two seconds.')
    await expect(page.locator('#peek')).toBeHidden({ timeout: 3500 })
  }
  await finishSession(page, chapters[0])
  await expect(page.locator('.result-sentence')).toHaveText(chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '))
  await expect(page.locator('.results')).not.toContainText(/stars|streak|accuracy|score|penalt/i)
  await page.locator('[data-action="home"]').click()
  await page.locator('[data-action="progress"]').click()
  await page.locator('[data-action="reset"]').click()
  await expect(page.locator('[data-action="reset"]')).toHaveText('Confirm Reset Progress')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')).completed)).toEqual(['time_frames'])
  await page.locator('[data-action="reset"]').click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1'))))
    .toEqual({ completed: [], sound: false })
})

test('detective mode has nine decisions and requires the broken chunk', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.locator('[data-action="mode-detective"]').click()
  await page.locator('[data-id="questions"]').click()
  await expect(page.locator('.entry-goal')).toContainText(chapters[4].learning_goal)
  await fitsPhone(page)
  await page.locator('[data-action="start"]').click()
  let triedWrong = false
  for (let index = 0; index < 9; index++) {
    await solveStep(page, chapters[4], async () => {
      await fitsPhone(page)
      if (!triedWrong) {
        triedWrong = true
        await page.locator('[data-action="broken"][data-index="0"]').click()
        await expect(page.locator('[data-action="next"]')).toHaveCount(0)
      }
    })
    await fitsPhone(page)
    await expect(page.locator('.feedback')).toHaveText('Correct. Continue when you’re ready.')
    await page.locator('[data-action="next"]').click()
  }
  await expect(page.locator('.result-sentence')).toHaveText(chapters[4].anchor_chunks.map((chunk) => chunk.text).join(' '))
})

test('storage denial still allows play and synthesized sound toggling', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Blocked', 'SecurityError') }
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('./')
  await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await solveStep(page, chapters[0])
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
        completed: ['time_frames'], stars: 5, sound: true,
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
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).toContainText('No schedule, no timer.')
  await page.reload()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).toEqual({ completed: ['time_frames'], sound: true })
  await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})

test('caches every chapter, prunes old app caches, and completes a session offline', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await page.evaluate(async () => {
    await caches.open('bc-french-anchor-old')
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
  expect(keys).toContain('bc-french-anchor-v5')
  expect(keys).not.toContain('bc-french-anchor-old')
  expect(keys).toContain('another-app-cache')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.chapter')).toHaveCount(8)
  await page.locator('[data-id="pronoun_order"]').click()
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[7])
  await expect(page.locator('.result-sentence')).toHaveText(chapters[7].anchor_chunks.map((chunk) => chunk.text).join(' '))
})

for (const viewport of [{ width: 320, height: 640 }, { width: 360, height: 640 }, { width: 480, height: 854 }, { width: 1280, height: 1000 }]) {
  test(`fits the phone and drawers at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    const readablePuzzle = async () => {
      await fitsPhone(page)
      const gaps = await page.evaluate(() => {
        const puzzle = document.querySelector('.anchor-slots, .play-space')
        const bounds = puzzle.getBoundingClientRect()
        const first = puzzle.firstElementChild.getBoundingClientRect()
        const last = puzzle.lastElementChild.getBoundingClientRect()
        return [
          bounds.top - puzzle.previousElementSibling.getBoundingClientRect().bottom,
          first.top - bounds.top,
          bounds.bottom - last.bottom,
          puzzle.nextElementSibling.getBoundingClientRect().top - bounds.bottom,
        ]
      })
      for (const gap of gaps) expect(gap).toBeLessThanOrEqual(12)
      for (const element of await page.locator('.role-slot, .tile, .bar, .message p').all()) {
        expect(await element.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(20)
      }
    }
    await page.setViewportSize(viewport)
    await page.goto('./')
    await fitsPhone(page)
    await page.locator('[data-id="comparisons"]').click()
    await readablePuzzle()
    await page.locator('#rule').click()
    await expect(page.locator('#drawer')).toBeVisible()
    await fitsPhone(page)
    await page.locator('#close-drawer').click()
    await page.locator('[data-action="start"]').click()
    for (let index = 0; index < 9; index++) {
      await readablePuzzle()
      await solveStep(page, chapters[6], readablePuzzle)
      await readablePuzzle()
      await page.locator('[data-action="next"]').click()
    }
    await fitsPhone(page)
  })
}
