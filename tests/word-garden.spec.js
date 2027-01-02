import { expect, test } from '@playwright/test'
import { families, normalize, validateFamilies } from '../word-garden/content.js'

async function openFamily(page, title = 'Colours') {
  await page.goto('./word-garden/')
  await page.getByRole('button', { name: new RegExp(`^${title} \\d+ words$`) }).click()
}

async function play(page, name) {
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name, exact: true }).click()
}

async function fit(page) {
  const boxes = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
    mainWidth: document.querySelector('main').scrollWidth,
    mainClient: document.querySelector('main').clientWidth,
    header: document.querySelector('header').getBoundingClientRect().height,
    buttons: [...document.querySelectorAll('button')].filter((node) => node.checkVisibility()).map((node) => ({
      height: node.getBoundingClientRect().height,
      width: node.getBoundingClientRect().width,
    })),
  }))
  expect(boxes.width).toBeLessThanOrEqual(boxes.viewport)
  expect(boxes.mainWidth).toBeLessThanOrEqual(boxes.mainClient)
  expect(boxes.header).toBeLessThanOrEqual(48)
  for (const box of boxes.buttons) {
    expect(box.height).toBeGreaterThanOrEqual(48)
    expect(box.width).toBeGreaterThanOrEqual(48)
  }
  for (const button of await page.locator('footer button').all()) {
    await expect(button).toBeInViewport()
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(52)
  }
}

test('word content rejects ambiguous words, missing goals and broken transfer references', () => {
  expect(() => validateFamilies(families)).not.toThrow()
  for (const mutate of [
    (data) => { data[0] = null },
    (data) => { data[0].words[0] = null },
    (data) => { data[0].contexts[0] = null },
    (data) => { data[0].goal = '' },
    (data) => { data[0].standards = '' },
    (data) => { data[0].words[0].en = '' },
    (data) => { data[0].words[1].fr = data[0].words[0].fr.toUpperCase() },
    (data) => { data[0].words[1].en = data[0].words[0].en },
    (data) => { data[0].contexts[0].index = 99 },
    (data) => { data[0].contexts[0].meaning = '' },
    (data) => { data[0].contexts[0].why = '' },
    (data) => { data[0].contexts = [] },
    (data) => { data[1].id = data[0].id },
  ]) {
    const data = structuredClone(families)
    mutate(data)
    expect(() => validateFamilies(data)).toThrow(/Word Garden families\[/)
  }
  expect(normalize('  L’E\u0301TE\u0301  ')).toBe(normalize("l'été"))
  expect(normalize('aout')).not.toBe(normalize('août'))
})

test('complete offline path connects meanings, pairs, recall and contextual transfer without saving answers', async ({ page, context }) => {
  const family = families[0]
  await openFamily(page)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.locator('#offline-status')).toContainText('Saved for offline')
  await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('/word-garden/sw.js')
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Colours 11 words' }).click()
  await expect(page.getByText(family.goal)).toBeVisible()
  await play(page, 'Meaning hunt')
  const seen = new Set()
  for (let i = 0; i < family.words.length; i++) {
    const target = await page.locator('.word').innerText()
    seen.add(target)
    const word = family.words.find((item) => item.fr === target)
    if (i === 0) {
      await page.locator('[data-action="meaning"]').filter({ hasNotText: new RegExp(`^${word.en}$`) }).first().click()
      await expect(page.locator('#feedback')).toContainText(`means ${word.en}`)
      await expect(page.getByRole('button', { name: 'Continue', exact: true })).toHaveCount(0)
    }
    await page.getByRole('button', { name: word.en, exact: true }).click()
    await expect(page.locator('#feedback')).toContainText('Connected')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }
  expect(seen.size).toBe(family.words.length)
  await expect(page.getByRole('heading', { name: 'Pair garden' })).toBeVisible()
  for (let batch = 0; batch < Math.ceil(family.words.length / 3); batch++) {
    const french = await page.locator('[data-action="pair"][data-side="0"]').all()
    if (batch === 0) {
      const index = await french[0].getAttribute('data-index')
      await french[0].click()
      await page.locator(`[data-action="pair"][data-side="1"]:not([data-index="${index}"])`).first().click()
      await expect(page.locator('#feedback')).toContainText('Try again')
      await page.getByRole('button', { name: 'Try another pair' }).click()
    }
    for (const control of french) {
      const index = await control.getAttribute('data-index')
      await page.locator(`[data-action="pair"][data-side="0"][data-index="${index}"]`).click()
      await page.locator(`[data-action="pair"][data-side="1"][data-index="${index}"]`).click()
      await expect(page.locator('#feedback')).toContainText('Matched')
    }
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }
  await expect(page.getByRole('heading', { name: 'Word recall' })).toBeVisible()
  for (let i = 0; i < family.words.length; i++) {
    const meaning = await page.locator('.word').innerText()
    const word = family.words.find((item) => item.en === meaning)
    await expect(page.locator('[data-action="speak"]')).toHaveCount(0)
    await expect(page.locator('main p[lang="fr"]')).toHaveCount(0)
    if (i === 0) {
      await page.getByLabel('French word or expression').fill('wrong')
      await page.getByRole('button', { name: 'Check', exact: true }).click()
      await expect(page.locator('#feedback')).toContainText(`is ${word.fr}`)
    }
    await page.getByLabel('French word or expression').fill(word.fr)
    await page.getByRole('button', { name: 'Check', exact: true }).click()
    await expect(page.locator('#feedback')).toContainText(i === 0 ? 'Recalled with review' : 'Recalled this time')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }
  for (const context of family.contexts) {
    await expect(page.locator('.word')).toHaveText(context.meaning)
    await page.getByLabel('Missing French word or expression').fill(family.words[context.index].fr)
    await page.getByRole('button', { name: 'Check', exact: true }).click()
    await expect(page.locator('#feedback')).toContainText(context.why)
    await expect(page.getByRole('button', { name: /^Hear / })).toHaveCount(1)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }
  await expect(page.getByRole('heading', { name: 'Practice explored' })).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  await page.getByRole('button', { name: 'Word recall', exact: true }).click()
  await expect(page.locator('input')).toHaveValue('')
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})

