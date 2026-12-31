import { expect, test } from '@playwright/test'
import { items, validateItems } from '../word-families/content.js'
import { verbs, validateVerbs } from '../verb-patterns/content.js'
import { story, validateStory } from '../branching-stories/content.js'

const apps = ['word-families', 'verb-patterns', 'branching-stories']
const clone = (data) => JSON.parse(JSON.stringify(data))

async function fits(page) {
  const measurements = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    contentWidth: document.querySelector('main').scrollWidth,
    contentViewport: document.querySelector('main').clientWidth,
    viewport: innerWidth,
    header: document.querySelector('header').getBoundingClientRect().height,
    buttons: [...document.querySelectorAll('button')].filter((node) => node.checkVisibility({ visibilityProperty: true })).map((node) => {
      const box = node.getBoundingClientRect()
      return { width: box.width, height: box.height }
    }),
    footer: document.querySelector('footer').getBoundingClientRect().bottom,
    height: innerHeight,
  }))
  expect(measurements.width).toBeLessThanOrEqual(measurements.viewport)
  expect(measurements.contentWidth).toBeLessThanOrEqual(measurements.contentViewport)
  expect(measurements.header).toBeLessThanOrEqual(48)
  expect(measurements.footer).toBeLessThanOrEqual(measurements.height)
  for (const box of measurements.buttons) {
    expect(box.height).toBeGreaterThanOrEqual(48)
    expect(box.width).toBeGreaterThanOrEqual(48)
  }
  for (const button of await page.locator('footer button').all()) {
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(52)
    await expect(button).toBeInViewport()
  }
}

async function wordActivityFits(page) {
  await fits(page)
  const main = page.locator('main')
  expect(await main.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1)
}

