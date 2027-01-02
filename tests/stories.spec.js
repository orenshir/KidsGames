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
        await expect(page.locator('.phrase-fr')).toHaveText(sentence.chunks.map((part) => part.fr))
        await expect(page.locator('.phrase-en').first()).toBeHidden()
        await page.getByRole('button', { name: 'Show English' }).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('.phrase-en')).toHaveText(sentence.chunks.map((part) => part.en))
        await expect(page.locator('.phrase-en').first()).toBeVisible()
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
    await page.getByRole('button', { name: 'Un renard', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.phrase-en').first()).toBeVisible()
    await fits(page)
    await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
    await page.getByRole('button', { name: 'renard', exact: true }).click()
    await page.getByRole('button', { name: 'Show meaning' }).click()
    await expect(page.locator('.recall-meaning')).toHaveText('fox')
    await fits(page)
    await page.getByRole('button', { name: 'Not yet' }).click()
    await expect(page.locator('#feedback')).toContainText('Say it in your head')
    await page.getByRole('button', { name: 'Show meaning' }).click()
    await page.getByRole('button', { name: 'Got it' }).click()
    await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible()
    await expect(page.locator('#view')).toContainText('0 of 1 first time')
    await fits(page)
  })
}

test('word views are automatic and English stays hidden until tapped', async ({ page }) => {
  await page.goto('./branching-stories/')
  expect((await memory(page)).words.renard).toBe(1)
  const phrase = page.locator('.phrase').first()
  await phrase.click()
  await expect(phrase).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.phrase-en').nth(1)).toBeHidden()
  await phrase.click()
  await expect(page.locator('.phrase-en').first()).toBeHidden()
  expect((await memory(page)).words.renard).toBe(1)
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.getByRole('button', { name: 'Previous sentence' }).click()
  expect((await memory(page)).words.renard).toBe(2)
  await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
  await expect(page.locator('.memory-words div').filter({ hasText: 'renard' })).toHaveText('renard2 views')
  await page.getByRole('button', { name: 'Back to reading' }).click()
  expect((await memory(page)).words.renard).toBe(2)
  await page.reload()
  expect((await memory(page)).words.renard).toBe(3)
  await expect(page.locator('.phrase-en').first()).toBeHidden()
})

test('meaning recall is a say-then-reveal self-check that only records first-try knowledge', async ({ page, context }) => {
  await page.goto('./branching-stories/')
  await expect(page.locator('#status')).toContainText('Saved for offline')
  await context.setOffline(true)
  const fox = unitKey(story.sentences[0].chunks[0].words[1])
  const openFox = async () => {
    await page.getByRole('button', { name: 'Memory bank', exact: true }).click()
    await page.locator(`[data-check="${fox}"]`).click()
    await expect(page.locator('.recall-word')).toHaveText('renard')
    await expect(page.locator('#view')).not.toContainText('fox')
    await expect(page.locator('input, textarea')).toHaveCount(0)
  }
  const answer = async (name) => {
    await page.getByRole('button', { name: 'Show meaning' }).click()
    await page.getByRole('button', { name }).click()
  }
  await openFox()
  await answer('Got it')
  expect((await memory(page)).recalled[fox]).toBe(true)
  await openFox()
  await answer('Not yet')
  expect((await memory(page)).recalled[fox]).toBeUndefined()
  await answer('Got it')
  expect((await memory(page)).recalled[fox]).toBeUndefined()
  await page.getByRole('button', { name: 'Again' }).click()
  await answer('Got it')
  expect((await memory(page)).recalled[fox]).toBe(true)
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
  await expect(page.locator('.phrase-fr')).toHaveText(story.sentences[1].chunks.map((part) => part.fr))
})