test('review and retry clear input, keep the same prompt and label assisted success', async ({ page }) => {
  await openFamily(page, 'Months')
  await play(page, 'Word recall')
  const meaning = await page.locator('.word').innerText()
  const target = families.find((family) => family.id === 'months').words.find((word) => word.en === meaning)
  await page.locator('input').fill('unfinished')
  await page.getByRole('button', { name: 'Review model' }).click()
  await expect(page.locator('.word')).toContainText(target.fr)
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(page.locator('.word')).toHaveText(meaning)
  await expect(page.locator('input')).toHaveValue('')
  await page.locator('input').fill(target.fr.toUpperCase().normalize('NFD'))
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await expect(page.locator('#feedback')).toContainText('Recalled with review')
})

for (const family of families) {
  test(`transfer models work for ${family.title}`, async ({ page }) => {
    await openFamily(page, family.title)
    await play(page, 'Use it in a sentence')
    for (const context of family.contexts) {
      await expect(page.locator('.word')).toHaveText(context.meaning)
      await page.locator('input').fill('wrong')
      await page.getByRole('button', { name: 'Check', exact: true }).click()
      await expect(page.locator('#feedback')).toContainText(context.why)
      await page.locator('input').fill(family.words[context.index].fr)
      await page.getByRole('button', { name: 'Check', exact: true }).click()
      await expect(page.locator('#feedback')).toContainText('Recalled with review')
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
    }
    await expect(page.getByRole('heading', { name: 'Practice explored' })).toBeVisible()
  })
}