test('companion contracts validate authored content and reject malformed entries', () => {
  expect(() => validateItems(items)).not.toThrow()
  expect(() => validateVerbs(verbs)).not.toThrow()
  expect(() => validateStory(story)).not.toThrow()
  for (const mutate of [
    (data) => { data[1].id = data[0].id },
    (data) => { data[0].example.en = '' },
    (data) => { data[0].morphemes[0].text = 'wrong' },
    (data) => { data[0].word_family_ids = ['missing'] },
    (data) => { data[0].contrast_pair_ids = [data[0].id] },
    (data) => { data[0].word_family_ids = [] },
    (data) => { data[1].meaning = data[0].meaning },
    (data) => { data[0].contrast_pair_ids = ['walk'] },
  ]) {
    const data = clone(items); mutate(data)
    expect(() => validateItems(data)).toThrow(/Word Families items\[/)
  }
  for (const mutate of [
    (data) => { data[0].tenses[0].forms.pop() },
    (data) => { data[0].tenses[0].forms[0].answer = '' },
    (data) => { data[0].tenses[0].forms[0].segments[0].text = 'wrong' },
    (data) => { data[0].tenses[0].forms[0].subject_id = 'tu' },
  ]) {
    const data = clone(verbs); mutate(data)
    expect(() => validateVerbs(data)).toThrow(/Verb Patterns verbs\[/)
  }
  for (const mutate of [
    (data) => { data.credit = '' },
    (data) => { data.model = '' },
    (data) => { data.sentences[0].en = '' },
    (data) => { data.sentences[1].id = data.sentences[0].id },
    (data) => { data.sentences = [] },
    (data) => { data.question.prompt = '' },
    (data) => { data.question.choices.pop() },
    (data) => { data.question.choices[1].id = data.question.choices[0].id },
    (data) => { data.question.choices[0].feedback = '' },
    (data) => { data.question.choices.forEach((choice) => { choice.correct = true }) },
  ]) {
    const data = clone(story); mutate(data)
    expect(() => validateStory(data)).toThrow(/Story /)
  }
})

test('the adapted fable follows one complete translated sequence', () => {
  expect(story.sentences.map(({ fr, en }) => [fr, en])).toEqual([
    ['Un renard voit des raisins.', 'A fox sees some grapes.'],
    ['Il a faim et il veut les manger.', 'He is hungry and wants to eat them.'],
    ['Mais les raisins sont trop loin.', 'But the grapes are too far away.'],
    ['Le renard saute pour les attraper.', 'The fox jumps to reach them.'],
    ["Il n'arrive pas à les attraper.", "He can't reach them."],
    ['« Les raisins sont trop verts », dit-il.', '“The grapes are too green,” he says.'],
    ['Puis, le renard repart.', 'Then the fox leaves.'],
  ])
  expect(story.question.choices.find((choice) => choice.correct).fr).toBe('Les raisins sont trop loin.')
  expect(story.question.choices.find((choice) => !choice.correct).fr).toBe('Les raisins sont tout près.')
  expect(story.credit).toContain('Elizur Wright')
})

test('word families teach related vocabulary rather than verb conjugations', () => {
  expect(items.map((item) => item.surface)).toEqual([
    'jardiner', 'jardinage', 'jardinier', 'laitier', 'laiterie', 'laitage',
  ])
  expect(items.every((item) => item.word_family_ids.length === 2)).toBe(true)
})

test('Word Families speaks models and confirmed answers with local French voices only', async ({ page }) => {
  await page.addInitScript(() => {
    window.speechTest = {
      voices: [
        { name: 'Remote', lang: 'fr-CA', localService: false },
        { name: 'French', lang: 'fr-FR', localService: true },
        { name: 'Canadian', lang: 'fr-CA', localService: true },
      ],
      spoken: [], cancellations: 0,
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class { constructor(text) { this.text = text } }, configurable: true,
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => window.speechTest.voices,
        speak: (sentence) => { window.speechTest.spoken.push({ text: sentence.text, voice: sentence.voice.name }) },
        cancel: () => { window.speechTest.cancellations++ },
      }, configurable: true,
    })
  })
  await page.goto('./word-families/')
  await page.getByRole('button', { name: 'Hear the French form' }).click()
  await page.locator('summary').click()
  await page.getByRole('button', { name: 'Hear the example sentence' }).click()
  await page.locator('summary').click()
  await expect.poll(() => page.evaluate(() => window.speechTest.cancellations)).toBe(2)
  await page.getByRole('button', { name: 'Hide French' }).click()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
  await expect(page.locator('[data-speak]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Reveal French' }).click()
  await page.getByRole('button', { name: 'Family detective' }).click()
  await expect(page.locator('[data-speak]')).toHaveCount(0)
  await page.locator(`[data-choice="${items[0].word_family_ids[0]}"]`).click()
  await page.getByRole('button', { name: 'Hear the correct form and example' }).click()
  const target = items.find((item) => item.id === items[0].word_family_ids[0])
  expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([
    { text: items[0].surface, voice: 'Canadian' },
    { text: items[0].example.fr, voice: 'Canadian' },
    { text: `${target.surface}. ${target.example.fr}`, voice: 'Canadian' },
  ])
  await page.getByRole('button', { name: 'Another clue' }).click()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)
  await page.getByRole('button', { name: 'Back to word' }).click()
  await page.evaluate(() => { window.speechTest.voices = [{ name: 'Remote', lang: 'fr-CA', localService: false }] })
  await page.getByRole('button', { name: 'Hear the French form' }).click()
  await expect(page.locator('#speech-note')).toContainText('No on-device French voice')
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(3)
})

test('Verb Patterns keeps keyboard focus while changing verbs', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.getByRole('button', { name: 'Hide two forms' }).click()
  await page.locator('#verb').focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#verb')).toHaveValue('1')
  await expect(page.locator('#verb')).toBeFocused()
  await expect(page.locator('.missing')).toHaveCount(0)
  await expect(page.locator('tbody td')).toHaveText(verbs[1].tenses[0].forms.map((form) => form.answer))
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#verb')).toHaveValue('2')
  await expect(page.locator('#verb')).toBeFocused()
  await expect(page.locator('tbody td')).toHaveText(verbs[2].tenses[0].forms.map((form) => form.answer))
})

