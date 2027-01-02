import { expect, test } from '@playwright/test'
import { stories, story, unitKey } from '../branching-stories/content.js'

const memoryKey = 'french-paths-memory-v1'
const memory = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), memoryKey)

async function fits(page) {
  const boxes = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
    main: document.querySelector('main').scrollWidth,
    available: document.querySelector('main').clientWidth,
    header: document.querySelector('header').getBoundingClientRect().height,
    footer: document.querySelector('footer').getBoundingClientRect().bottom,
    height: innerHeight,
  }))
  expect(boxes.width).toBeLessThanOrEqual(boxes.viewport)
  expect(boxes.main).toBeLessThanOrEqual(boxes.available)
  expect(boxes.header).toBeLessThanOrEqual(48)
  expect(boxes.footer).toBeLessThanOrEqual(boxes.height)
  for (const button of await page.locator('footer button').all()) await expect(button).toBeInViewport()
}

for (const width of [320, 480]) {
  test(`all stories follow a linear translated sequence offline at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./branching-stories/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    for (const item of stories) {
      await page.locator('#leave').click()
      await page.locator(`[data-story="${item.id}"]`).click()
      for (const [index, sentence] of item.sentences.entries()) {
        await expect(page.locator('.story-sentence')).toHaveText(sentence.fr)
        await expect(page.locator('[data-choice], .word-legend, [data-word]')).toHaveCount(0)
        await page.getByRole('button', { name: 'Translate whole sentence' }).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#translation')).toHaveText(sentence.en)
        await fits(page)
        await page.getByRole('button', { name: index === item.sentences.length - 1 ? 'Finish story' : 'Next sentence' }).click()
      }
      await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
    }
  })
  test(`word meanings and recall fit offline with enlarged text at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./branching-stories/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    const browser = await context.newCDPSession(page)
    await browser.send('Page.setFontSizes', { fontSizes: { standard: 24 } })
    await context.setOffline(true)
    await page.reload()
    await page.getByRole('button', { name: 'Meaning of renard', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#word-meaning')).toHaveText('renard — fox')
    await fits(page)
    await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
    await page.getByRole('button', { name: 'renard', exact: true }).click()
    await page.locator('#answer').fill('dog')
    await page.keyboard.press('Enter')
    await expect(page.locator('#feedback')).toContainText('Not quite')
    await fits(page)
    await page.getByRole('button', { name: 'Try again', exact: true }).click()
    await expect(page.locator('#answer')).toBeFocused()
    await page.locator('#answer').fill('fox')
    await page.keyboard.press('Enter')
    await expect(page.locator('#feedback')).toContainText('Practised with help')
    await fits(page)
  })
}

test('word views are automatic and repeated English is revealed only on request', async ({ page }) => {
  await page.goto('./branching-stories/')
  expect((await memory(page)).words.renard).toBe(1)
  await page.getByRole('button', { name: 'Show English', exact: true }).click()
  await expect(page.locator('#translation')).toHaveText(story.sentences[0].en)
  await page.getByRole('button', { name: 'Meaning of renard', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#word-meaning')).toHaveText('renard — fox')
  await page.getByText('Phrase meanings', { exact: true }).click()
  await page.locator('.phrases button').first().click()
  await expect(page.locator('#word-meaning')).toHaveText('Un renard — A fox')
  expect((await memory(page)).words.renard).toBe(1)
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.getByRole('button', { name: 'Previous sentence' }).click()
  expect((await memory(page)).words.renard).toBe(2)
  await page.getByRole('button', { name: 'Show English', exact: true }).click()
  await expect(page.locator('#translation')).not.toContainText('fox')
  const phrase = page.getByRole('button', { name: 'Show meaning of Un renard', exact: true })
  await phrase.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#translation')).toContainText('A fox')
  await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
  await expect(page.locator('.memory-words div').filter({ hasText: 'renard' })).toHaveText('renard2 views')
  await page.getByRole('button', { name: 'Back to reading' }).click()
  expect((await memory(page)).words.renard).toBe(2)
  await page.reload()
  expect((await memory(page)).words.renard).toBe(3)
  await page.getByRole('button', { name: 'Show English', exact: true }).click()
  await expect(page.locator('#translation')).not.toContainText('fox')
  await page.getByRole('button', { name: 'Translate whole sentence' }).click()
  await expect(page.locator('#translation')).toHaveText(story.sentences[0].en)
})

test('meaning recall shows French, accepts English, and separates help from independent recall', async ({ page, context }) => {
  await page.goto('./branching-stories/')
  await expect(page.locator('#status')).toContainText('Saved for offline')
  await context.setOffline(true)
  const fox = unitKey(story.sentences[0].chunks[0].words[1])
  const openFox = async () => {
    await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
    await page.locator(`[data-check="${fox}"]`).click()
    await expect(page.locator('.recall-word')).toHaveText('renard')
    await expect(page.locator('#view')).not.toContainText('fox')
  }
  await openFox()
  await page.locator('#answer').fill('dog')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Not quite')
  await expect(page.locator('#feedback')).toContainText('fox')
  await page.locator('#answer').fill('fox')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Practised with help')
  expect((await memory(page)).recalled[fox]).toBeUndefined()
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(page.locator('#answer')).toHaveValue('')
  await openFox()
  await page.locator('#answer').fill('  FOX. ')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Recalled this time')
  expect((await memory(page)).recalled[fox]).toBe(true)
  await openFox()
  await page.getByRole('button', { name: 'Show meaning', exact: true }).click()
  await page.locator('#answer').fill('fox')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Practised with help')
  expect((await memory(page)).recalled[fox]).toBeUndefined()
  await page.reload()
  await openFox()
  await page.locator('#answer').fill('fox')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Another word' }).click()
  await expect(page.locator('#answer')).toHaveValue('')
  await expect(page.locator('#feedback')).toBeEmpty()
  await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
  await page.getByRole('button', { name: 'Reset memory', exact: true }).click()
  expect((await memory(page)).words.renard).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Keep memory', exact: true }).click()
  await page.getByRole('button', { name: 'Reset memory', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm reset', exact: true }).click()
  expect(await memory(page)).toEqual({ words: {}, units: {}, recalled: {} })
  await fits(page)
})

test('storage failure is visible and does not block automatic memory or reading', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled') } })
  })
  await page.goto('./branching-stories/')
  await expect(page.locator('#memory-note')).toContainText('Memory saving unavailable')
  await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
  await expect(page.locator('.memory-words div').filter({ hasText: 'renard' })).toContainText('1 view')
  await page.getByRole('button', { name: 'Back to reading' }).click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await expect(page.locator('.story-sentence')).toHaveText(story.sentences[1].fr)
})

for (const width of [320, 480]) {
  test(`readout allows manual reading through every story offline without speech at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.addInitScript(() => { window.SpeechSynthesisUtterance = undefined })
    await page.clock.install()
    await page.goto('./branching-stories/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    await page.getByRole('button', { name: 'Readout from start' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#speech-note')).toContainText('unavailable')
    await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
    const views = (await memory(page)).words.renard
    await page.clock.fastForward(10000)
    await expect(page.locator('.story-sentence')).toHaveText(story.sentences[0].fr)
    expect((await memory(page)).words.renard).toBe(views)
    await page.getByRole('button', { name: 'Turn narration off' }).click()
    for (const item of stories) {
      for (const sentence of item.sentences) {
        await expect(page.locator('.story-sentence')).toHaveText(sentence.fr)
        await fits(page)
        await page.getByRole('button', { name: 'Next sentence' }).click()
      }
    }
    await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
  })
}

test('readout advances immediately after narration, supports jumps and stops on exit', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
    const synthesis = {
      getVoices: () => [{ lang: 'fr-CA', localService: true }],
      speak: (utterance) => { window.currentReadout = utterance },
      cancel: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synthesis })
  })
  await page.clock.install()
  await page.goto('./branching-stories/')
  await page.getByRole('button', { name: 'Readout from start' }).click()
  expect(await page.evaluate(() => window.currentReadout.text)).toBe(story.sentences[0].fr)
  await page.clock.fastForward(10000)
  await expect(page.locator('.story-sentence')).toHaveText(story.sentences[0].fr)
  for (const [index, sentence] of story.sentences.entries()) {
    await expect(page.locator('.story-sentence')).toHaveText(sentence.fr)
    await page.evaluate(() => window.currentReadout.onend())
    const next = story.sentences[index + 1] || stories[1].sentences[0]
    await expect(page.locator('.story-sentence')).toHaveText(next.fr)
  }
  await expect(page.locator('.story-sentence')).toHaveText(stories[1].sentences[0].fr)
  await page.getByRole('button', { name: 'Next story' }).click()
  await expect(page.locator('.story-sentence')).toHaveText(stories[2].sentences[0].fr)
  await page.getByRole('button', { name: 'Speech settings' }).click()
  await page.getByRole('button', { name: 'Back to practice' }).click()
  await expect(page.locator('#readout-status')).toHaveText('Readout paused')
  await page.evaluate(() => window.currentReadout.onend())
  await expect(page.locator('.story-sentence')).toHaveText(stories[2].sentences[0].fr)
  await page.getByRole('button', { name: 'Stop readout' }).click()
  await page.clock.fastForward(70000)
  await expect(page.locator('.story-sentence')).toHaveText(stories[2].sentences[0].fr)
  await expect(page.getByRole('button', { name: 'Next sentence' })).toBeVisible()
})
