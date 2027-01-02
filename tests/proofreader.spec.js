import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone } from './helpers.js'

test.use({ baseURL: anchorURL })

const REVIEW_KEY = 'bc-french-proofreader-v1'
const PROGRESS_KEY = 'bc-french-anchor-progress-v1'
const token = (page, index) => page.locator(`[data-action="proof-token"][data-index="${index}"]`)
const savedReviews = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), REVIEW_KEY)

async function openProofreader(page, chapter = chapters[0]) {
  await page.locator(`[data-id="${chapter.id}"]`).click()
  await page.getByRole('button', { name: 'Busted!', exact: true }).click()
  await expect(page.locator('.proofreader')).toBeVisible()
}

async function repair(page, error) {
  await token(page, error.token_index).click()
  await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
}

async function fitsProofreader(page, viewport) {
  await fitsPhone(page)
  const feedback = await page.locator('.proof-feedback').evaluate((node) => ({
    height: node.clientHeight, content: node.scrollHeight,
  }))
  expect(feedback.content).toBeLessThanOrEqual(feedback.height + 1)
  const layout = await page.locator('.proof-note').evaluate((note) => ({
    rows: new Set([...note.querySelectorAll('button')].map((button) =>
      Math.round(button.getBoundingClientRect().top))).size,
    horizontalOverflow: note.scrollWidth > note.clientWidth,
    verticalOverflow: note.scrollHeight > note.clientHeight,
  }))
  expect(layout.horizontalOverflow).toBeFalsy()
  expect(layout.verticalOverflow).toBeFalsy()
  if (viewport.width === 480) {
    expect(layout.rows).toBeGreaterThanOrEqual(2)
    expect(layout.rows).toBeLessThanOrEqual(3)
  }
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  for (const chapter of chapters) {
    test(`proofreads ${chapter.id} at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('./')
      await openProofreader(page, chapter)
      await fitsProofreader(page, viewport)
      const card = chapter.proofreader_cards[0]
      await expect(page.locator('.proof-context')).toContainText(`Find ${card.errors.length} trap`)
      const sizes = await page.locator('.proof-token').evaluateAll((buttons) =>
        buttons.map((button) => ({ width: button.offsetWidth, height: button.offsetHeight })))
      for (const size of sizes) {
        expect(size.width).toBeGreaterThanOrEqual(48)
        expect(size.height).toBeGreaterThanOrEqual(48)
      }
      if (viewport.width === 480) {
        const ratio = await page.locator('.proofreader').evaluate((node) =>
          node.getBoundingClientRect().height / document.querySelector('#app').getBoundingClientRect().height)
        expect(ratio).toBeGreaterThanOrEqual(.8)
      }
      for (const error of card.errors) {
        await token(page, error.token_index).click()
        await expect(page.locator('.repair-dock button')).toHaveCount(3)
        const heights = await page.locator('.repair-dock button').evaluateAll((buttons) => buttons.map((b) => b.offsetHeight))
        expect(heights.every((height) => height >= 48)).toBeTruthy()
        await fitsProofreader(page, viewport)
        const wrong = error.fixes.findIndex((fix) => fix !== error.correct_fix)
        await page.locator(`[data-action="proof-fix"][data-index="${wrong}"]`).click()
        await expect(page.locator('.proof-feedback .rule-clause.highlight')).toHaveText(chapter.rule_clauses[card.rule_tag])
        await expect(page.locator('.proof-fix')).toHaveText(error.one_line_rule)
        await fitsProofreader(page, viewport)
        await page.locator('#rule').click()
        await expect(page.locator('#drawer-content .rule-clause')).toHaveCount(1)
        await expect(page.locator('#drawer-content .highlight')).toHaveText(chapter.rule_clauses[card.rule_tag])
        await page.locator('#close-drawer').click()
        await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
        await expect(token(page, error.token_index)).toHaveClass(/repaired/)
        await fitsProofreader(page, viewport)
      }
      await page.locator('[data-action="proof-check"]').click()
      await expect(page.locator('.proof-feedback')).toHaveText(card.clean_explanation)
      await expect(page.locator('.repair-dock')).toBeHidden()
      await fitsProofreader(page, viewport)
      await page.locator('[data-action="proof-next"]').click()
      const clean = chapter.proofreader_cards[1]
      await expect(page.locator('.proof-context')).toContainText('Clean note — tap Valid')
      await fitsProofreader(page, viewport)
      await token(page, 0).click()
      await expect(page.locator('.proof-feedback .rule-clause.highlight')).toHaveText(chapter.rule_clauses[clean.rule_tag])
      await fitsProofreader(page, viewport)
      await page.locator('[data-action="proof-valid"]').click()
      await expect(page.locator('.proof-feedback')).toHaveText(clean.clean_explanation)
      await expect(page.locator('.proof-score')).toContainText('Streak: 0 · Points: 0')
      await fitsProofreader(page, viewport)
      await page.locator('[data-action="proof-next"]').click()
      await expect(page.locator('.entry')).toBeVisible()
      expect(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY)).toBeNull()
    })
  }
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`proofreader feedback fits longer explanations at ${viewport.width}px`, async ({ page }) => {
    const explanations = {
      avoir_vs_etre_states: 'Use être (to be) with a describing word: il est fatigué (he is tired), elle est fatiguée (she is tired), elles sont fatiguées (they are tired).',
      negation_sandwich: "When saying you do not have something, un, une, or des usually changes to de: j'ai un vélo (I have a bike) → je n'ai pas de vélo (I don't have a bike).",
      preferences_reasons: 'The word for who changes the liking word: je préfère (I prefer), nous préférons (we prefer). After it, keep marcher (to walk) or danser (to dance) just as it is.',
      comparisons: 'The describing word matches the person or group it describes: Paul est grand (Paul is tall), Marie est grande (Marie is tall), elles sont grandes (they are tall).',
    }
    const content = structuredClone(chapters)
    for (const chapter of content) {
      if (explanations[chapter.id]) chapter.rule_clauses[chapter.proofreader_cards[0].rule_tag] = explanations[chapter.id]
    }
    await page.route('**/puzzles.json', (route) => route.fulfill({ json: content }))
    await page.setViewportSize(viewport)
    await page.goto('./')
    for (const id of Object.keys(explanations)) {
      const chapter = content.find((item) => item.id === id)
      await openProofreader(page, chapter)
      for (const error of chapter.proofreader_cards[0].errors) {
        await token(page, error.token_index).click()
        const wrong = error.fixes.findIndex((fix) => fix !== error.correct_fix)
        await page.locator(`[data-action="proof-fix"][data-index="${wrong}"]`).click()
        await expect(page.locator('.proof-feedback .rule-clause.highlight')).toHaveText(chapter.rule_clauses[chapter.proofreader_cards[0].rule_tag])
        await fitsProofreader(page, viewport)
        await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
        await expect(token(page, error.token_index)).toHaveClass(/repaired/)
        await fitsProofreader(page, viewport)
      }
      await page.locator('[data-action="proof-check"]').click()
      await fitsProofreader(page, viewport)
      await page.locator('#home').click()
    }
  })
}

test('proofreader rejects premature checks and false clean claims without revealing unrelated rules', async ({ page }) => {
  await page.goto('./')
  await openProofreader(page, chapters[2])
  await page.locator('[data-action="proof-valid"]').click()
  await expect(page.locator('.proof-feedback')).toContainText('This note has a trap')
  await expect(page.locator('.proof-feedback .highlight')).toHaveCount(1)
  await repair(page, chapters[2].proofreader_cards[0].errors[0])
  await page.locator('[data-action="proof-check"]').click()
  await expect(page.locator('.proof-feedback')).toContainText('still a trap')
  await expect(page.locator('[data-action="proof-next"]')).toHaveCount(0)
  await repair(page, chapters[2].proofreader_cards[0].errors[1])
  await page.locator('[data-action="proof-check"]').click()
  await expect(page.locator('[data-action="proof-next"]')).toBeVisible()
})

test('proofreader streaks and points are session-only, with gentle penalties for wild taps', async ({ page }) => {
  await page.goto('./')
  await openProofreader(page)
  await repair(page, chapters[0].proofreader_cards[0].errors[0])
  await page.locator('[data-action="proof-check"]').click()
  await expect(page.locator('.proof-score')).toHaveText('Streak: 1 · Points: 10')
  await page.locator('[data-action="proof-next"]').click()
  await token(page, 0).click()
  await expect(page.locator('.proof-score')).toHaveText('Streak: 0 · Points: 9')
  await expect(page.locator('.proof-feedback')).toContainText('already valid')
  await expect(page.locator('.repair-dock')).toBeHidden()
  await page.locator('[data-action="proof-check"]').click()
  await expect(page.locator('[data-action="proof-valid"]')).toBeVisible()
  await page.locator('[data-action="proof-valid"]').click()
  await expect(page.locator('.proof-score')).toHaveText('Streak: 0 · Points: 9')
  const saved = await savedReviews(page)
  expect(saved).toEqual({ queue: [expect.objectContaining({ chapter_id: 'time_frames', rule_tag: 'present', box: 0 })] })
  expect(saved).not.toHaveProperty('streak')
  expect(saved).not.toHaveProperty('points')
  await page.reload()
  await openProofreader(page)
  await expect(page.locator('.proof-score')).toHaveText('Streak: 0 · Points: 0')
  await expect(page.locator('.proof-context')).toContainText('Clean note')
})

test('proofreader persists missed rules once, prioritizes due cards, and advances Leitner boxes on later success', async ({ page }) => {
  const now = new Date('2026-12-25T12:00:00Z').getTime()
  await page.clock.install({ time: now })
  await page.addInitScript(({ key, now }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      queue: [{ chapter_id: 'time_frames', rule_tag: 'present', box: 2, due: now - 1 }],
    }))
  }, { key: REVIEW_KEY, now })
  await page.goto('./')
  await openProofreader(page)
  await expect(page.locator('.proof-context')).toContainText('Clean note')
  await page.locator('[data-action="proof-valid"]').click()
  let review = (await savedReviews(page)).queue[0]
  expect(review).toMatchObject({ rule_tag: 'present', box: 3 })
  expect(review.due).toBeGreaterThanOrEqual(now + 7 * 86400000)
  await page.locator('[data-action="proof-next"]').click()
  await token(page, 0).click()
  await token(page, 0).click()
  expect((await savedReviews(page)).queue).toHaveLength(2)
  await page.reload()
  await openProofreader(page)
  await expect(page.locator('.proof-context')).toContainText('future')
  await repair(page, chapters[0].proofreader_cards[0].errors[0])
  await page.locator('[data-action="proof-check"]').click()
  review = (await savedReviews(page)).queue.find((item) => item.rule_tag === 'future')
  expect(review.box).toBe(1)
  expect(review.due).toBeGreaterThanOrEqual(now + 86400000)
  // Reopening the same due-future rule today must not promote it again.
  await page.locator('#home').click()
  await openProofreader(page)
  await repair(page, chapters[0].proofreader_cards[0].errors[0])
  await page.locator('[data-action="proof-check"]').click()
  expect((await savedReviews(page)).queue.find((item) => item.rule_tag === 'future')).toEqual(review)
})

test('proofreader uses existing sound and two-second anchor controls and restores navigation', async ({ page }) => {
  await page.goto('./')
  await openProofreader(page)
  await expect(page.locator('.micro-header button')).toHaveCount(4)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Game effects: Off', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Game effects: On', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
  await page.getByRole('button', { name: 'Show anchor sentence for two seconds' }).click()
  await expect(page.locator('#peek')).toHaveText(chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '))
  await expect(page.locator('#peek')).toBeHidden({ timeout: 3500 })
  await token(page, 4).click()
  await page.goBack()
  await expect(page.locator('.entry')).toBeVisible()
  await page.goForward()
  await expect(page.locator('.repair-dock')).toBeVisible()
  await page.getByRole('button', { name: 'Home / Chapters' }).click()
  await expect(page.locator('.home-screen')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Apps' })).toBeVisible()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})

test('proofreader still plays with denied storage and reports session-only rule reviews', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Blocked', 'SecurityError') }
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('./')
  await openProofreader(page)
  await token(page, 0).click()
  await expect(page.locator('.proof-score')).toContainText('Reviews session-only')
  await repair(page, chapters[0].proofreader_cards[0].errors[0])
  await page.locator('[data-action="proof-check"]').click()
  await expect(page.locator('[data-action="proof-next"]')).toBeVisible()
})

for (const denial of ['startup', 'after startup']) {
  test(`proofreader handles storage getter denial ${denial}`, async ({ page }) => {
    const denyStorage = () => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => { throw new DOMException('Blocked', 'SecurityError') },
      })
    }
    if (denial === 'startup') await page.addInitScript(denyStorage)
    await page.goto('./')
    if (denial === 'after startup') await page.evaluate(denyStorage)
    await openProofreader(page)
    await token(page, 0).click()
    await expect(page.locator('.proof-score')).toContainText('Reviews session-only')
    await repair(page, chapters[0].proofreader_cards[0].errors[0])
    await page.locator('[data-action="proof-check"]').click()
    await expect(page.locator('[data-action="proof-next"]')).toBeVisible()
  })
}

test('proofreader rule reviews reset only after two separate confirmation taps', async ({ page }) => {
  await page.goto('./')
  await openProofreader(page)
  await token(page, 0).click()
  await page.locator('#home').click()
  await page.locator('[data-action="progress"]').click()
  await page.locator('[data-action="reset"]').click()
  expect((await savedReviews(page)).queue).toHaveLength(1)
  await page.locator('#close-drawer').click()
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('[data-action="reset"]')).toHaveText('Reset Progress')
  await page.locator('[data-action="reset"]').click()
  await page.locator('[data-action="reset"]').click()
  expect(await savedReviews(page)).toEqual({ queue: [] })
})

test('proofreader punctuation repairs show spaces explicitly and the entire deck works offline at a subpath', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  for (const chapter of chapters) {
    await openProofreader(page, chapter)
    const card = chapter.proofreader_cards[0]
    for (const error of card.errors) {
      await token(page, error.token_index).click()
      if (chapter.id === 'questions') {
        await expect(page.locator('.repair-dock')).toContainText('␠?')
        await expect(page.locator('.repair-dock')).toContainText('?')
      }
      await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
    }
    await page.locator('[data-action="proof-check"]').click()
    await page.locator('[data-action="proof-next"]').click()
    await page.locator('[data-action="proof-valid"]').click()
    await expect(page.locator('.proof-score')).toContainText('Streak: 2 · Points: 20')
    await page.locator('#home').click()
  }
})

test.describe('proofreader content validation', () => {
  test.use({ serviceWorkers: 'block' })
  for (const [name, mutate, message] of [
    ['missing deck', (c) => { delete c.proofreader_cards }, 'provide at least two proofreader cards'],
    ['unknown rule', (c) => { c.proofreader_cards[0].rule_tag = 'missing' }, 'rule_tag must name a rule_clauses entry'],
    ['mismatched clause', (c) => { c.proofreader_cards[0].clause_index = 0 }, 'index must match rule_tag'],
    ['out-of-range token', (c) => { c.proofreader_cards[0].errors[0].token_index = 99 }, 'provide a unique index into tokens'],
    ['missing repair', (c) => { c.proofreader_cards[0].errors[0].correct_fix = 'missing' }, 'correct_fix must be a repair'],
    ['duplicate repair', (c) => { c.proofreader_cards[0].errors[0].fixes = ['a', 'a', 'b'] }, 'provide three distinct repairs'],
    ['missing clean card', (c) => { c.proofreader_cards[1] = { ...c.proofreader_cards[0], id: 'another' } }, 'include a clean note'],
  ]) {
    test(`reports ${name}`, async ({ page }) => {
      const chapter = structuredClone(chapters[0])
      mutate(chapter)
      await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
      await page.goto('./')
      await expect(page.getByRole('heading', { name: 'Practice content needs fixing' })).toBeVisible()
      await expect(page.locator('#view')).toContainText(`proofreader_cards`)
      await expect(page.locator('#view')).toContainText(message)
    })
  }
})