test('French Paths speaks visible French independently of reading and answers', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addInitScript(() => {
    const listeners = new Set()
    window.speechTest = {
      voices: [
        { name: 'Remote', lang: 'fr-CA', localService: false },
        { name: 'French', lang: 'fr-FR', localService: true },
        { name: 'Canadian', lang: 'fr-CA', localService: true },
      ],
      spoken: [], cancellations: 0,
      voicesChanged: () => { for (const listener of listeners) listener() },
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class { constructor(text) { this.text = text } }, configurable: true,
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => window.speechTest.voices,
        speak: (sentence) => {
          window.speechTest.last = sentence
          window.speechTest.spoken.push({ text: sentence.text, voice: sentence.voice.name, lang: sentence.lang })
        },
        cancel: () => { window.speechTest.cancellations++ },
        addEventListener: (type, listener) => { if (type === 'voiceschanged') listeners.add(listener) },
        removeEventListener: (type, listener) => { if (type === 'voiceschanged') listeners.delete(listener) },
      }, configurable: true,
    })
  })
  await page.goto('./branching-stories/')
  await expect(page.locator('#status')).toContainText('Saved for offline')
  await context.setOffline(true)
  await page.reload()
  const start = story.sentences[0]
  const next = story.sentences[1]
  await page.getByRole('button', { name: `Hear ${story.title}` }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: `Hear ${start.fr}` }).click()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(start.fr)
  expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([
    { text: story.title, voice: 'Canadian', lang: 'fr-CA' },
    { text: start.fr, voice: 'Canadian', lang: 'fr-CA' },
  ])
  await page.getByRole('button', { name: 'Next sentence' }).click()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
  await page.getByRole('button', { name: `Hear ${next.fr}` }).click()
  await page.getByRole('button', { name: 'Previous sentence' }).click()
  await expect(page.getByRole('button', { name: `Hear ${start.fr}` })).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)

  await page.evaluate(() => { window.speechTest.voices = [{ name: 'Remote', lang: 'fr-CA', localService: false }] })
  await page.getByRole('button', { name: `Hear ${start.fr}` }).click()
  await expect(page.locator('#speech-note')).toContainText('No on-device French voice', { timeout: 5000 })
  await fits(page)
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(3)
  await page.getByRole('button', { name: `Hear ${story.title}` }).click()
  await page.evaluate(() => {
    window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
    window.speechTest.voicesChanged()
  })
  await expect.poll(() => page.evaluate(() => window.speechTest.spoken.at(-1))).toEqual({
    text: story.title, voice: 'French', lang: 'fr-FR',
  })
  await page.evaluate(() => window.speechTest.last.onerror())
  await expect(page.locator('#speech-note')).toContainText('Could not play speech')
  await page.getByRole('button', { name: `Hear ${start.fr}` }).click()
  await page.getByRole('button', { name: 'Leave story' }).click()
  await expect(page.getByRole('button', { name: 'Read story' })).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(4)
  await page.getByRole('button', { name: 'Read story' }).click()
  await page.evaluate(() => { window.speechTest.voices = [] })
  await page.getByRole('button', { name: `Hear ${start.fr}` }).click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.evaluate(() => {
    window.speechTest.voices = [{ name: 'Canadian', lang: 'fr-CA', localService: true }]
    window.speechTest.voicesChanged()
  })
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(5)
  for (let index = 1; index < story.sentences.length; index++) {
    await page.getByRole('button', { name: index === story.sentences.length - 1 ? 'Finish story' : 'Next sentence' }).click()
  }
  const answer = story.question.choices[0]
  await page.getByRole('button', { name: `Hear ${answer.fr}` }).click()
  await expect(page.locator('#feedback')).toBeEmpty()
  await expect.poll(() => page.evaluate(() => window.speechTest.spoken.at(-1))).toEqual({
    text: answer.fr, voice: 'Canadian', lang: 'fr-CA',
  })
  await fits(page)
  await page.getByRole('button', { name: 'Review story' }).click()
  await page.evaluate(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }) })
  await page.getByRole('button', { name: `Hear ${story.sentences.at(-1).fr}` }).click()
  await expect(page.locator('#speech-note')).toContainText('Text-to-speech is unavailable')
})

