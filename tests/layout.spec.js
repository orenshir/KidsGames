import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, finishSession } from './helpers.js'

test.use({ baseURL: anchorURL })

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`supports enlarged browser text at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./')
    await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
    const chapter = page.locator('[data-id="comparisons"]')
    const normalSize = await chapter.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
    const style = await page.addStyleTag({ content: 'html { font-size: 168.75%; }' })
    await expect.poll(() => chapter.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)))
      .toBe(normalSize * 1.5)
    await style.evaluate((element) => { element.textContent = '' })
    const footerFits = async () => {
      const bounds = await page.locator('#thumb-zone').boundingBox()
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      const buttonBounds = await page.locator('#thumb-zone button').first().boundingBox()
      expect(buttonBounds.y + buttonBounds.height).toBeLessThanOrEqual(viewport.height)
    }
    await footerFits()
    await chapter.click()
    const textSelectors = ['.entry h1', '.entry .rule-card p', '.role-slot']
    const sizes = async () => Promise.all(textSelectors.map((selector) =>
      page.locator(selector).first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize))))
    const baseline = await sizes()
    await style.evaluate((element) => { element.textContent = 'html { font-size: 126.5625%; }' })
    for (const [index, size] of (await sizes()).entries()) expect(size).toBeGreaterThan(baseline[index])
    await style.evaluate((element) => { element.textContent = 'html { font-size: 168.75%; }' })
    for (const [index, size] of (await sizes()).entries()) expect(size).toBeGreaterThan(baseline[index])
    await footerFits()
    expect((await sizes())[2]).toBeGreaterThanOrEqual(30)
    await page.locator('#rule').click()
    await expect(page.locator('#close-drawer')).toBeInViewport()
    await page.locator('#close-drawer').click()
    await page.locator('[data-action="start"]').click()
    await footerFits()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="place"][data-index="${index}"]`).click()
    }
    await page.locator('[data-action="check"]').click()
    await expect(page.locator('.results')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
  })
}

test('enlarged text keeps controls, instructions and game cards readable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200%; }' })
  const horizontalFit = async (selector) => {
    const issues = await page.locator(selector).evaluateAll((elements) => elements.filter((element) => {
      const bounds = element.getBoundingClientRect()
      const view = document.querySelector('#view').getBoundingClientRect()
      return bounds.left < view.left || bounds.right > view.right || element.scrollWidth > element.clientWidth + 1
    }).map((element) => element.textContent))
    expect(issues).toEqual([])
  }
  await horizontalFit('.status-line, .status-actions, .status-actions button')
  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  await page.locator('#close-drawer').click()
  const chapter = chapters.find((item) => item.id === 'preferences_reasons')
  await page.locator(`[data-id="${chapter.id}"]`).click()
  await horizontalFit('.entry-extra, .entry-extra button')
  await page.locator('[data-action="arrange"]').click()
  await expect(page.locator('.grid-tile')).toHaveCount(8)
  const tilesFit = async (selector) => {
    const issues = await page.locator(selector).evaluateAll((elements) => elements.filter((element) =>
      element.scrollHeight > element.clientHeight + 1).map((element) => element.textContent))
    expect(issues).toEqual([])
  }
  await tilesFit('.grid-tile')
  await page.goBack()
  await page.locator('[data-action="proofreader"]').click()
  for (const card of chapter.proofreader_cards) {
    for (const error of card.errors) {
      await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
      await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
    }
    if (!card.errors.length) {
      await expect(page.locator('.proof-context')).toContainText('Clean note — tap Valid')
      await tilesFit('.proof-context')
    }
    await page.locator(`[data-action="${card.errors.length ? 'proof-check' : 'proof-valid'}"]`).click()
    await page.locator('[data-action="proof-next"]').click()
  }
  await page.locator('[data-action="journey"]').click()
  for (let index = 0; index < 4; index++) await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  await page.locator('[data-action="builder-check"]').click()
  await page.locator('[data-action="builder-next"]').click()
  await page.locator('[data-action="slide-next"]').click()
  await page.locator('[data-action="pattern-skip"]').click()
  for (const card of chapter.proofreader_cards) {
    for (const error of card.errors) {
      await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
      await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
    }
    await page.locator(`[data-action="${card.errors.length ? 'proof-check' : 'proof-valid'}"]`).click()
    await page.locator('[data-action="proof-next"]').click()
  }
  let revealedLongCard = false
  for (let index = 0; index < 12; index++) {
    const card = page.locator(`[data-action="memory-flip"][data-index="${index}"]`)
    if (await card.isDisabled()) continue
    await card.click()
    await tilesFit('.memory-card')
    if ((await card.textContent()).includes('mais je préfère danser')) revealedLongCard = true
  }
  expect(revealedLongCard).toBeTruthy()
  await horizontalFit('.memory-grid, .memory-card')
  await expect(page.locator('[data-action="memory-skip"]')).toBeInViewport()
})