for (const width of [320, 480]) {
  for (const fontSize of [16, 24]) {
    test(`phone fit, keyboard and offline practice at ${width}px with ${fontSize}px default text`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
      await page.addInitScript((fontSize) => {
        document.addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style')
          style.textContent = `html { font-size: ${fontSize * 1.125}px !important; }`
          document.head.append(style)
        })
      }, fontSize)
      await openFamily(page, 'Weather & feelings')
      await fit(page)
      await page.getByRole('button', { name: 'Open menu' }).click()
      await expect(page.locator('#offline-status')).toContainText('Saved for offline')
      await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('/word-garden/sw.js')
      await page.evaluate(async () => {
        await caches.open('word-families-preserved')
        await caches.open('french-scroll-preserved')
      })
      await context.setOffline(true)
      await page.reload()
      await fit(page)
      await page.getByRole('button', { name: 'Weather & feelings 10 words' }).focus()
      await page.keyboard.press('Enter')
      await play(page, 'Pair garden')
      const index = await page.locator('[data-side="0"]').first().getAttribute('data-index')
      await page.locator(`[data-side="0"][data-index="${index}"]`).focus()
      await page.keyboard.press('Enter')
      await page.locator(`[data-side="1"][data-index="${index}"]`).focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('#feedback')).toContainText('Matched')
      await fit(page)
      await page.getByRole('button', { name: 'Games', exact: true }).click()
      await page.getByRole('button', { name: 'Meaning hunt', exact: true }).click()
      await fit(page)
      await page.getByRole('button', { name: 'Games', exact: true }).click()
      await page.getByRole('button', { name: 'Word recall', exact: true }).click()
      await fit(page)
      await page.getByRole('button', { name: 'Games', exact: true }).click()
      await page.getByRole('button', { name: 'Use it in a sentence', exact: true }).click()
      for (const answer of ['J’ai faim.', 'Il pleut.']) {
        await expect(page.locator('footer').getByRole('button', { name: 'Check', exact: true })).toBeInViewport()
        await page.locator('input').fill(answer)
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText('Recalled this time')
        await expect(page.locator('#feedback')).toBeInViewport()
        await fit(page)
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Practice explored' })).toBeVisible()
      expect(await page.evaluate(() => caches.keys())).toEqual(expect.arrayContaining(['word-families-preserved', 'french-scroll-preserved']))
    })
  }
}

test('offline installation failure is explicit, while online games remain available', async ({ page, context }) => {
  await context.route('**/word-garden/icon-512.png', (route) => route.abort())
  await openFamily(page)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.locator('#offline-status')).toContainText('Offline saving unavailable')
  await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
  await play(page, 'Meaning hunt')
  await expect(page.locator('[data-action="meaning"]')).toHaveCount(3)
})

test('installation prunes only its own outdated caches', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await caches.open('word-garden-obsolete')
    await caches.open('word-families-preserved')
    await caches.open('petit-ancrage-preserved')
  })
  await page.goto('./word-garden/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.locator('#offline-status')).toContainText('Saved for offline')
  const keys = await page.evaluate(() => caches.keys())
  expect(keys).not.toContain('word-garden-obsolete')
  expect(keys).toEqual(expect.arrayContaining(['word-families-preserved', 'petit-ancrage-preserved']))
})

test('optional speech shares local Canadian voices and speed without leaking hidden recall', async ({ page }) => {
  await page.addInitScript(() => {
    window.spoken = []
    window.cancellations = 0
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {
      constructor(text) { this.text = text }
    } })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [
        { name: 'Remote', lang: 'fr-CA', localService: false },
        { name: 'France', lang: 'fr-FR', localService: true },
        { name: 'Canada', lang: 'fr-CA', localService: true },
      ],
      speak: (utterance) => window.spoken.push({ text: utterance.text, rate: utterance.rate, voice: utterance.voice.name }),
      cancel: () => { window.cancellations++ },
    } })
  })
  await openFamily(page)
  await page.getByRole('button', { name: 'Hear rouge', exact: true }).click()
  expect(await page.evaluate(() => window.spoken[0])).toEqual({ text: 'rouge', rate: .75, voice: 'Canada' })
  await page.getByRole('button', { name: 'Open menu' }).click()
  expect(await page.evaluate(() => window.cancellations)).toBe(1)
  await page.getByRole('button', { name: 'Speech settings', exact: true }).click()
  await page.getByLabel('Speech speed').selectOption('1.25')
  await page.locator('.speech-settings-close').click()
  await page.getByRole('button', { name: 'Back to practice', exact: true }).click()
  await page.getByRole('button', { name: 'Hear rouge', exact: true }).click()
  expect(await page.evaluate(() => window.spoken.at(-1).rate)).toBe(1.25)
  await play(page, 'Word recall')
  await expect(page.locator('[data-action="speak"]')).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['kids-games-speech-rate-v1'])
})
