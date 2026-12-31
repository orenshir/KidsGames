import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, solveStep, finishSession } from './helpers.js'

test.use({ baseURL: anchorURL })

test('loads all eight chapters and real PNG manifest icons at a subpath', async ({ page, request }) => {
  const failures = []
  page.on('response', (response) => { if (response.status() >= 400) failures.push(response.url()) })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Petit Ancrage' })).toBeVisible()
  await expect(page.locator('.chapter')).toHaveCount(8)
  await expect(page.locator('.mode-picker button')).toHaveCount(0)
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

test('curriculum contains only short key sentences and English explanations', () => {
  expect(chapters).toHaveLength(8)
  expect(new Set(chapters.map((chapter) => chapter.id)).size).toBe(8)
  for (const chapter of chapters) {
    expect(chapter.micro_rule.split(/\s+/).length).toBeGreaterThanOrEqual(12)
    expect(chapter.micro_rule.split(/\s+/).length).toBeLessThanOrEqual(24)
    expect(chapter.anchor_chunks).toHaveLength(4)
    for (const chunk of chapter.anchor_chunks) expect(chapter.rule_clauses[chunk.rule_tag]).toBeTruthy()
    expect(chapter.meaning).toBeTruthy()
    expect(chapter).not.toHaveProperty('mutator_rounds')
    expect(chapter).not.toHaveProperty('busted_cards')
    const sentence = chapter.anchor_chunks.map((chunk) => chunk.text).join(' ')
    const words = sentence.split(/\s+/).filter((word) => /\p{L}/u.test(word))
    expect(words.length, `${chapter.id}: ${sentence}`).toBeLessThanOrEqual(14)
  }
})

test.describe('native sentence speech', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.speechTest = {
        voices: [
          { name: 'Remote French', lang: 'fr-CA', localService: false },
          { name: 'French', lang: 'fr-FR', localService: true },
          { name: 'Canadian French', lang: 'fr-CA', localService: true },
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

for (const chapter of chapters) {
    test(`completes ${chapter.id} with one exact recall at 320×640`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto('./')
      await fitsPhone(page)
      await page.locator(`[data-action="chapter"][data-id="${chapter.id}"]`).click()
      await expect(page.getByRole('heading', { name: 'The concept' })).toBeVisible()
      await expect(page.locator('.rule-card')).toContainText(chapter.micro_rule)
      await expect(page.locator('.meaning')).toContainText(chapter.meaning)
      await fitsPhone(page)
      await page.locator('[data-action="start"]').click()
      await expect(page.locator('.anchor-slots, .meaning, .rule-card')).toHaveCount(0)
      const bank = await page.locator('.tile-bank button').allTextContents()
      expect([...bank].sort()).toEqual(chapter.anchor_chunks.map((chunk) => chunk.text).sort())
      expect(bank).not.toEqual(chapter.anchor_chunks.map((chunk) => chunk.text))
      await finishSession(page, chapter)
      await expect(page.locator('.result-sentence')).toHaveText(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      await expect(page.locator('.results')).not.toContainText(/stars|streak|accuracy|score|peeks/i)
      await expect(page.locator('.meaning')).toContainText(chapter.meaning)
      await expect(page.locator('.rule-card')).toContainText(chapter.micro_rule)
      await expect(page.locator('[data-action="next"], [data-action="cycle"], [data-action="busted"]')).toHaveCount(0)
      await fitsPhone(page)
      await page.reload()
      await expect(page.locator(`[data-id="${chapter.id}"] small`)).toHaveText('✓ Completed')
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
      expect(saved).not.toHaveProperty('stars')
      expect(saved).not.toHaveProperty('queue')
      expect(saved).not.toHaveProperty('daily')
    })
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`optional sentence grid has eight pieces and solvable shuffles at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./')
    for (const chapter of chapters) {
      await page.locator(`[data-id="${chapter.id}"]`).click()
      await fitsPhone(page)
      await page.locator('[data-action="arrange"]').click()
      await expect(page.locator('.sentence-grid > *')).toHaveCount(9)
      await expect(page.locator('.grid-tile')).toHaveCount(8)
      await expect(page.locator('.empty-cell')).toHaveCount(1)
      const board = await page.locator('.sentence-grid > *').evaluateAll((cells) =>
        cells.map((cell) => cell.dataset.bit === undefined ? null : Number(cell.dataset.bit)))
      const pieces = await page.locator('.grid-tile').evaluateAll((tiles) =>
        tiles.map((tile) => ({ index: Number(tile.dataset.bit), text: tile.textContent })))
      expect(pieces.sort((a, b) => a.index - b.index).map((piece) => piece.text).join(' '))
        .toBe(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      expect(board).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, null])
      const empty = board.indexOf(null)
      await expect(page.locator('.empty-cell')).toContainText(
        `Empty cell, row ${Math.floor(empty / 3) + 1}, column ${empty % 3 + 1}`)
      const numbers = board.filter((bit) => bit !== null)
      const inversions = numbers.reduce((sum, bit, index) =>
        sum + numbers.slice(index + 1).filter((other) => other < bit).length, 0)
      expect(inversions % 2).toBe(0)
      for (const tile of await page.locator('.grid-tile').all()) {
        const cell = Number(await tile.getAttribute('data-index'))
        const adjacent = Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) + Math.abs(cell % 3 - empty % 3) === 1
        await expect(tile).toBeEnabled()
        await expect(tile).toHaveAttribute('data-movable', String(adjacent))
        expect((await tile.boundingBox()).height).toBeGreaterThanOrEqual(48)
      }
      await fitsPhone(page)
      const tile = page.locator('.grid-tile[data-movable="true"]').first()
      const movedBit = await tile.getAttribute('data-bit')
      const movedFrom = Number(await tile.getAttribute('data-index'))
      await tile.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator(`.grid-tile[data-index="${empty}"]`)).toHaveAttribute('data-bit', movedBit)
      await expect(page.locator(`.grid-tile[data-index="${empty}"]`)).toBeFocused()
      const moved = [...board]
      ;[moved[empty], moved[movedFrom]] = [moved[movedFrom], moved[empty]]
      await page.locator('#rule').click()
      await page.goBack()
      await expect(page.locator('.sentence-grid')).toBeVisible()
      await page.goBack()
      await expect(page.locator('[data-action="arrange"]')).toBeVisible()
      await page.goForward()
      expect(await page.locator('.sentence-grid > *').evaluateAll((cells) =>
        cells.map((cell) => cell.dataset.bit === undefined ? null : Number(cell.dataset.bit)))).toEqual(moved)
      await page.locator('#anchor').click()
      await expect(page.locator('#peek')).toHaveText(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      await page.getByRole('button', { name: 'Skip to recall', exact: true }).click()
      await expect(page.locator('#peek')).toBeHidden()
      await expect(page.locator('[data-action="check"]')).toBeVisible()
      expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
      await page.locator('#home').click()
    }
  })
}

async function solveGrid(page, target, bits) {
  const board = await page.locator('.sentence-grid > *').evaluateAll((cells) =>
    cells.map((cell) => cell.dataset.bit === undefined ? 8 : Number(cell.dataset.bit)))
  const distance = (cells) => cells.reduce((sum, bit, cell) => {
    if (bit === 8) return sum
    const goal = target.indexOf(bit)
    return sum + Math.abs(Math.floor(goal / 3) - Math.floor(cell / 3)) + Math.abs(goal % 3 - cell % 3)
  }, 0)
  const queue = [{ cells: board, moves: [], cost: distance(board) }]
  const visited = new Map([[board.join(), 0]])
  let solution
  while (queue.length && visited.size < 200000) {
    queue.sort((a, b) => b.cost - a.cost)
    const current = queue.pop()
    if (!distance(current.cells)) { solution = current.moves; break }
    const empty = current.cells.indexOf(8)
    for (let cell = 0; cell < 9; cell++) {
      if (Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) + Math.abs(cell % 3 - empty % 3) !== 1) continue
      const next = [...current.cells]
      ;[next[cell], next[empty]] = [next[empty], next[cell]]
      const moves = [...current.moves, cell]
      if (bits && next[8] === 8 && next.slice(0, 8).every((bit, index) => bits[bit] === bits[index]) &&
          next.join() !== target.join()) continue
      if ((visited.get(next.join()) ?? Infinity) <= moves.length) continue
      visited.set(next.join(), moves.length)
      queue.push({ cells: next, moves, cost: moves.length + distance(next) })
    }
  }
  expect(solution).toBeDefined()
  for (const cell of solution) await page.locator(`[data-action="slide"][data-index="${cell}"]`).click()
}

test('solving the optional sentence grid leads to recall without awarding completion', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="arrange"]').click()
  await solveGrid(page, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  await expect(page.locator('.feedback')).toContainText('Sentence arranged')
  await expect(page.locator('[data-action="start"]')).toBeFocused()
  expect(await page.locator('.grid-tile').allTextContents()).toEqual(
    await page.locator('.grid-tile').evaluateAll((tiles) =>
      [...tiles].sort((a, b) => Number(a.dataset.bit) - Number(b.dataset.bit)).map((tile) => tile.textContent)))
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  await fitsPhone(page)
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).toBeVisible()
})

test('guided word slide instructions and completion lead to pattern practice, not recall', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="journey"]').click()
  for (let index = 0; index < 4; index++) {
    await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  }
  await page.locator('[data-action="builder-check"]').click()
  await page.locator('[data-action="builder-next"]').click()
  await expect(page.locator('.feedback')).toContainText('skip to pattern practice')
  await solveGrid(page, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  await expect(page.locator('.feedback')).toContainText('continue to pattern practice')
  await expect(page.locator('#announcement')).toHaveText('Sentence arranged. Ready for pattern practice.')
  await expect(page.locator('[data-action="slide-next"]')).toBeFocused()
  await page.locator('[data-action="slide-next"]').click()
  await expect(page.locator('.pattern')).toBeVisible()
})

test('recall retries and reminders have no penalties, and reset requires two taps', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('[data-action="check"]').click()
  await expect(page.locator('.feedback')).toContainText('Place all four chunks')
  for (const index of [1, 0, 2, 3]) await page.locator(`[data-action="place"][data-index="${index}"]`).click()
  await page.locator('[data-action="check"]').click()
  await expect(page.locator('.feedback')).toContainText('Try the order you studied')
  await expect(page.locator('.results')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  for (let index = 3; index >= 0; index--) await page.locator(`[data-action="unplace"][data-index="${index}"]`).click()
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

test('leaving an unfinished recall does not complete or persist it', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="questions"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('[data-action="place"][data-index="0"]').click()
  await page.locator('#home').click()
  await page.reload()
  await expect(page.locator('[data-id="questions"] small')).toHaveText('Study · recall')
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
})

test('browser back and forward navigate study, recall, and results without saving unfinished play', async ({ page }) => {
  await page.goto('./')
  const url = page.url()
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await page.locator('[data-action="place"][data-index="0"]').click()
  await page.locator('#anchor').click()
  await page.goBack()
  await expect(page.locator('.entry')).toBeVisible()
  await expect(page.locator('#peek')).toBeHidden()
  await page.goForward()
  await expect(page.locator('.sentence-well button')).toHaveCount(1)
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  await page.locator('[data-action="unplace"]').click()
  await finishSession(page, chapters[0])
  await page.goBack()
  await expect(page.locator('.gameplay')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.entry')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.home-screen')).toBeVisible()
  await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
  expect(page.url()).toBe(url)
})

test('browser back dismisses drawers and explicit navigation does not leave stale drawer entries', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  const entryState = await page.evaluate(() => history.state)
  await page.locator('#rule').click()
  await page.goBack()
  await expect(page.locator('#drawer')).not.toBeVisible()
  await expect(page.locator('.entry')).toBeVisible()
  await page.goForward()
  await expect(page.locator('#drawer')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => history.state)).toEqual(entryState)
  await page.goBack()
  await expect(page.locator('.home-screen')).toBeVisible()
  await page.locator('[data-action="daily"]').click()
  await expect(page.locator('.eyebrow')).toContainText('DAILY')
  await page.locator('[data-action="start"]').click()
  await page.locator('#home').click()
  await page.goBack()
  await expect(page.locator('.gameplay')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.eyebrow')).toContainText('DAILY')
  await page.locator('#home').click()
  const homeState = await page.evaluate(() => history.state)
  await page.locator('[data-action="progress"]').click()
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.locator('#close-drawer').click()
  await expect.poll(() => page.evaluate(() => history.state)).toEqual(homeState)
})

test('a chapter opened from Progress replaces the drawer in browser history', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[0])
  await page.locator('[data-action="home"]').click()
  await page.locator('[data-action="progress"]').click()
  await page.locator('#drawer-content [data-id="time_frames"]').click()
  await expect(page.locator('#drawer')).not.toBeVisible()
  await expect(page.locator('.entry')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.home-screen')).toBeVisible()
  await expect(page.locator('#drawer')).not.toBeVisible()
  await page.goForward()
  await expect(page.locator('.entry')).toBeVisible()
  await page.reload()
  await expect(page.locator('.home-screen')).toBeVisible()
})

test('storage denial still allows play and synthesized sound toggling', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Blocked', 'SecurityError') }
    Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') }
  })
  await page.goto('./')
  await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
  await page.locator('[data-action="progress"]').click()
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#close-drawer').click()
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await solveStep(page, chapters[0])
})

test('malformed saved progress repairs storage after the next successful save', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bc-french-anchor-progress-v1', '{malformed')
  })
  await page.goto('./')
  await expect(page.getByText('Progress is session-only', { exact: true })).toBeVisible()
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).not.toContainText('Progress is session-only')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).toEqual({ completed: ['time_frames'], sound: false })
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
        completed: ['time_frames', 'time_frames'], stars: 5, sound: true,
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
  await page.locator('[data-action="check"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).toContainText('No schedule, no timer.')
  await page.reload()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bc-french-anchor-progress-v1')))
  expect(saved).toEqual({ completed: ['time_frames'], sound: true })
  await expect(page.locator('[data-id="time_frames"] small')).toHaveText('✓ Completed')
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})

test('caches every chapter, prunes old app caches, and completes a session offline', async ({ page, context, request }) => {
  const worker = await request.get('./sw.js')
  expect(worker.ok()).toBeTruthy()
  const cacheDeclaration = (await worker.text()).match(/^const CACHE_NAME = ['"]([^'"]+)['"]/m)
  expect(cacheDeclaration).not.toBeNull()
  await page.goto('./')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await page.evaluate(async () => {
    await caches.open('petit-ancrage-old')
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
  expect(keys.filter((key) => key.startsWith('petit-ancrage-'))).toEqual([cacheDeclaration[1]])
  expect(keys).not.toContain('petit-ancrage-old')
  expect(keys).toContain('another-app-cache')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.chapter')).toHaveCount(8)
  await page.locator('[data-id="pronoun_order"]').click()
  await page.locator('[data-action="arrange"]').click()
  await expect(page.locator('.grid-tile')).toHaveCount(8)
  await page.getByRole('button', { name: 'Skip to recall', exact: true }).click()
  await finishSession(page, chapters[7])
  await expect(page.locator('.result-sentence')).toHaveText(chapters[7].anchor_chunks.map((chunk) => chunk.text).join(' '))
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

test('game effects in Progress remain in sync when reopening the drawer and reloading', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveText('Game effects: Off')
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#sound')).toHaveText('Game effects: On')
  await page.locator('#close-drawer').click()
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveText('Game effects: On')
  await page.reload()
  await page.locator('[data-action="progress"]').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
})

test.describe('replaceable sentence content', () => {
  test.use({ serviceWorkers: 'block' })

  const replacement = () => ({
    ...JSON.parse(JSON.stringify(chapters[0])
      .replaceAll('jou', 'dans').replaceAll('"past"', '"completed_action"')),
    id: 'new_sentence',
    vocabulary: undefined,
    title: 'Dance at the park',
    learning_goal: 'Talk about dancing at the park.',
  })

    test('plays replacement content without chapter-specific code', async ({ page }) => {
      const chapter = replacement()
      await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
      await page.addInitScript(() => {
        localStorage.setItem('bc-french-anchor-progress-v1', JSON.stringify({
          completed: ['time_frames', 'time_frames'], sound: false,
        }))
      })
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto('./')
      await expect(page.locator('.chapter')).toHaveCount(1)
      await expect(page.locator('.home-screen')).toContainText('0/1 chapters completed')
      await page.locator('[data-action="daily"]').click()
      await expect(page.locator('h1')).toHaveText(chapter.title)
      await expect(page.locator('.rule-card')).toContainText(chapter.micro_rule)
      await page.locator('[data-action="role"][data-index="0"]').click()
      await expect(page.locator('#role-info')).toHaveText(chapter.anchor_chunks[0].role)
      await page.locator('#rule').click()
      await expect(page.locator('.rule-clause.highlight')).toHaveText(chapter.rule_clauses.completed_action)
      await page.locator('#close-drawer').click()
      await fitsPhone(page)
      await page.locator('[data-action="start"]').click()
      await page.locator('#anchor').click()
      const sentence = chapter.anchor_chunks.map((chunk) => chunk.text).join(' ')
      await expect(page.locator('#peek')).toHaveText(sentence)
      await expect(page.locator('#peek')).toBeHidden({ timeout: 3500 })
      await finishSession(page, chapter)
      await expect(page.locator('.result-sentence')).toHaveText(sentence)
      await page.locator('[data-action="home"]').click()
      await expect(page.locator('.home-screen')).toContainText('1/1 chapters completed')
      await page.locator('[data-action="progress"]').click()
      await expect(page.locator('#drawer-content')).toContainText('1/1 chapters completed')
      await expect(page.locator('.review-list button')).toHaveCount(1)
      await page.locator('.review-list [data-id="new_sentence"]').click()
      await expect(page.locator('h1')).toHaveText(chapter.title)
    })

  test('punctuation-only tokens do not enable the puzzle', async ({ page }) => {
    const chapter = replacement()
    chapter.anchor_chunks = [
      { text: '« Je', role: 'subject', rule_tag: 'completed_action' },
      { text: 'lui parle,', role: 'pronoun', rule_tag: 'completed_action' },
      { text: 'et je', role: 'connector', rule_tag: 'completed_action' },
      { text: 'lui souris. »', role: 'pronoun', rule_tag: 'completed_action' },
    ]
    chapter.word_sentence.target_tiles = chapter.anchor_chunks.map((chunk) => chunk.text)
    await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
    await page.goto('./')
    await page.locator('[data-id="new_sentence"]').click()
    await expect(page.locator('[data-action="arrange"]')).toHaveCount(0)
    await expect(page.locator('[data-action="start"]')).toBeVisible()
  })

  test('repeated grid pieces are solved by text, not their IDs', async ({ page }) => {
    const chapter = replacement()
    chapter.anchor_chunks = [
      { text: 'oui oui', role: 'first', rule_tag: 'completed_action' },
      { text: 'non non', role: 'second', rule_tag: 'completed_action' },
      { text: 'je vais', role: 'third', rule_tag: 'completed_action' },
      { text: 'au parc', role: 'fourth', rule_tag: 'completed_action' },
    ]
    chapter.word_sentence.target_tiles = chapter.anchor_chunks.map((chunk) => chunk.text)
    const bits = ['oui', 'oui', 'non', 'non', 'je', 'vais', 'au', 'parc']
    await page.route('**/puzzles.json', (route) => route.fulfill({ json: [chapter] }))
    await page.goto('./')
    await page.locator('[data-id="new_sentence"]').click()
    await page.locator('[data-action="arrange"]').click()

    await solveGrid(page, [2, 3, 0, 1, 4, 5, 6, 7, 8], bits)
    await expect(page.locator('.grid-tile')).toHaveText(['non', 'non', 'oui', 'oui', 'je', 'vais', 'au', 'parc'])
    await expect(page.locator('.empty-cell')).toHaveText('Empty cell, row 3, column 3')
    await expect(page.locator('.feedback')).not.toContainText('Sentence arranged')
    await expect(page.locator('[data-action="start"]')).toHaveText('Skip to recall')
    expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()

    await solveGrid(page, [1, 0, 3, 2, 4, 5, 6, 7, 8], bits)
    const board = await page.locator('.sentence-grid > *').evaluateAll((cells) =>
      cells.map((cell) => cell.dataset.bit === undefined ? 8 : Number(cell.dataset.bit)))
    expect(board).toEqual([1, 0, 3, 2, 4, 5, 6, 7, 8])
    await expect(page.locator('.grid-tile')).toHaveText(bits)
    await expect(page.locator('.feedback')).toContainText('Sentence arranged')
    await expect(page.locator('[data-action="start"]')).toBeFocused()
    expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  })

  const invalidContent = [
    { name: 'invalid vocabulary chunk', content: () => {
      const chapter = replacement()
      chapter.vocabulary = [{ id: 'bad', surface: 'Hier', meaning: 'Yesterday', chunk_index: 4 }]
      return [chapter]
    }, message: 'vocabulary[0].chunk_index: reference an existing anchor chunk' },
    { name: 'duplicate vocabulary IDs', content: () => {
      const chapter = replacement()
      chapter.vocabulary = Array(2).fill({ id: 'same', surface: 'Hier', meaning: 'Yesterday', chunk_index: 0 })
      return [chapter]
    }, message: 'vocabulary[1].id: provide a non-empty, unique vocabulary ID' },
    { name: 'mismatched vocabulary surface', content: () => {
      const chapter = replacement()
      chapter.vocabulary = [{ id: 'bad', surface: 'demain', meaning: 'Tomorrow', chunk_index: 0 }]
      return [chapter]
    }, message: 'vocabulary[0].surface: provide an exact substring' },
    { name: 'missing vocabulary translation', content: () => {
      const chapter = replacement()
      chapter.vocabulary = [{ id: 'bad', surface: 'Hier', meaning: '', chunk_index: 0 }]
      return [chapter]
    }, message: 'vocabulary[0].meaning: provide a non-empty English meaning' },
    { name: 'empty curriculum', content: () => [], message: 'provide at least one chapter' },
    { name: 'duplicate IDs', content: () => [replacement(), replacement()], message: 'chapter IDs must be unique' },
    { name: 'missing chunk rule', content: () => {
      const chapter = replacement()
      delete chapter.anchor_chunks[0].rule_tag
      return [chapter]
    }, message: 'anchor_chunks[0].rule_tag: rule_tag must name a rule_clauses entry' },
    { name: 'missing English meaning', content: () => {
      const chapter = replacement()
      delete chapter.meaning
      return [chapter]
    }, message: 'meaning: provide non-empty text' },
    { name: 'missing English concept', content: () => {
      const chapter = replacement()
      chapter.micro_rule = ''
      return [chapter]
    }, message: 'micro_rule: provide non-empty text' },
    { name: 'missing anchor chunk', content: () => {
      const chapter = replacement()
      chapter.anchor_chunks.pop()
      return [chapter]
    }, message: 'anchor_chunks: provide four chunks' },
  ]
  for (const { name, content, message } of invalidContent) {
    test(`reports ${name} as a content error`, async ({ page }) => {
      await page.route('**/puzzles.json', (route) => route.fulfill({ json: content() }))
      await page.goto('./')
      await expect(page.getByRole('heading', { name: 'Practice content needs fixing' })).toBeVisible()
      await expect(page.locator('#view')).toContainText(message)
      await expect(page.locator('[data-action="start"]')).toHaveCount(0)
    })

  }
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
