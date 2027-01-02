import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('app styles use scalable text sizes', () => {
  for (const file of ['directory.css', 'petit-ancrage/styles.css', 'petit-ancrage/explanations.css', 'french-scroll/styles.css', 'verb-patterns/styles.css', 'branching-stories/styles.css']) {
    const css = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
    expect(css, file).not.toMatch(/font(?:-size)?:\s*\d*\.?\d+px\b/)
  }
})

const apps = [
  { path: './', text: 'nav strong', ready: 'nav a', action: 'nav a' },
  { path: './petit-ancrage/', text: '.chapter', ready: '.chapter', action: '#thumb-zone button', status: '#status-line' },
  { path: './french-scroll/', text: '#feed .rule', ready: '#feed article', action: '#next', status: '#offline' },
  { path: './verb-patterns/', text: '.verb-grid small', ready: '[data-verb="0"]', action: '[data-verb="0"]', status: '#status' },
  { path: './branching-stories/', text: '#view p', ready: '#view p[lang="fr"]', action: '[data-toggle]', status: '#status' },
]

for (const path of ['./petit-ancrage/', './french-scroll/', './verb-patterns/', './branching-stories/', './word-garden/']) {
  test(`${path} uses plain explanation lines offline with enlarged text`, async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(path)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    const browser = await context.newCDPSession(page)
    await browser.send('Page.setFontSizes', { fontSizes: { standard: 24 } })
    await context.setOffline(true)
    await page.reload()
    if (path === './petit-ancrage/') {
      await page.locator('[data-id="time_frames"]').click()
      await page.getByRole('button', { name: 'Rule', exact: true }).click()
    }
    if (path === './verb-patterns/') await page.locator('[data-verb="0"]').click()
    if (path === './branching-stories/') await page.getByRole('button', { name: 'Stories', exact: true }).click()
    if (path === './word-garden/') await page.getByRole('button', { name: 'Colours 11 words' }).click()
    const lines = page.locator('.explanation-lines').filter({ visible: true }).first()
    await expect(lines).toBeVisible()
    const styles = await lines.evaluate((element) => ({
      marker: getComputedStyle(element).listStyleType,
      items: [...element.children].map((item) => ({
        border: getComputedStyle(item).borderLeftWidth,
        background: getComputedStyle(item).backgroundColor,
        size: parseFloat(getComputedStyle(item).fontSize),
      })),
    }))
    expect(styles.marker).toBe('none')
    for (const item of styles.items) {
      expect(item.border).toBe('0px')
      expect(item.background).toBe('rgba(0, 0, 0, 0)')
      expect(item.size).toBeGreaterThanOrEqual(24)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  for (const app of apps) {
    test(`${app.path} respects browser text size at ${viewport.width}px offline`, async ({ page, context }) => {
      await page.setViewportSize(viewport)
      await page.goto(app.path)
      await expect(page.locator(app.ready).first()).toBeVisible()
      if (app.status && app.path !== './petit-ancrage/') await expect(page.locator(app.status)).toContainText('Saved for offline')
      if (app.path === './petit-ancrage/') await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
      await page.evaluate(() => navigator.serviceWorker.ready)
      const text = page.locator(app.text).first()
      const size = () => text.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
      const normal = await size()
      expect(normal).toBeGreaterThanOrEqual(app.path === './verb-patterns/' && viewport.width === 320 ? 16 : 18)
      expect(await page.locator('html').evaluate((element) => getComputedStyle(element).fontFamily)).toContain('system-ui')
      const session = await context.newCDPSession(page)
      await session.send('Page.setFontSizes', { fontSizes: { standard: 24 } })
      await expect.poll(size).toBeCloseTo(normal * 1.5, 1)
      await context.setOffline(true)
      await page.reload()
      await expect(page.locator(app.ready).first()).toBeVisible()
      await expect.poll(size).toBeCloseTo(normal * 1.5, 1)
      const metrics = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      }))
      expect(metrics.width).toBeLessThanOrEqual(viewport.width)
      if (app.path !== './') expect(metrics.height).toBeLessThanOrEqual(viewport.height)
      const fixedLayout = await page.evaluate(() => {
        const header = document.querySelector('header')
        const footer = document.querySelector('footer')
        const rect = (element) => element?.getBoundingClientRect().toJSON()
        return {
          header: rect(header),
          headerChildren: header && getComputedStyle(header).display !== 'none'
            ? [...header.children].filter((element) => element.checkVisibility()).map(rect) : [],
          footer: rect(footer),
        }
      })
      if (fixedLayout.header && fixedLayout.header.height) {
        expect(fixedLayout.header.height).toBeLessThanOrEqual(48)
        for (const child of fixedLayout.headerChildren) {
          expect(child.left).toBeGreaterThanOrEqual(fixedLayout.header.left)
          expect(child.right).toBeLessThanOrEqual(fixedLayout.header.right)
          expect(child.top).toBeGreaterThanOrEqual(fixedLayout.header.top)
          expect(child.bottom).toBeLessThanOrEqual(fixedLayout.header.bottom)
        }
      }
      if (fixedLayout.footer) expect(fixedLayout.footer.bottom).toBeLessThanOrEqual(viewport.height)
      const action = page.locator(app.action).first()
      await action.scrollIntoViewIfNeeded()
      const bounds = await action.boundingBox()
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      await action.focus()
      await page.keyboard.press('Enter')
      if (app.path === './french-scroll/') await expect(page.locator('#position')).toContainText('2 /')
      if (app.path === './verb-patterns/') await expect(page.getByRole('button', { name: 'Play memory games' })).toBeVisible()
      if (app.path === './branching-stories/') await expect(page.locator('#translation')).toBeVisible()
    })
  }

  test(`French Scroll keeps learning text large through meaning, feedback and retry at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./french-scroll/')
    const readable = async () => {
      const smallText = await page.locator('p, label, button, summary, #position').evaluateAll((elements) =>
        elements.filter((element) => element.checkVisibility() && element.textContent.trim()
          && parseFloat(getComputedStyle(element).fontSize) < 18)
          .map((element) => element.textContent))
      expect(smallText).toEqual([])
      expect(await page.locator('#feed h2, #feed .prompt').first().evaluate((element) =>
        parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(28)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
    await expect(page.locator('#feed article').first()).toBeVisible()
    await readable()
    const first = page.locator('#feed article').first()
    await first.locator('[data-action="meaning"]').click()
    await readable()
    await page.getByRole('button', { name: 'Close meaning' }).click()
    await expect(first.getByRole('button', { name: 'Read explanation' })).toBeVisible()
    while (await page.locator('#feed input').count() === 0) {
      await page.getByRole('button', { name: 'Next', exact: true }).click()
    }
    const practice = page.locator('#feed article')
    await practice.locator('input').fill('wrong')
    await practice.getByRole('button', { name: 'Check word' }).click()
    await expect(practice.locator('.feedback')).toContainText('Not quite')
    await readable()
    await practice.getByRole('button', { name: 'Show model' }).click()
    await readable()
    await practice.getByRole('button', { name: 'Try again' }).click()
    await expect(practice.locator('input')).toHaveValue('')
    await readable()
    await page.locator('#next').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#next')).toBeInViewport()
  })
}