test('clean-note instructions wrap at 150% on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.addStyleTag({ content: 'html { font-size: 150%; }' })
  const chapter = chapters.find((item) => item.id === 'comparisons')
  await page.locator(`[data-id="${chapter.id}"]`).click()
  await page.locator('[data-action="proofreader"]').click()
  for (const error of chapter.proofreader_cards[0].errors) {
    await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
    await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
  }
  await page.locator('[data-action="proof-check"]').click()
  await page.locator('[data-action="proof-next"]').click()
  const context = page.locator('.proof-context')
  await expect(context).toHaveText('comparison · Clean note — tap Valid')
  const dimensions = await context.evaluate((element) => ({
    height: element.clientHeight, content: element.scrollHeight,
    lineHeight: parseFloat(getComputedStyle(element).lineHeight),
  }))
  expect(dimensions.height).toBeGreaterThan(dimensions.lineHeight)
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.height)
})

test('uses contextual controls and explains liaison in the sentence before related examples', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await expect(page.locator('.micro-header')).toBeHidden()
  await expect(page.locator('#anchor, #sound')).toHaveCount(0)
  await page.locator('[data-action="help"]').click()
  await expect(page.locator('#drawer-content')).toContainText('Show sentence · 2s')
  await page.locator('#close-drawer').click()
  await page.locator('[data-id="phonics_liaison"]').click()
  await expect(page.locator('.micro-header button')).toHaveCount(2)
  await expect(page.locator('#anchor')).toHaveCount(0)
  await page.locator('#rule').click()
  await expect(page.locator('.rule-example')).toHaveCount(1)
  await expect(page.locator('.rule-example')).toContainText('lez-amis')
  await expect(page.locator('.rule-example')).toContainText('dez-idées')
  await expect(page.locator('.rule-example')).toContainText('keep the spelling unchanged')
  await expect(page.locator('.more-rules')).not.toHaveAttribute('open', '')
  await expect(page.getByText(/Before a consonant sound/)).toBeHidden()
  await page.getByText('More examples', { exact: true }).click()
  await expect(page.getByText(/Before a consonant sound/)).toBeVisible()
  await fitsPhone(page)
  await page.locator('#close-drawer').click()
  await page.locator('[data-action="start"]').click()
  await expect(page.locator('#thumb-zone #anchor')).toHaveText('Show sentence · 2s')
  await fitsPhone(page)
  await page.locator('#anchor').click()
  await expect(page.locator('#peek')).toHaveText(chapters[1].anchor_chunks.map((chunk) => chunk.text).join(' '))
  await expect(page.locator('#peek')).toBeHidden({ timeout: 3500 })
  await finishSession(page, chapters[1])
  await expect(page.locator('#anchor')).toHaveCount(0)
})

test('short screens keep actions visible and clearly mark scrollable content', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto('./')
  const hint = page.locator('#view-scroll-hint')
  await expect(hint).toHaveText('Scroll for more ↓')
  await page.locator('[data-id="comparisons"]').click()
  await expect(page.locator('.entry')).toBeVisible()
  const footer = page.locator('#thumb-zone')
  const bounds = await footer.boundingBox()
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(360)
  await page.locator('#view').evaluate((view) => { view.scrollTop = view.scrollHeight })
  await expect(hint).toHaveText('↑ Scroll up')
  await expect(page.locator('.entry-extra')).toBeInViewport()
  await page.locator('[data-action="start"]').click()
  await expect.poll(() => page.locator('#view').evaluate((view) => view.scrollTop)).toBe(0)
  await expect(page.locator('.round-top')).toBeInViewport()
  await page.setViewportSize({ width: 480, height: 854 })
  await expect(hint).toBeHidden()
  await fitsPhone(page)
})

test('long drawers advertise scrolling while their close action stays visible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.getByRole('button', { name: 'How to play' }).click()
  const hint = page.locator('#drawer-scroll-hint')
  await expect(hint).toHaveText('Scroll for more ↓')
  await expect(page.locator('#close-drawer')).toBeInViewport()
  await page.locator('#drawer-content').focus()
  await page.keyboard.press('End')
  await expect(hint).toHaveText('↑ Scroll up')
  await expect(page.locator('#close-drawer')).toBeInViewport()
  await page.locator('#close-drawer').click()
  await page.locator('[data-id="comparisons"]').click()
  await page.locator('#rule').click()
  await expect(page.locator('#drawer-content')).toBeFocused()
  await expect.poll(() => page.locator('#drawer-content').evaluate((content) => content.scrollTop)).toBe(0)
  await expect(hint).toHaveText('Scroll for more ↓')
})

for (const width of [320, 480]) {
  test(`vocabulary is grouped in Rule but not hidden recall at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./')
    await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
    await page.context().setOffline(true)
    await page.reload()
    for (const chapter of chapters) {
      await page.locator(`[data-id="${chapter.id}"]`).click()
      await page.locator('#rule').click()
      await expect(page.locator('.vocabulary dt')).toHaveText(chapter.vocabulary.map((entry) => entry.surface))
      await expect(page.locator('.vocabulary dd')).toHaveText(chapter.vocabulary.map((entry) => entry.meaning))
      await fitsPhone(page)
      await page.locator('#close-drawer').click()
      await page.locator('[data-action="start"]').click()
      await page.locator('#rule').click()
      await expect(page.locator('.vocabulary')).toHaveCount(0)
      await page.locator('#close-drawer').click()
      await finishSession(page, chapter)
      await page.locator('[data-action="home"]').click()
    }
  })
}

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
      for (const element of await page.locator('.role-slot, .tile').all()) {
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
    await readablePuzzle()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="place"][data-index="${index}"]`).click()
      await readablePuzzle()
    }
    await page.locator('[data-action="check"]').click()
    await fitsPhone(page)
  })
}
