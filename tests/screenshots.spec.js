import { mkdir } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, finishSession } from './helpers.js'

test.use({ baseURL: anchorURL })

test.skip(!process.env.CAPTURE_SCREENSHOTS, 'Run npm run screenshots to regenerate documentation images.')
const captureAll = process.env.CAPTURE_ALL_SCREENSHOTS === '1'

for (const viewport of [{ width: 480, height: 854 }, { width: 320, height: 640 }]) {
  test(`capture ${captureAll ? 'every chapter and game view' : 'representative views'} at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    test.setTimeout(120000)
    await page.setViewportSize(viewport)
    const directory = `docs/screenshots/${viewport.width}x${viewport.height}`
    await mkdir(directory, { recursive: true })
    const capture = async (name) => {
      await fitsPhone(page)
      await page.screenshot({ path: `${directory}/${name}.png`, animations: 'disabled' })
    }
    await page.goto('./')
    await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
    await capture('chapters')
    for (const chapter of captureAll ? chapters : chapters.slice(0, 1)) {
      await page.locator(`[data-action="chapter"][data-id="${chapter.id}"]`).click()
      await capture(`chapter-${chapter.id}`)
      await page.locator('[data-action="start"]').click()
      await capture(`play-${chapter.id}`)
      await page.locator('#home').click()
    }
    if (!captureAll) return
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="start"]').click()
    await capture('01-recall')
    await page.locator('#anchor').click()
    await capture('anchor-peek')
    await page.locator('#rule').click()
    await capture('rule-drawer')
    await page.locator('#close-drawer').click()
    await finishSession(page, chapters[0])
    await capture('results')
    await page.locator('[data-action="home"]').click()
    await page.locator('[data-action="progress"]').click()
    await capture('progress-drawer')
    await page.locator('#close-drawer').click()
    await page.locator('[data-action="daily"]').click()
    await capture('daily-entry')
    const dailyTitle = await page.locator('h1').textContent()
    const dailyChapter = chapters.find((item) => item.title === dailyTitle)
    await page.locator('[data-action="start"]').click()
    await finishSession(page, dailyChapter)
    await capture('daily-results')
  })
}