for (const width of [320, 480]) {
  test(`Word Families modelling, building and recall fit ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./word-families/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    for (const item of items) {
      await page.locator('#item').selectOption(String(items.indexOf(item)))
      await expect(page.getByRole('heading', { name: item.surface, exact: true })).toBeVisible()
      await expect(page.locator('details')).not.toHaveAttribute('open', '')
      await expect(page.locator('#view')).not.toContainText(/No timer|Self-assessment|mastery score/)
      await wordActivityFits(page)
      await page.getByRole('button', { name: 'Build French' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: 'Check word' })).toBeDisabled()
      for (let slot = item.morphemes.length - 1; slot >= 0; slot--) {
        await page.locator(`[data-part="${slot}"]`).click()
      }
      await page.getByRole('button', { name: 'Check word' }).click()
      await expect(page.locator('#feedback')).toContainText('Not quite')
      await wordActivityFits(page)
      for (let slot = 0; slot < item.morphemes.length; slot++) {
        await page.locator(`[data-undo="${slot}"]`).click()
      }
      for (let slot = 0; slot < item.morphemes.length; slot++) {
        await page.locator(`[data-part="${slot}"]`).focus()
        await page.keyboard.press('Enter')
      }
      await page.getByRole('button', { name: 'Check word' }).click()
      await expect(page.locator('#feedback')).toContainText('The parts fit')
      await expect(page.locator('[data-undo] span[lang="fr"]')).toHaveText(item.morphemes.map((part) => part.text.trim()))
      await wordActivityFits(page)
      await page.getByRole('button', { name: 'Hide French' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('#view [lang="fr"]')).toHaveCount(0)
      await expect(page.locator('#view')).toContainText(item.meaning)
      await expect(page.locator('details, [data-part], [data-undo]')).toHaveCount(0)
      await wordActivityFits(page)
      await page.getByRole('button', { name: 'Reveal French' }).click()
      await expect(page.getByRole('heading', { name: item.surface, exact: true })).toBeVisible()
      await wordActivityFits(page)
      await page.locator('summary').click()
      await expect(page.locator('details')).toContainText(item.example.fr)
      for (const id of item.word_family_ids) {
        await expect(page.locator('details')).toContainText(items.find((entry) => entry.id === id).surface)
      }
      await fits(page)
      await page.locator('summary').click()
      await page.getByRole('button', { name: 'Practise again' }).click()
      await expect(page.locator('#view [lang="fr"]')).toHaveCount(0)
      await page.getByRole('button', { name: 'Reveal French' }).click()
      await page.getByRole('button', { name: 'Next word' }).click()
      await expect(page.getByRole('heading', { name: items[(items.indexOf(item) + 1) % items.length].surface, exact: true })).toBeVisible()
    }
  })

  test(`Word Families can skip assembly and change words during a build at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./word-families/')
    await page.getByRole('button', { name: 'Build French' }).click()
    await page.locator('[data-part="1"]').click()
    await page.locator('#item').selectOption('1')
    await expect(page.getByRole('heading', { name: items[1].surface, exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Build French' }).click()
    await expect(page.locator('[data-undo]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Hide French' }).click()
    await expect(page.locator('#view [lang="fr"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Reveal French' }).click()
    await expect(page.getByRole('heading', { name: items[1].surface, exact: true })).toBeVisible()
    await wordActivityFits(page)
  })

  test(`Word Families detective applies family meanings with feedback at ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./word-families/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    for (const [index, item] of items.entries()) {
      await page.locator('#item').selectOption(String(index))
      await expect(page.locator('.instruction')).toContainText(item.morphemes.at(-1).explanation)
      await page.getByRole('button', { name: 'Hide French' }).click()
      await page.getByRole('button', { name: 'Reveal French' }).click()
      await page.getByRole('button', { name: 'Family detective' }).click()
      for (const id of item.word_family_ids) {
        const target = items.find((entry) => entry.id === id)
        await expect(page.locator('.prompt')).toContainText(target.meaning)
        await expect(page.locator('[data-choice]')).toHaveCount(item.word_family_ids.length + 1)
        await wordActivityFits(page)
        await page.locator(`[data-choice="${item.id}"]`).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText(`${item.surface} means ${item.meaning}`)
        await expect(page.locator('#feedback [lang="fr"]')).toHaveText([item.surface])
        await expect(page.locator(`[data-choice="${id}"]`)).toBeEnabled()
        await wordActivityFits(page)
        await page.locator(`[data-choice="${id}"]`).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText(target.morphemes.at(-1).explanation)
        await expect(page.locator('#feedback')).toContainText(target.example.fr)
        await expect(page.locator('#feedback [lang="fr"]')).toHaveText([target.surface, target.example.fr])
        await expect(page.locator('[data-choice]:not(:disabled)')).toHaveCount(0)
        await wordActivityFits(page)
        await page.getByRole('button', { name: 'Another clue' }).click()
      }
      await page.getByRole('button', { name: 'Back to word' }).click()
      await expect(page.getByRole('heading', { name: item.surface, exact: true })).toBeVisible()
    }
  })

  test(`Verb Patterns masks exactly two cells without leaking answers at ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./verb-patterns/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    const forms = verbs[0].tenses[0].forms
    await expect(page.locator('tbody th')).toHaveText(forms.map((form) => form.subject))
    await expect(page.locator('tbody td')).toHaveText(forms.map((form) => form.answer))
    await expect(page.locator('[data-speak]')).toHaveCount(7)
    await fits(page)
    await page.getByRole('button', { name: 'Hide two forms' }).click()
    for (let attempt = 0; attempt < 6; attempt++) {
      await expect(page.locator('.missing')).toHaveCount(2)
      await expect(page.locator('details')).toHaveCount(0)
      const masked = page.locator('tbody tr').filter({ has: page.locator('.missing') })
      expect(await masked.locator('td').allTextContents()).toEqual(['Missing form', 'Missing form'])
      expect(await masked.locator('td').evaluateAll((nodes) => nodes.every((node) =>
        !node.querySelector('[aria-label], [title], [hidden]')))).toBe(true)
      await fits(page)
      await page.getByRole('button', { name: 'Reveal complete table' }).click()
      await expect(page.locator('tbody td')).toHaveText(forms.map((form) => form.answer))
      await page.getByRole('button', { name: 'Try two more cells' }).click()
    }
  })

  test(`Verb Patterns changes verbs and resets recall at ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./verb-patterns/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    const tables = [
      ['joue', 'joues', 'joue', 'jouons', 'jouez', 'jouent'],
      ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'],
      ['vais', 'vas', 'va', 'allons', 'allez', 'vont'],
    ]
    for (let index = 0; index < tables.length; index++) {
      await page.locator('#verb').selectOption(String(index))
      await expect(page.locator('tbody td')).toHaveText(tables[index])
      await expect(page.getByRole('button', { name: 'Hide two forms' })).toBeVisible()
      await fits(page)
      await page.getByRole('button', { name: 'Hide two forms' }).click()
      await expect(page.locator('.missing')).toHaveCount(2)
      await expect(page.locator('details')).toHaveCount(0)
      await fits(page)
      await page.getByRole('button', { name: 'Reveal complete table' }).click()
      await expect(page.locator('tbody td')).toHaveText(tables[index])
      await page.getByRole('button', { name: 'Try two more cells' }).click()
    }
    await page.locator('#verb').selectOption('0')
    await expect(page.locator('.missing')).toHaveCount(0)
    await expect(page.locator('tbody td')).toHaveText(tables[0])
  })

  test(`story sentences, translations and navigation work at ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./branching-stories/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    for (const [index, sentence] of story.sentences.entries()) {
      await expect(page.locator('h1')).toBeFocused()
      await expect(page.locator('#view p[lang="fr"]')).toHaveText(sentence.fr)
      const toggle = page.locator('[data-toggle]')
      await toggle.focus()
      await page.keyboard.press('Enter')
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await expect(toggle).toBeFocused()
      await expect(page.locator('#translation')).toHaveText(sentence.en)
      await expect(page.locator('#translation')).toBeVisible()
      await fits(page)
      await page.getByRole('button', { name: index === story.sentences.length - 1 ? 'Finish story' : 'Next sentence' }).click()
    }
    await expect(page.locator('h1')).toHaveText('The end')
    const wrong = story.question.choices.find((choice) => !choice.correct)
    const correct = story.question.choices.find((choice) => choice.correct)
    await page.locator(`[data-answer="${wrong.id}"]`).click()
    await expect(page.locator('#feedback')).toHaveText(wrong.feedback)
    await page.locator(`[data-answer="${correct.id}"]`).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#feedback')).toHaveText(correct.feedback)
    await fits(page)
    await page.getByRole('button', { name: 'Review story' }).click()
    await expect(page.locator('#translation')).toBeVisible()
    await page.goForward()
    await expect(page.locator('h1')).toHaveText('The end')
    await page.getByRole('button', { name: 'Read again' }).click()
    await expect(page.locator('[data-toggle]')).toHaveAttribute('aria-expanded', 'false')
    await page.locator('[data-toggle]').click()
    await page.locator('[data-toggle]').click()
    await expect(page.locator('[data-toggle]')).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('button', { name: 'Next sentence' }).click()
    await page.getByRole('button', { name: 'Previous sentence' }).click()
    await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
    await page.locator('#leave').click()
    await expect(page.getByRole('button', { name: 'Read story' })).toBeVisible()
    await page.getByRole('button', { name: 'Read story' }).click()
    await page.getByRole('button', { name: 'Next sentence' }).click()
    await page.reload()
    await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
  })
}

