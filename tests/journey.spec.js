import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone } from './helpers.js'

test.use({ baseURL: anchorURL })

async function openJourney(page, chapter) {
  await page.locator(`[data-id="${chapter.id}"]`).click()
  await page.locator('[data-action="journey"]').click()
}

async function lockAnchor(page) {
  for (let index = 0; index < 4; index++) {
    await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  }
  await page.locator('[data-action="builder-check"]').click()
  await expect(page.locator('.builder-feedback')).toContainText('Anchor complete')
}

async function matchPatterns(page, data) {
  for (let index = 0; index < 2; index++) {
    const sentence = await page.locator('.pattern-slot').evaluate((slot) => ({
      before: slot.previousSibling?.textContent ?? '', after: slot.nextSibling?.textContent ?? '',
    }))
    const source = data.sentences.find((item) => item.before === sentence.before && item.after === sentence.after)
    expect(source).toBeDefined()
    const choice = [source.valid_choice].flat()[0]
    await page.getByRole('button', { name: choice, exact: true }).click()
    await expect(page.locator('.pattern-why')).toHaveText(source.why)
    await expect(page.locator('.pattern-sentence > p[lang="fr"]')).toHaveText(source.before + choice + source.after)
    await fitsPhone(page)
    await page.locator('[data-action="pattern-next"]').click()
  }
}

async function proofread(page, chapter) {
  // Journey tests begin with no due reviews, so cards follow authoring order.
  for (const card of chapter.proofreader_cards) {
    for (const error of card.errors) {
      await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
      await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
    }
    await page.locator(`[data-action="${card.errors.length ? 'proof-check' : 'proof-valid'}"]`).click()
    await page.locator('[data-action="proof-next"]').click()
  }
}

async function goToMemory(page, chapter) {
  await lockAnchor(page)
  await page.locator('[data-action="builder-next"]').click()
  await expect(page.getByRole('heading', { name: 'Word slide', exact: true })).toBeVisible()
  await page.locator('[data-action="slide-next"]').click()
  const pattern = await patternOrder(page)
  await matchPatterns(page, chapter.pattern_match)
  await proofread(page, chapter)
  await expect(page.locator('.memory')).toBeVisible()
  return pattern
}

