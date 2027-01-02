import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, finishSession } from './helpers.js'

test.use({ baseURL: anchorURL })

test.describe('native sentence speech', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.speechTest = {
        voices: [
          { name: 'Remote French', lang: 'fr-CA', localService: false },
          { name: 'French', lang: 'fr-FR', localService: true },
          { name: 'Canadian French', lang: 'fr-CA', localService: true },
          { name: 'Remote English', lang: 'en-CA', localService: false },
          { name: 'English', lang: 'en-US', localService: true },
          { name: 'Canadian English', lang: 'en-CA', localService: true },
        ],
        spoken: [],
        cancellations: 0,
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: class { constructor(text) { this.text = text } },
        configurable: true,
      })
      Object.defineProperty(window, 'speechSynthesis', {
        value: Object.assign(new EventTarget(), {
          getVoices: () => window.speechTest.voices,
          speak: (sentence) => {
            window.speechTest.last = sentence
            window.speechTest.spoken.push({ text: sentence.text, lang: sentence.lang, voice: sentence.voice.name })
          },
          cancel: () => { window.speechTest.cancellations++ },
        }),
        configurable: true,
      })
    })
  })

  test('speaks the exact sentence on tap, prefers local Canadian French, and stops before recall', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await expect(page.getByRole('button', { name: 'Hear the chapter sentence' })).toHaveCount(0)
    await page.locator('[data-id="time_frames"]').click()
    const speaker = page.getByRole('button', { name: 'Hear the chapter sentence' })
    await fitsPhone(page)
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
    expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
    await speaker.click()
    const expected = {
      text: chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '),
      lang: 'fr-CA', voice: 'Canadian French',
    }
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([expected])
    await speaker.click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
    await page.locator('[data-action="start"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
    await expect(speaker).toHaveCount(0)
    await finishSession(page, chapters[0])
    await speaker.click()
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([expected, expected, expected])
    await page.locator('[data-action="home"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)
  })

  test('pattern practice speaks only correct sentences and stops playback before the next sentence', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="journey"]').click()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
    }
    for (const action of ['builder-check', 'builder-next', 'slide-next']) {
      await page.locator(`[data-action="${action}"]`).click()
    }
    const speaker = page.getByRole('button', { name: 'Hear the completed sentence' })
    await expect(speaker).toHaveCount(0)
    await page.getByRole('button', { name: 'joué', exact: true }).click()
    await expect(speaker).toHaveCount(0)
    await page.getByRole('button', { name: 'jouer', exact: true }).click()
    await speaker.click()
    const sentence = await page.locator('.pattern-sentence > p[lang="fr"]').textContent()
    expect(await page.evaluate(() => window.speechTest.spoken))
      .toEqual([{ text: sentence, lang: 'fr-CA', voice: 'Canadian French' }])
    const cancellations = await page.evaluate(() => window.speechTest.cancellations)
    await page.locator('[data-action="pattern-next"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(cancellations + 1)
    await expect(speaker).toHaveCount(0)
    await fitsPhone(page)
  })

  test('retrieval hides speakers until comparison and stops speech on retry and rule review', async ({ page }) => {
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await page.locator('[data-action="retrieve"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
    await expect(page.locator('.listen')).toHaveCount(0)
    await page.locator('#rule').click()
    await expect(page.locator('#drawer .listen, #drawer .vocabulary')).toHaveCount(0)
    await page.locator('#close-drawer').click()
    await page.locator('[data-action="retrieve-reveal"]').click()
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await page.locator('[data-action="retrieve"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
    await expect(page.locator('.listen, .result-sentence')).toHaveCount(0)
  })

  test('speaks the sentence from guided journey results', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="journey"]').click()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
    }
    for (const action of ['builder-check', 'builder-next', 'slide-next']) {
      await page.locator(`[data-action="${action}"]`).click()
    }
    await page.locator('[data-action="pattern-skip"]').click()
    for (const card of chapters[0].proofreader_cards) {
      for (const error of card.errors) {
        await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
        await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
      }
      await page.locator(`[data-action="${card.errors.length ? 'proof-check' : 'proof-valid'}"]`).click()
      await page.locator('[data-action="proof-next"]').click()
    }
    await page.locator('[data-action="memory-skip"]').click()
    await fitsPhone(page)
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    expect(await page.evaluate(() => window.speechTest.spoken.map((item) => item.text)))
      .toEqual([chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' ')])
  })

  test('stops sentence speech when browser navigation leaves study or results', async ({ page }) => {
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Petit Ancrage' })).toBeVisible()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
    await page.goForward()
    await page.locator('[data-action="start"]').click()
    await finishSession(page, chapters[0])
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await page.goBack()
    await expect(page.locator('[data-action="check"]')).toBeVisible()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
  })

  test('word cards speak on tap without moving non-neighbours and stop speech when skipped', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="arrange"]').click()
    const board = () => page.locator('.sentence-grid > *').evaluateAll((cells) =>
      cells.map((cell) => cell.dataset.bit ?? null))
    const before = await board()
    const still = page.locator('.grid-tile[data-movable="false"]').first()
    const firstWord = await still.textContent()
    await still.click()
    expect(await board()).toEqual(before)
    const moving = page.locator('.grid-tile[data-movable="true"]').first()
    const nextWord = await moving.textContent()
    const bit = await moving.getAttribute('data-bit')
    const colour = await moving.evaluate((tile) => getComputedStyle(tile).backgroundColor)
    expect(await page.locator('.grid-tile').evaluateAll((tiles) =>
      new Set(tiles.map((tile) => getComputedStyle(tile).backgroundColor)).size)).toBeGreaterThanOrEqual(4)
    await moving.click()
    expect(await board()).not.toEqual(before)
    await expect(page.locator(`.grid-tile[data-bit="${bit}"]`)).toHaveCSS('background-color', colour)
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual(
      [firstWord, nextWord].map((text) => ({ text, lang: 'fr-CA', voice: 'Canadian French' })))
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
    await fitsPhone(page)
    await page.locator('[data-action="start"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
    await expect(page.locator('[data-action="check"]')).toBeVisible()
  })

  test('word cards report missing voices and cancel delayed speech when leaving the grid', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.clock.install()
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="journey"]').click()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
    }
    await page.locator('[data-action="builder-check"]').click()
    await page.locator('[data-action="builder-next"]').click()
    await page.evaluate(() => { window.speechTest.voices = [] })
    await page.locator('.grid-tile[data-movable="false"]').first().click()
    await page.clock.fastForward(2000)
    await expect(page.locator('#speech-note')).toContainText('Your browser has not provided any speech voices')
    await fitsPhone(page)
    await page.locator('.grid-tile[data-movable="false"]').first().click()
    await page.locator('[data-action="slide-next"]').click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
  })

  test('guided word slide plays only the latest tapped phrase after voices load', async ({ page }) => {
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('[data-action="journey"]').click()
    for (let index = 0; index < 4; index++) {
      await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
    }
    await page.locator('[data-action="builder-check"]').click()
    await page.locator('[data-action="builder-next"]').click()
    await page.evaluate(() => { window.speechTest.voices = [] })
    const cards = page.locator('.grid-tile[data-movable="false"]')
    await cards.nth(0).click()
    const text = await cards.nth(1).textContent()
    await cards.nth(1).click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'Canadian French', lang: 'fr-CA', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
      text, lang: 'fr-CA', voice: 'Canadian French',
    }])
    await expect(page.locator('#speech-note')).toBeHidden()
    await page.locator('[data-action="slide-next"]').click()
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
  })

  for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
    test(`reads exact explanations offline by keyboard without exposing recall at ${viewport.width}px`, async ({ page, context }) => {
      await page.setViewportSize(viewport)
      await page.goto('./')
      await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
      await page.evaluate(() => navigator.serviceWorker.ready)
      await context.setOffline(true)
      await page.reload()
      await page.locator('[data-id="time_frames"]').click()
      await page.locator('#rule').click()
      const reader = page.locator('.rule-clause').filter({ hasText: chapters[0].rule_clauses.past })
        .getByRole('button', { name: 'Read explanation', exact: true })
      expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
      await reader.focus()
      await page.keyboard.press('Enter')
      expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
        text: chapters[0].rule_clauses.past, lang: 'en-CA', voice: 'Canadian English',
      }])
      const bounds = await reader.boundingBox()
      expect(bounds.height).toBeGreaterThanOrEqual(48)
      expect(bounds.y).toBeGreaterThanOrEqual(0)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      await fitsPhone(page)
      await page.locator('#close-drawer').click()
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
      await page.locator('[data-action="start"]').click()
      await page.locator('#rule').click()
      await expect(page.getByRole('button', { name: 'Read explanation' })).toHaveCount(0)
      await page.locator('#close-drawer').click()
      await finishSession(page, chapters[0])
      await page.locator('#rule').click()
      await expect(page.getByRole('button', { name: 'Read explanation' }).first()).toBeVisible()
    })

    test(`French Scroll reads flipped explanations and stops on flip and navigation at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('../french-scroll/')
      const article = page.locator('#feed article').nth(1)
      await article.scrollIntoViewIfNeeded()
      const reader = article.getByRole('button', { name: 'Read explanation', exact: true })
      await expect(reader).toBeHidden()
      await article.getByRole('button', { name: 'Flip for meaning' }).click()
      await reader.focus()
      await page.keyboard.press('Enter')
      expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
        text: chapters[0].rule_clauses.past, lang: 'en-CA', voice: 'Canadian English',
      }])
      const bounds = await reader.boundingBox()
      expect(bounds.height).toBeGreaterThanOrEqual(48)
      expect(bounds.y).toBeGreaterThanOrEqual(0)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
      await article.getByRole('button', { name: 'Flip to French' }).click()
      await expect(reader).toBeHidden()
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
      await article.getByRole('button', { name: 'Flip for meaning' }).click()
      await reader.click()
      await page.selectOption('#topic', 'questions')
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
    })

    test(`speaks Rule examples and vocabulary without exposing recall at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('./')
      await page.locator('[data-id="time_frames"]').click()
      await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
      await page.locator('#rule').click()
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
      for (const chunk of chapters[0].anchor_chunks) {
        await page.getByRole('button', { name: `Hear example: ${chunk.text}`, exact: true }).click()
      }
      for (const entry of chapters[0].vocabulary) {
        const speaker = page.getByRole('button', { name: `Hear vocabulary: ${entry.surface}`, exact: true })
        await speaker.click()
        const bounds = await speaker.boundingBox()
        expect(bounds.width).toBeGreaterThanOrEqual(48)
        expect(bounds.height).toBeGreaterThanOrEqual(48)
        expect(bounds.y).toBeGreaterThanOrEqual(0)
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      }
      expect(await page.evaluate(() => window.speechTest.spoken.map((item) => item.text))).toEqual([
        chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '),
        ...chapters[0].anchor_chunks.map((chunk) => chunk.text),
        ...chapters[0].vocabulary.map((entry) => entry.surface),
      ])
      await fitsPhone(page)
      await page.locator('#close-drawer').click()
      await expect(page.locator('#drawer')).not.toBeVisible()
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(8)
      await page.locator('[data-action="start"]').click()
      await expect(page.locator('#view [data-action="listen"]')).toHaveCount(0)
      await page.locator('#rule').click()
      await expect(page.locator('#drawer-content [data-action="listen"]')).toHaveCount(0)
    })

    test(`speaks only locked-in builders and validated notes at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('./')
      await page.locator('[data-id="time_frames"]').click()
      await page.locator('[data-action="journey"]').click()
      await expect(page.locator('[data-action="listen"]')).toHaveCount(0)
      for (let index = 0; index < 4; index++) {
        await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
      }
      await page.locator('[data-action="builder-check"]').click()
      await fitsPhone(page)
      await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
      expect(await page.evaluate(() => window.speechTest.spoken.map((item) => item.text)))
        .toEqual([chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' ')])
      await page.locator('[data-action="builder-next"]').click()
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
      await expect(page.locator('[data-action="listen"]')).toHaveCount(0)
      await page.locator('#home').click()
      await page.locator('[data-id="time_frames"]').click()
      await page.locator('[data-action="proofreader"]').click()
      for (const card of chapters[0].proofreader_cards) {
        await expect(page.locator('[data-action="listen"]')).toHaveCount(0)
        for (const error of card.errors) {
          await page.locator(`[data-action="proof-token"][data-index="${error.token_index}"]`).click()
          await page.locator(`[data-action="proof-fix"][data-index="${error.fixes.indexOf(error.correct_fix)}"]`).click()
        }
        await expect(page.locator('[data-action="listen"]')).toHaveCount(0)
        await page.locator(`[data-action="${card.errors.length ? 'proof-check' : 'proof-valid'}"]`).click()
        await fitsPhone(page)
        await page.getByRole('button', { name: 'Hear the validated note' }).click()
        const text = card.tokens.map((token, index) =>
          card.errors.find((error) => error.token_index === index)?.correct_fix ?? token).join(' ')
        expect(await page.evaluate(() => window.speechTest.spoken.at(-1).text)).toBe(text)
        await page.locator('[data-action="proof-next"]').click()
      }
      expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)
    })
  }

  test('explanation reader reports missing English voices, retries locally, and cancels delayed reading on close', async ({ page }) => {
    await page.clock.install()
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('#rule').click()
    await page.evaluate(() => {
      window.speechTest.voices = [
        { name: 'Remote English', lang: 'en-CA', localService: false },
        { name: 'Canadian French', lang: 'fr-CA', localService: true },
      ]
    })
    const reader = page.getByRole('button', { name: 'Read explanation', exact: true }).first()
    const notice = page.locator('#drawer-speech-note')
    await reader.click()
    await page.clock.fastForward(2000)
    await expect(notice).toContainText('No on-device English voice is ready')
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
    await reader.click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'English', lang: 'en-US', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
      text: chapters[0].rule_clauses.past, lang: 'en-US', voice: 'English',
    }])
    await page.evaluate(() => window.speechTest.last.onerror())
    await expect(notice).toContainText('The sentence could not be spoken')
    await page.evaluate(() => { window.speechTest.voices = [] })
    await reader.click()
    await page.locator('#close-drawer').click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'English', lang: 'en-US', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(1)
  })

  test('keeps delayed speech and errors in the Rule drawer and cancels them on close', async ({ page }) => {
    await page.clock.install()
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.locator('#rule').click()
    const status = page.locator('#drawer').getByRole('status')
    await expect(status).toHaveCount(1)
    await expect(status).toHaveAttribute('aria-live', 'polite')
    await expect(status.locator('#drawer-speech-note')).toBeHidden()
    await page.evaluate(() => { window.speechTest.voices = [] })
    await page.getByRole('button', { name: 'Hear vocabulary: Hier', exact: true }).click()
    await expect(status).toHaveText('Loading on-device French voices…')
    await expect(status).toBeVisible()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'English', lang: 'en-CA', localService: true })
    })
    await page.clock.fastForward(2000)
    await expect(status).toContainText('No on-device French voice is ready')
    await fitsPhone(page)
    await page.getByRole('button', { name: 'Hear vocabulary: Hier', exact: true }).click()
    await expect(status).toHaveText('Loading on-device French voices…')
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken.map((item) => item.text))).toEqual(['Hier'])
    await expect(status).toHaveCount(1)
    await expect(status.locator('#drawer-speech-note')).toBeHidden()
    await page.evaluate(() => window.speechTest.last.onerror({ error: 'synthesis-failed' }))
    await expect(status).toContainText('The sentence could not be spoken')
    await expect(status).toBeVisible()
    await fitsPhone(page)
    await expect(page.locator('#speech-note')).toBeHidden()
    await page.evaluate(() => { window.speechTest.voices = [] })
    await page.getByRole('button', { name: 'Hear vocabulary: Hier', exact: true }).click()
    await page.locator('#close-drawer').click()
    await expect(page.locator('#drawer')).not.toBeVisible()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken.map((item) => item.text))).toEqual(['Hier'])
  })

  test('reports missing local voices, retries when ready, and reports speech failures', async ({ page }) => {
    await page.goto('./')
    await page.locator('[data-id="questions"]').click()
    await page.evaluate(() => {
      window.speechTest.voices = [
        { name: 'Remote French', lang: 'fr-CA', localService: false },
        { name: 'English', lang: 'en-CA', localService: true },
      ]
    })
    const speaker = page.getByRole('button', { name: 'Hear the chapter sentence' })
    await speaker.click()
    await expect(page.locator('#speech-note')).toContainText('No on-device French voice is ready')
    await fitsPhone(page)
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
    })
    await speaker.click()
    await expect(page.locator('#speech-note')).toBeHidden()
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
      text: chapters[4].anchor_chunks.map((chunk) => chunk.text).join(' '),
      lang: 'fr-FR', voice: 'French',
    }])
    await page.evaluate(() => window.speechTest.last.onerror({ error: 'synthesis-failed' }))
    await expect(page.locator('#speech-note')).toContainText('The sentence could not be spoken')
    await expect(page.locator('#announcement')).toContainText('The sentence could not be spoken')
    await fitsPhone(page)
    await page.locator('[data-action="start"]').click()
    await finishSession(page, chapters[4])
    await speaker.click()
    await page.evaluate(() => window.speechTest.last.onerror({ error: 'synthesis-failed' }))
    await fitsPhone(page)
  })

  test('plays delayed voices after one tap without repeating on voice updates', async ({ page }) => {
    await page.clock.install()
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.evaluate(() => { window.speechTest.voices = [] })
    const speaker = page.getByRole('button', { name: 'Hear the chapter sentence' })
    await speaker.click()
    await expect(page.locator('#speech-note')).toHaveText('Loading on-device French voices…')
    await page.evaluate(() => {
      window.speechTest.voices = [{ name: 'Remote French', lang: 'fr-CA', localService: false }]
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    await expect(page.locator('#speech-note')).toHaveText('Loading on-device French voices…')
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'Canadian French', lang: 'fr-CA', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    await expect(page.locator('#speech-note')).toBeHidden()
    await page.evaluate(() => window.speechSynthesis.dispatchEvent(new Event('voiceschanged')))
    await page.clock.fastForward(2500)
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
      text: chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '),
      lang: 'fr-CA', voice: 'Canadian French',
    }])
  })

  test('speech notices never clip study content on the smallest phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./')
    await page.locator('[data-id="preferences_reasons"]').click()
    await page.evaluate(() => { window.speechTest.voices = [{ name: 'English', lang: 'en-CA', localService: true }] })
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await expect(page.locator('#speech-note')).toContainText('No on-device French voice is ready')
    await expect(page.locator('#view-scroll-hint')).toHaveText('Scroll for more ↓')
    await page.locator('#view').evaluate((view) => { view.scrollTop = view.scrollHeight })
    await expect(page.locator('.entry-extra')).toBeInViewport()
    const sizes = await page.locator('.role-slot').evaluateAll((buttons) =>
      buttons.map((button) => ({ height: button.clientHeight, content: button.scrollHeight })))
    for (const size of sizes) expect(size.content).toBeLessThanOrEqual(size.height + 1)
    await expect(page.locator('[data-action="start"]')).toBeInViewport()
  })

  test('plays after one tap when a voice becomes available without a voice update event', async ({ page }) => {
    await page.clock.install()
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.evaluate(() => { window.speechTest.voices = [] })
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
    })
    await page.clock.fastForward(2000)
    await expect(page.locator('#speech-note')).toBeHidden()
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([{
      text: chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '),
      lang: 'fr-FR', voice: 'French',
    }])
  })

  test('reports an empty browser voice list and cancels discovery before recall', async ({ page }) => {
    await page.goto('./')
    await page.locator('[data-id="time_frames"]').click()
    await page.evaluate(() => { window.speechTest.voices = [] })
    const speaker = page.getByRole('button', { name: 'Hear the chapter sentence' })
    await speaker.click()
    await expect(page.locator('#speech-note')).toContainText('Your browser has not provided any speech voices')
    await fitsPhone(page)
    await speaker.click()
    await expect(page.locator('#speech-note')).toHaveText('Loading on-device French voices…')
    await page.locator('[data-action="start"]').click()
    await page.evaluate(() => {
      window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
      window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
    })
    expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([])
    await expect(page.locator('#announcement')).not.toContainText('A French voice is ready')
    await finishSession(page, chapters[0])
    await expect(page.locator('#speech-note')).toBeHidden()
  })

  test('unsupported devices show a notice and still allow recall', async ({ page }) => {
    await page.goto('./')
    await page.evaluate(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }))
    await page.locator('[data-id="time_frames"]').click()
    await page.getByRole('button', { name: 'Hear the chapter sentence' }).click()
    await expect(page.locator('#speech-note')).toContainText('Text-to-speech is unavailable on this device')
    await page.locator('[data-action="start"]').click()
    await finishSession(page, chapters[0])
  })
})