test('story history stays navigable across a replay boundary', async ({ page }) => {
  await page.goto('./branching-stories/')
  for (const [index] of story.sentences.entries()) {
    await page.getByRole('button', { name: index === story.sentences.length - 1 ? 'Finish story' : 'Next sentence' }).click()
  }
  await expect(page.locator('h1')).toHaveText('The end')
  await page.getByRole('button', { name: 'Read again' }).click()
  await page.locator('[data-toggle]').first().click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.goBack()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
  await page.goBack()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
  await expect(page.locator('[data-toggle]').first()).toHaveAttribute('aria-expanded', 'true')
  await page.goForward()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
  await page.goForward()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[1].fr)
})

for (const app of apps) {
  test(`${app} reports failed offline installation`, async ({ page, context }) => {
    await context.route(`**/${app}/icon-512.png`, (route) => route.abort())
    await page.goto(`./${app}/`)
    await expect(page.locator('#status')).toContainText('Offline saving unavailable')
  })
}

test('companion identities, caches and storage are isolated from the anchor', async ({ page, context, request }) => {
  const anchorKey = 'bc-french-anchor-progress-v1'
  await page.goto('./petit-ancrage/')
  await expect(page.getByText('Saved for offline', { exact: true })).toBeVisible()
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ completed: ['time_frames'], sound: true })), anchorKey)
  const cdp = await context.newCDPSession(page)
  const { manifest: anchorManifest } = await cdp.send('Page.getAppManifest')
  const identities = new Set([anchorManifest.id])
  for (const app of apps) {
    const response = await request.get(`./${app}/manifest.json`)
    const manifest = await response.json()
    expect(manifest.scope).toBe('./')
    expect(manifest.start_url).toBe('./index.html')
    for (const icon of manifest.icons) expect((await request.get(`./${app}/${icon.src}`)).ok()).toBe(true)
    await page.goto(`./${app}/`)
    await expect(page.locator('#status')).toContainText('Saved for offline')
    expect(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL)).toContain(`/${app}/sw.js`)
    const { manifest: installedManifest } = await cdp.send('Page.getAppManifest')
    identities.add(installedManifest.id)
  }
  expect(identities.size).toBe(4)
  const keys = await page.evaluate(() => caches.keys())
  for (const prefix of ['petit-ancrage-', 'word-families-', 'verb-patterns-', 'french-paths-']) {
    expect(keys.some((key) => key.startsWith(prefix))).toBe(true)
  }
  await context.setOffline(true)
  for (const app of apps) {
    await page.goto(`./${app}/index.html`)
    await expect(page.locator('h1')).toBeVisible()
  }
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), anchorKey)).toEqual({ completed: ['time_frames'], sound: true })
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([anchorKey])
})

for (const app of apps) {
  test(`${app} works when storage is denied`, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled') } })
    })
    await page.goto(`./${app}/`)
    await expect(page.locator('h1')).toBeVisible()
    if (app !== 'branching-stories') {
      await expect(page.locator('#status')).toContainText('session-only')
      if (app === 'word-families') await page.getByRole('button', { name: 'Hide French' }).click()
      else await page.locator('footer button').first().click()
      await expect(page.getByRole('button', { name: app === 'word-families' ? 'Reveal French' : 'Reveal complete table' })).toBeVisible()
    } else {
      await page.getByRole('button', { name: 'Next sentence' }).click()
      await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[1].fr)
    }
  })
}
