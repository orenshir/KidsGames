import { expect, test } from '@playwright/test'
import { stories, story } from '../branching-stories/content.js'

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
  const sentence = await page.locator('.story-sentence').boundingBox()
  expect(sentence.y).toBeGreaterThanOrEqual(boxes.header)
  expect(sentence.y + sentence.height).toBeLessThanOrEqual(boxes.height)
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
        await page.getByRole('button', { name: 'Show English' }).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#translation')).toBeVisible()
        await expect(page.locator('.translation-pair')).toHaveCount(sentence.chunks.length)
        expect(await page.locator('.translation-pair [lang="fr"]').allTextContents()).toEqual(sentence.chunks.map((part) => part.fr))
        expect(await page.locator('.translation-pair [lang="en"]').allTextContents()).toEqual(sentence.chunks.map((part) => part.en))
        await fits(page)
        await page.getByRole('button', { name: index === item.sentences.length - 1 ? 'Finish story' : 'Next sentence' }).click()
      }
      await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
    }
  })
  test(`stories remain untracked and readable offline at ${width}px`, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled') } })
    })
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./branching-stories/')
    await expect(page.locator('.story-sentence')).toHaveText(story.sentences[0].fr)
    await page.getByRole('button', { name: 'Show English' }).click()
    await expect(page.locator('.translation-pair')).toHaveCount(story.sentences[0].chunks.length)
    await expect(page.locator('#view')).not.toContainText('Memory bank')
    await fits(page)
  })
}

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
    await page.clock.fastForward(10000)
    await expect(page.locator('.story-sentence')).toHaveText(story.sentences[0].fr)
    expect(await page.evaluate(() => localStorage.getItem('french-paths-memory-v1'))).toBeNull()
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
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: 'Back to practice' }).click()
  await expect(page.locator('#readout-status')).toHaveText('Readout paused')
  await page.evaluate(() => window.currentReadout.onend())
  await expect(page.locator('.story-sentence')).toHaveText(stories[2].sentences[0].fr)
  await page.getByRole('button', { name: 'Stop readout' }).click()
  await page.clock.fastForward(70000)
  await expect(page.locator('.story-sentence')).toHaveText(stories[2].sentences[0].fr)
  await expect(page.getByRole('button', { name: 'Next sentence' })).toBeVisible()
})

test('readout pauses and can retry when narration fails', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [{ lang: 'fr-CA', localService: true }],
      speak: (utterance) => { window.currentReadout = utterance },
      cancel: () => {},
    } })
  })
  await page.goto('./branching-stories/')
  await page.getByRole('button', { name: 'Readout from start' }).click()
  await page.evaluate(() => window.currentReadout.onerror())
  await expect(page.locator('#speech-note')).toContainText('could not be spoken')
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
  await expect(page.locator('.story-sentence')).toHaveText(story.sentences[0].fr)
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.evaluate(() => window.currentReadout.onend())
  await expect(page.locator('.story-sentence')).toHaveText(story.sentences[1].fr)
})