async function patternOrder(page) {
  return {
    choices: await page.locator('.pattern-choices button').allTextContents(),
    sentences: await page.locator('.pattern-sentence > p[lang="fr"]').allTextContents(),
  }
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  for (const chapter of chapters) {
    test(`guided journey ${chapter.id} fits ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('./')
      await openJourney(page, chapter)
      await expect(page.locator('.builder-bank button')).toHaveCount(
        chapter.word_sentence.target_tiles.length + chapter.word_sentence.distractor_tiles.length)
      await expect(page.locator('.meaning-prompt p')).toHaveText(chapter.word_sentence.en)
      await expect(page.locator('.meaning-prompt p')).toHaveAttribute('dir', 'ltr')
      await fitsPhone(page)
      await page.locator('[data-action="language"]').click()
      await expect(page.locator('.meaning-prompt p')).toHaveText(chapter.word_sentence.he)
      await expect(page.locator('.meaning-prompt p')).toHaveAttribute('dir', 'rtl')
      await fitsPhone(page)
      for (let index = 0; index < 4; index++) {
        await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
        await fitsPhone(page)
      }
      await page.locator('[data-action="builder-check"]').click()
      await fitsPhone(page)
      await page.locator('[data-action="builder-next"]').click()
      await expect(page.locator('.grid-tile')).toHaveCount(8)
      const pieces = await page.locator('.grid-tile').evaluateAll((tiles) =>
        [...tiles].sort((a, b) => Number(a.dataset.bit) - Number(b.dataset.bit)).map((tile) => tile.textContent))
      expect(pieces.join(' ')).toBe(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      await fitsPhone(page)
      await page.locator('[data-action="slide-next"]').click()
      await expect(page.locator('.pattern-sentence')).toHaveCount(1)
      await expect(page.locator('.pattern-choices button')).toHaveCount(2)
      await fitsPhone(page)
      await matchPatterns(page, chapter.pattern_match)
      await proofread(page, chapter)
      await expect(page.locator('.memory-card')).toHaveCount(12)
      await fitsPhone(page)
      const grid = await page.locator('.memory-card').evaluateAll((cards) => ({
        rows: new Set(cards.map((card) => card.offsetTop)).size,
        columns: new Set(cards.map((card) => card.offsetLeft)).size,
        readable: cards.every((card) => card.offsetHeight >= 48 && card.offsetWidth >= 48 &&
          parseFloat(getComputedStyle(card).fontSize) >= 14),
      }))
      expect(grid).toEqual({ rows: 4, columns: 3, readable: true })
      await page.locator('[data-action="memory-skip"]').click()
      await expect(page.getByText('CHAPTER PRACTICE COMPLETE', { exact: true })).toBeVisible()
      await fitsPhone(page)
      await page.reload()
      await expect(page.locator(`[data-id="${chapter.id}"] small`)).toHaveText('✓ Completed')
    })
  }
}

test('guided results offer a memory check and repeat the entire games without duplicate completions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  const chapter = chapters[0]
  await openJourney(page, chapter)
  await goToMemory(page, chapter)
  await page.locator('[data-action="memory-skip"]').click()
  await page.locator('[data-action="retrieve"]').click()
  await page.locator('#recall-answer').fill(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
  await page.locator('[data-action="retrieve-check"]').click()
  await expect(page.locator('.retrieval-feedback')).toContainText('without the model this time')
  await page.locator('[data-action="journey"]').click()
  await expect(page.locator('.builder-tray button')).toHaveCount(0)
  await goToMemory(page, chapter)
  await page.locator('[data-action="memory-skip"]').click()
  await fitsPhone(page)
  await page.locator('[data-action="journey"]').click()
  await expect(page.locator('.builder-tray button')).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')).completed))
    .toEqual([chapter.id])
})

test('builder rejects distractors and wrong order with only the matching rule, and tiles can be returned', async ({ page }) => {
  await page.goto('./')
  await openJourney(page, chapters[0])
  await page.locator('[data-action="builder-place"][data-index="4"]').click()
  await page.locator('[data-action="builder-check"]').click()
  await expect(page.locator('#drawer-content .rule-clause')).toHaveCount(1)
  await expect(page.locator('#drawer-content .highlight')).toHaveText(chapters[0].rule_clauses.future)
  await page.locator('#close-drawer').click()
  await page.locator('[data-action="builder-unplace"]').click()
  await expect(page.locator('[data-action="builder-place"][data-index="4"]')).toBeEnabled()
  for (const index of [1, 0, 2, 3]) await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  await page.locator('[data-action="builder-check"]').click()
  await expect(page.locator('#drawer-content .highlight')).toHaveText(chapters[0].rule_clauses.past)
  await page.locator('#close-drawer').click()
  for (let index = 3; index >= 0; index--) await page.locator(`[data-action="builder-unplace"][data-index="${index}"]`).click()
  await lockAnchor(page)
  const reviews = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-proofreader-v1')).queue)
  expect(reviews.map((item) => item.rule_tag).sort()).toEqual(['future', 'past'])
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved.completed).toEqual(['time_frames'])
})

test('builder guides incomplete recall and shows a readable sentence after success', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await openJourney(page, chapters[0])
  await page.locator('[data-action="builder-place"][data-index="0"]').click()
  await page.locator('[data-action="builder-check"]').click()
  await expect(page.locator('.builder-feedback')).toContainText('Place all four chunks, then check.')
  await expect(page.locator('#drawer')).not.toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('bc-french-proofreader-v1'))).toBeNull()
  for (let index = 1; index < 4; index++) {
    await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  }
  await page.locator('[data-action="builder-check"]').click()
  await expect(page.locator('.builder-result')).toHaveText(chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '))
  await expect(page.locator('.builder-bank, .builder-tray')).toHaveCount(0)
  await expect(page.locator('[data-action="builder-next"]')).toBeVisible()
  await fitsPhone(page)
})

test('pattern practice gives immediate feedback, allows retries, and advances one sentence at a time', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await openJourney(page, chapters[0])
  await lockAnchor(page)
  await page.locator('[data-action="builder-next"]').click()
  await page.locator('[data-action="slide-next"]').click()
  await expect(page.locator('.pattern-sentence')).toHaveCount(1)
  await expect(page.locator('[data-action="pattern-check"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hear the completed sentence' })).toHaveCount(0)
  const incorrect = page.getByRole('button', { name: 'joué', exact: true })
  await incorrect.focus()
  await page.keyboard.press('Space')
  await expect(incorrect).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(incorrect).toBeFocused()
  await expect(page.locator('.pattern-why')).toHaveCount(1)
  await expect(page.locator('.feedback')).toContainText('compare the words, then retry')
  await expect(page.locator('.pattern-slot')).toHaveText('___blank')
  await expect(page.locator('[data-action="pattern-next"]')).toHaveCount(0)
  await fitsPhone(page)
  const patternHistory = await page.evaluate(() => history.state.anchorNavigation)
  await page.locator('#rule').click()
  await expect(page.locator('#drawer-content .highlight')).toHaveText(chapters[0].rule_clauses.future)
  await page.locator('#close-drawer').click()
  await expect.poll(() => page.evaluate(() => history.state.anchorNavigation)).toBe(patternHistory)
  const correct = page.getByRole('button', { name: 'jouer', exact: true })
  await correct.focus()
  await expect(correct).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.feedback')).toContainText('Read the complete sentence aloud')
  await expect(correct).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Hear the completed sentence' })).toBeVisible()
  await expect(page.locator('[data-action="pattern-next"]')).toBeFocused()
  await fitsPhone(page)
  await page.locator('[data-action="pattern-next"]').click()
  await expect(page.locator('.pattern-slot')).toHaveText('___blank')
  await expect(page.locator('.pattern-why')).toHaveCount(0)
  await expect(page.locator('[data-action="pattern-next"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'jouer', exact: true }).click()
  await expect(page.locator('[data-action="pattern-next"]')).toBeVisible()
  await fitsPhone(page)
  const reviews = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-proofreader-v1')).queue)
  expect(reviews).toEqual([expect.objectContaining({ rule_tag: 'future', box: 0 })])
  await page.locator('[data-action="pattern-next"]').click()
  await expect(page.locator('.proofreader')).toBeVisible()
})

test('pattern practice preserves authored elision in the completed sentence', async ({ page }) => {
  await page.goto('./')
  const chapter = chapters.find((item) => item.pattern_match.choices.includes("n'"))
  await openJourney(page, chapter)
  await lockAnchor(page)
  await page.locator('[data-action="builder-next"]').click()
  await page.locator('[data-action="slide-next"]').click()
  await matchPatterns(page, chapter.pattern_match)
})

for (const answered of [false, true]) {
  test(`pattern practice can be skipped ${answered ? 'after an answer' : 'before answering'} without losing completion`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await openJourney(page, chapters[0])
    await lockAnchor(page)
    await page.locator('[data-action="builder-next"]').click()
    await page.locator('[data-action="slide-next"]').click()
    if (answered) await page.getByRole('button', { name: 'jouer', exact: true }).click()
    await fitsPhone(page)
    await page.locator('[data-action="pattern-skip"]').click()
    await expect(page.locator('.proofreader')).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')).completed))
      .toEqual(['time_frames'])
  })
}

test('Back from the builder preserves standalone study actions', async ({ page }) => {
  await page.goto('./')
  await openJourney(page, chapters[0])
  await page.goBack()
  await expect(page.locator('.entry')).toBeVisible()
  await expect(page.locator('#proof-controls')).toBeHidden()
  await expect(page.locator('#home')).toHaveText('‹ Chapters')
  await page.locator('[data-action="arrange"]').click()
  await expect(page.getByRole('heading', { name: 'Arrange the sentence' })).toBeVisible()
  await expect(page.locator('[data-action="slide-next"]')).toHaveCount(0)
  await page.goBack()
  await page.locator('[data-action="proofreader"]').click()
  await proofread(page, chapters[0])
  await expect(page.locator('.entry')).toBeVisible()
})

test('standalone study actions leave guided mode', async ({ page }) => {
  await page.goto('./')
  await openJourney(page, chapters[0])
  await goToMemory(page, chapters[0])
  await page.locator('[data-action="memory-skip"]').click()
  await expect(page.getByText('CHAPTER PRACTICE COMPLETE', { exact: true })).toBeVisible()
  await page.locator('[data-action="home"]').click()
  await page.locator(`[data-id="${chapters[0].id}"]`).click()
  await page.locator('[data-action="arrange"]').click()
  await expect(page.getByRole('heading', { name: 'Arrange the sentence' })).toBeVisible()
  await expect(page.locator('[data-action="slide-next"]')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('[data-action="journey"]')).toHaveText('Start chapter')
  await page.locator('[data-action="proofreader"]').click()
  await proofread(page, chapters[0])
  await expect(page.locator('.entry')).toBeVisible()
})

test('Forward keeps each proofreader note with its own round', async ({ page }) => {
  await page.goto('./')
  await page.locator(`[data-id="${chapters[0].id}"]`).click()
  await page.locator('[data-action="proofreader"]').click()
  await page.locator('#rule').click()
  await page.locator('#close-drawer').click()
  await expect(page.locator('#drawer')).toBeHidden()
  for (const error of chapters[0].proofreader_cards[0].errors) {
    await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
    await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
  }
  await page.locator('[data-action="proof-check"]').click()
  await page.locator('[data-action="proof-next"]').click()
  await expect(page.locator('.proofreader .round-top small')).toContainText('Note 2/')
  await page.goForward()
  await expect(page.locator('#drawer')).toBeVisible()
  await expect(page.locator('.proofreader .round-top small')).toContainText('Note 1/')
})

test('memory announces each revealed card', async ({ page }) => {
  await page.goto('./')
  await openJourney(page, chapters[0])
  await goToMemory(page, chapters[0])
  const card = page.locator('[data-action="memory-flip"][data-index="0"]')
  await card.click()
  await expect(page.locator('#announcement')).toHaveText(`Card 1: ${await card.textContent()}. Choose another card.`)
})

test('memory handles mismatches, prevents matching the same card, and completes all six pairs', async ({ page }) => {
  await page.goto('./')
  await openJourney(page, chapters[0])
  await goToMemory(page, chapters[0])
  const card = (index) => page.locator(`[data-action="memory-flip"][data-index="${index}"]`)
  await card(0).click()
  await card(0).click()
  await expect(page.locator('.memory-card[aria-pressed="true"]')).toHaveCount(1)
  const seen = new Map()
  for (let index = 0; index < 12; index++) {
    if (await card(index).getAttribute('aria-pressed') !== 'true') await card(index).click()
    seen.set((await card(index).textContent()).trim(), index)
  }
  await page.goBack()
  await page.locator('[data-action="proof-next"]').click()
  const first = seen.get(chapters[0].memory_pairs[0][0])
  const different = seen.get(chapters[0].memory_pairs[1][0])
  const mate = seen.get(chapters[0].memory_pairs[0][1])
  await card(first).click()
  await card(different).click()
  await expect(page.locator('.feedback')).toContainText('Not a pair')
  await expect(page.locator('.memory-card[aria-pressed="true"]')).toHaveCount(2)
  await card(mate).click()
  await expect(card(first)).toHaveAttribute('aria-pressed', 'false')
  await expect(card(different)).toHaveAttribute('aria-pressed', 'false')
  await expect(card(mate)).toHaveAttribute('aria-pressed', 'true')
  for (const pair of chapters[0].memory_pairs) {
    const first = card(seen.get(pair[0]))
    const second = card(seen.get(pair[1]))
    if (!await first.isDisabled()) {
      await first.click()
      if (!await second.isDisabled()) await second.click()
      if (!await first.isDisabled()) {
        await first.click()
        if (!await second.isDisabled()) await second.click()
      }
    }
  }
  await expect(page.locator('.memory-card.matched')).toHaveCount(12)
  await expect(page.locator('.feedback')).toHaveText('All six pairs found.')
  await fitsPhone(page)
  await page.locator('[data-action="journey-finish"]').click()
  await expect(page.getByText('CHAPTER PRACTICE COMPLETE', { exact: true })).toBeVisible()
})

test('daily uses the same seeded word pool and patterns', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T12:00:00') })
  await page.goto('./')
  await expect(page.locator('#thumb-zone button')).toHaveCount(1)
  await expect(page.locator('#thumb-zone button')).toHaveText('Daily · Start')
  await page.locator('[data-action="daily"]').click()
  const title = await page.locator('h1').textContent()
  const selected = chapters.find((item) => item.title === title)
  await page.locator('[data-action="journey"]').click()
  const firstBank = await page.locator('.builder-bank button').allTextContents()
  const firstPattern = await goToMemory(page, selected)
  await page.locator('[data-action="memory-skip"]').click()
  await expect(page.getByText('CHAPTER PRACTICE COMPLETE', { exact: true })).toBeVisible()
  await page.reload()
  await page.locator('[data-action="daily"]').click()
  await page.locator('[data-action="journey"]').click()
  expect(await page.locator('.builder-bank button').allTextContents()).toEqual(firstBank)
  await lockAnchor(page)
  await page.locator('[data-action="builder-next"]').click()
  await page.locator('[data-action="slide-next"]').click()
  expect(await patternOrder(page)).toEqual(firstPattern)
})

test('full guided journey plays offline with local review persistence and no unfinished-session save', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await openJourney(page, chapters[0])
  await page.locator('[data-action="builder-place"][data-index="0"]').click()
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  await page.reload()
  await openJourney(page, chapters[0])
  await expect(page.locator('.builder-tray button')).toHaveCount(0)
  await goToMemory(page, chapters[0])
  await page.locator('[data-action="memory-skip"]').click()
  await page.reload()
  await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
})

test('guided header anchor peeks work in every exercise and Back restores each round', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await openJourney(page, chapters[0])
  const peek = async () => {
    await page.getByRole('button', { name: 'Show anchor sentence for two seconds' }).click()
    await expect(page.locator('#peek')).toHaveText(chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '))
    await page.clock.fastForward(2000)
    await expect(page.locator('#peek')).toBeHidden()
  }
  await peek()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Game effects: Off' }).click()
  await expect(page.getByRole('button', { name: 'Game effects: On' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
  await lockAnchor(page)
  await page.locator('[data-action="builder-next"]').click()
  await peek()
  await page.locator('[data-action="slide-next"]').click()
  await peek()
  await matchPatterns(page, chapters[0].pattern_match)
  await peek()
  await proofread(page, chapters[0])
  await peek()
  await page.locator('[data-action="memory-flip"][data-index="0"]').click()
  await page.goBack()
  await expect(page.locator('.proofreader')).toBeVisible()
  await expect(page.locator('[data-action="proof-next"]')).toBeVisible()
  await page.goForward()
  await expect(page.locator('.memory-card[aria-pressed="true"]')).toHaveCount(1)
  await page.goBack()
  await page.goBack()
  await expect(page.locator('.pattern')).toBeVisible()
  await expect(page.locator('[data-action="pattern-next"]')).toBeVisible()
})

test.describe('guided exercise authoring validation', () => {
  test.use({ serviceWorkers: 'block' })
  for (const choice of ['joué', 'jouer']) {
    test(`pattern practice accepts ${choice} when both candidates are authored as valid`, async ({ page }) => {
      const chapter = structuredClone(chapters[0])
      chapter.pattern_match.sentences = chapter.pattern_match.sentences.map((sentence) => ({
        ...sentence, valid_choice: [...chapter.pattern_match.choices],
      }))
      await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
      await page.goto('./')
      await openJourney(page, chapter)
      await lockAnchor(page)
      await page.locator('[data-action="builder-next"]').click()
      await page.locator('[data-action="slide-next"]').click()
      await page.getByRole('button', { name: choice, exact: true }).click()
      await expect(page.locator('.feedback')).toContainText('Correct model')
      await expect(page.locator('.pattern-slot')).toHaveText(choice)
      await expect(page.locator('[data-action="pattern-next"]')).toBeVisible()
    })
  }

  test('short replacement anchors continue to patterns instead of creating an incomplete word grid', async ({ page }) => {
    const chapter = structuredClone(chapters[0])
    chapter.anchor_chunks = ['Tu', 'es', 'là', '.'].map((text) => ({ text, role: 'sentence part', rule_tag: 'present' }))
    chapter.vocabulary = []
    chapter.meaning = 'You are here.'
    chapter.word_sentence = {
      en: chapter.meaning, he: 'אתה כאן.', target_tiles: chapter.anchor_chunks.map((chunk) => chunk.text),
      distractor_tiles: ['est'], rule_tag: 'present', clause_index: 1,
    }
    await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
    await page.goto('./')
    await openJourney(page, chapter)
    await lockAnchor(page)
    await page.locator('[data-action="builder-next"]').click()
    await expect(page.locator('.pattern')).toBeVisible()
    await expect(page.locator('.grid-tile')).toHaveCount(0)
    await expect(page.locator('#announcement')).toContainText('fewer than eight words')
  })

  for (const [name, mutate, message] of [
    ['missing Hebrew', (c) => { delete c.word_sentence.he }, 'provide English and Hebrew'],
    ['wrong target', (c) => { c.word_sentence.target_tiles[0] = 'wrong' }, 'four exact anchor chunks'],
    ['too many tiles', (c) => { c.word_sentence.distractor_tiles.push('extra') }, 'one or two distinct near-miss'],
    ['three sentences', (c) => { c.pattern_match.sentences.push(c.pattern_match.sentences[0]) }, 'exactly two sentences'],
    ['invalid candidate', (c) => { c.pattern_match.sentences[0].valid_choice = 'wrong' }, 'valid candidate choices'],
    ['wrong memory size', (c) => { c.memory_pairs.pop() }, 'six pairs'],
  ]) {
    test(`reports ${name}`, async ({ page }) => {
      const chapter = structuredClone(chapters[0])
      mutate(chapter)
      await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
      await page.goto('./')
      await expect(page.getByRole('heading', { name: 'Practice content needs fixing' })).toBeVisible()
      await expect(page.locator('#view')).toContainText(message)
    })
  }
})
