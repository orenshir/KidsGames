import { expect, test } from '@playwright/test'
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

test('companion contracts validate authored content and reject malformed entries', () => {
  expect(() => validateVerbs(verbs)).not.toThrow()
  expect(() => validateStory(story)).not.toThrow()
  for (const mutate of [
    (data) => { data[0].tenses[0].forms.pop() },
    (data) => { data[0].tenses[0].forms[0].answer = '' },
    (data) => { data[0].tenses[0].forms[0].segments[0].text = 'wrong' },
    (data) => { data[0].tenses[0].forms[0].subject_id = 'tu' },
    (data) => { data[0].tenses[0].forms[0].meaning = '' },
    (data) => { data[0].tenses[0].forms[0].chunks[1] = 'wrong' },
    (data) => { data[0].family[0].en = '' },
    (data) => { data[1].tenses[0].forms.forEach((form) => { form.answer = 'est'; form.chunks[1] = 'est' }) },
  ]) {
    const data = clone(verbs); mutate(data)
    expect(() => validateVerbs(data)).toThrow(/Verb Memory verbs\[/)
  }
  for (const mutate of [
    (data) => { data.scenes[0].sentences[0].en = '' },
    (data) => { data.scenes[1].id = 'start' },
    (data) => { data.start_scene_id = 'missing' },
    (data) => { data.scenes[0].choices[0].next_scene_id = 'missing' },
    (data) => { data.scenes[1].choices[0].next_scene_id = 'start' },
    (data) => { data.scenes.push({ id: 'unreachable', ending_label: 'End', sentences: [{ id: 'end', fr: 'Fin.', en: 'End.' }], choices: [] }) },
    (data) => { data.scenes[0].choices.pop() },
    (data) => { data.scenes[0].choices[1].id = data.scenes[0].choices[0].id },
  ]) {
    const data = clone(story); mutate(data)
    expect(() => validateStory(data)).toThrow(/Story afternoon/)
  }
})

test('Verb Memory speaks models with local French voices, not unfinished exercises', async ({ page }) => {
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
        addEventListener: () => {},
        removeEventListener: () => {},
      }, configurable: true,
    })
  })
  await page.goto('./verb-patterns/')
  await page.getByRole('button', { name: 'Hear Je joue au parc.' }).click()
  await page.getByRole('button', { name: 'Hide & rebuild' }).click()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(1)
  await expect(page.locator('[data-speak]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Review model' }).click()
  await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
  expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([
    { text: 'Je joue au parc.', voice: 'Canadian' },
    { text: 'jouer', voice: 'Canadian' },
  ])
  await page.evaluate(() => { window.speechTest.voices = [{ name: 'Remote', lang: 'fr-CA', localService: false }] })
  await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
  await expect(page.locator('#speech-note')).toContainText('No on-device French voice')
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(2)
})

test('Verb Memory keeps keyboard focus while changing verbs', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.getByRole('button', { name: 'Hide & rebuild' }).click()
  await page.locator('#verb').focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#verb')).toHaveValue('1')
  await expect(page.locator('#verb')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Study the model' })).toBeVisible()
  await expect(page.locator('tbody td')).toHaveText(verbs[1].tenses[0].forms.map((form) => form.answer))
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#verb')).toHaveValue('2')
  await expect(page.locator('#verb')).toBeFocused()
  await expect(page.locator('tbody td')).toHaveText(verbs[2].tenses[0].forms.map((form) => form.answer))
})

test('Verb Memory revisits every subject and offers review or skipping without penalties', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.locator('#verb').selectOption('3')
  const forms = verbs[3].tenses[0].forms
  for (let round = 0; round < 6; round++) {
    await expect(page.locator('.sentence')).toHaveText(
      forms[round].chunks.join(' ').replace(/' /g, "'").replace(/ \./g, '.'))
    await page.getByRole('button', { name: 'Practise a variation' }).click()
    await expect(page.locator('[data-choice]')).toHaveCount(2)
    await page.getByRole('button', { name: 'Skip to rebuild' }).click()
    for (const slot of [0, 1, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
    await page.getByRole('button', { name: 'Check sentence' }).click()
    await page.getByRole('button', { name: 'Try a new subject' }).click()
    await page.locator('#answer').fill(forms[(round + 3) % 6].answer)
    await page.getByRole('button', { name: 'Check form' }).click()
    await page.getByRole('button', { name: 'Another variation' }).click()
  }
  await expect(page.locator('.sentence')).toHaveText("J'ai faim.")
  await page.getByRole('button', { name: 'Hide & rebuild' }).click()
  await page.locator('[data-part="1"]').click()
  await page.getByRole('button', { name: 'Review model' }).click()
  await expect(page.locator('.sentence')).toHaveText("J'ai faim.")
  await page.getByRole('button', { name: 'Hide & rebuild' }).click()
  await expect(page.locator('[data-undo]')).toHaveCount(0)
})

test('French Paths speaks visible French independently of story choices', async ({ page, context }) => {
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
  const start = story.scenes[0]
  await page.getByRole('button', { name: `Hear ${story.title}` }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: `Hear ${start.sentences[0].fr}` }).click()
  await page.getByRole('button', { name: `Hear ${start.choices[0].fr}` }).click()
  await expect(page.locator('[data-choice]')).toHaveCount(2)
  expect(await page.evaluate(() => window.speechTest.spoken)).toEqual([
    { text: story.title, voice: 'Canadian', lang: 'fr-CA' },
    { text: start.sentences[0].fr, voice: 'Canadian', lang: 'fr-CA' },
    { text: start.choices[0].fr, voice: 'Canadian', lang: 'fr-CA' },
  ])
  await page.locator(`[data-choice="${start.choices[0].id}"]`).click()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)
  const next = story.scenes.find((scene) => scene.id === start.choices[0].next_scene_id)
  await page.getByRole('button', { name: `Hear ${next.sentences[0].fr}` }).click()
  await page.getByRole('button', { name: 'Back to previous scene' }).click()
  await expect(page.getByRole('button', { name: `Hear ${start.sentences[0].fr}` })).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(4)

  await page.evaluate(() => { window.speechTest.voices = [{ name: 'Remote', lang: 'fr-CA', localService: false }] })
  await page.getByRole('button', { name: `Hear ${start.sentences[0].fr}` }).click()
  await expect(page.locator('#speech-note')).toContainText('No on-device French voice', { timeout: 5000 })
  await fits(page)
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(4)
  await page.getByRole('button', { name: `Hear ${start.choices[1].fr}` }).click()
  await page.evaluate(() => {
    window.speechTest.voices.push({ name: 'French', lang: 'fr-FR', localService: true })
    window.speechTest.voicesChanged()
  })
  await expect.poll(() => page.evaluate(() => window.speechTest.spoken.at(-1))).toEqual({
    text: start.choices[1].fr, voice: 'French', lang: 'fr-FR',
  })
  await page.evaluate(() => window.speechTest.last.onerror())
  await expect(page.locator('#speech-note')).toContainText('Could not play speech')
  await page.getByRole('button', { name: `Hear ${start.sentences[0].fr}` }).click()
  await page.getByRole('button', { name: 'Leave story' }).click()
  await expect(page.getByRole('button', { name: 'Read story' })).toBeVisible()
  expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(5)
  await page.getByRole('button', { name: 'Read story' }).click()
  await page.evaluate(() => { window.speechTest.voices = [] })
  await page.getByRole('button', { name: `Hear ${start.sentences[0].fr}` }).click()
  await page.locator(`[data-choice="${start.choices[0].id}"]`).click()
  await page.evaluate(() => {
    window.speechTest.voices = [{ name: 'Canadian', lang: 'fr-CA', localService: true }]
    window.speechTest.voicesChanged()
  })
  expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(6)
  await page.evaluate(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }) })
  await page.getByRole('button', { name: `Hear ${next.sentences[0].fr}` }).click()
  await expect(page.locator('#speech-note')).toContainText('Text-to-speech is unavailable')
})

for (const width of [320, 480]) {
  for (const app of ['verb-patterns', 'word-families']) {
    test(`Verb Memory complete learning loop through ${app} fits ${width}px offline`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
      await page.goto(`./${app}/`)
      await expect(page.locator('#status')).toContainText('Saved for offline')
      await context.setOffline(true)
      await page.reload()
      for (const [index, verb] of verbs.entries()) {
        const forms = verb.tenses[0].forms
        await page.locator('#verb').selectOption(String(index))
        await expect(page.locator('.sentence')).toContainText(forms[0].answer)
        await expect(page.locator('#view')).toContainText(forms[0].meaning)
        await page.locator('summary').click()
        await expect(page.locator('tbody td')).toHaveText(forms.map((form) => form.answer))
        await expect(page.locator('details')).toContainText(verb.family_note)
        await fits(page)
        await page.getByRole('button', { name: 'Practise a variation' }).click()
        await expect(page.locator('details, [data-speak]')).toHaveCount(0)
        const wrong = forms.find((form) => form.answer !== forms[1].answer).answer
        await page.locator(`[data-choice="${wrong}"]`).click()
        await expect(page.locator('#feedback')).toContainText('Not quite')
        await fits(page)
        await page.locator(`[data-choice="${forms[1].answer}"]`).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText(forms[1].meaning)
        await page.getByRole('button', { name: 'Hide & rebuild' }).click()
        await expect(page.locator('.sentence, details, [data-speak]')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Check sentence' })).toBeDisabled()
        for (const slot of [1, 0, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
        await page.getByRole('button', { name: 'Check sentence' }).click()
        await expect(page.locator('#feedback')).toContainText('Not quite')
        await fits(page)
        while (await page.locator('[data-undo]').count()) await page.locator('[data-undo]').last().click()
        for (const slot of [0, 1, 2, 3]) {
          await page.locator(`[data-part="${slot}"]`).focus()
          await page.keyboard.press('Enter')
        }
        await page.getByRole('button', { name: 'Check sentence' }).click()
        await expect(page.locator('#feedback')).toContainText('exact model')
        await expect(page.locator('#view')).toContainText(forms[0].meaning)
        await fits(page)
        await page.getByRole('button', { name: 'Rebuild again' }).click()
        await expect(page.locator('[data-undo]')).toHaveCount(0)
        await page.getByRole('button', { name: 'Review model' }).click()
        await page.getByRole('button', { name: 'Hide & rebuild' }).click()
        for (const slot of [0, 1, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
        await page.getByRole('button', { name: 'Check sentence' }).click()
        await page.getByRole('button', { name: 'Try a new subject' }).click()
        await expect(page.locator('[data-part], [data-choice], [data-speak], details')).toHaveCount(0)
        await page.locator('#answer').fill('wrong')
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText('Not quite')
        await expect(page.locator('#answer')).toHaveValue('wrong')
        await fits(page)
        await page.locator('#answer').fill(forms[3].answer)
        await page.keyboard.press('Enter')
        await expect(page.locator('#view')).toContainText(forms[3].meaning)
        await expect(page.locator('#feedback')).toContainText('fits the new subject')
        await fits(page)
        await page.getByRole('button', { name: 'Another variation' }).click()
        await expect(page.locator('#view')).toContainText(forms[1].meaning)
      }
    })
  }

  test(`story translations, every route and navigation work at ${width}px offline`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await page.goto('./branching-stories/')
    await expect(page.locator('#status')).toContainText('Saved for offline')
    await context.setOffline(true)
    await page.reload()
    const routes = []
    function walk(id, path = []) {
      const scene = story.scenes.find((entry) => entry.id === id)
      if (scene.ending_label) routes.push(path)
      else for (const choice of scene.choices) walk(choice.next_scene_id, [...path, choice.id])
    }
    walk(story.start_scene_id)
    for (const route of routes) {
      let scene = story.scenes[0]
      for (const choiceId of route) {
        await expect(page.locator('h1')).toBeFocused()
        for (const toggle of await page.locator('[data-toggle]').all()) {
          await toggle.scrollIntoViewIfNeeded()
          await toggle.focus()
          await page.keyboard.press('Enter')
          await expect(toggle).toHaveAttribute('aria-expanded', 'true')
          await expect(toggle).toBeFocused()
          await expect(page.locator(`#${await toggle.getAttribute('aria-controls')}`)).toBeVisible()
        }
        await expect(page.locator('[data-choice]')).toHaveCount(2)
        await fits(page)
        const choice = scene.choices.find((entry) => entry.id === choiceId)
        await page.locator(`[data-choice="${choiceId}"]`).click()
        scene = story.scenes.find((entry) => entry.id === choice.next_scene_id)
      }
      await expect(page.locator('h1')).toHaveText(scene.ending_label)
      await page.getByRole('button', { name: 'Choose another path' }).click()
      await expect(page.locator('[data-toggle][aria-expanded="true"]')).not.toHaveCount(0)
      await page.goForward()
      await expect(page.locator('h1')).toHaveText(scene.ending_label)
      await page.getByRole('button', { name: 'Read again' }).click()
      await expect(page.locator('[data-toggle][aria-expanded="true"]')).toHaveCount(0)
    }
    const toggle = page.locator('[data-toggle]').first()
    await toggle.click()
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await page.locator('[data-choice="park"]').click()
    await page.getByRole('button', { name: 'Back to previous scene' }).click()
    await expect(page.locator('[data-choice="park"]')).toBeVisible()
    await page.locator('#leave').click()
    await expect(page.getByRole('button', { name: 'Read story' })).toBeVisible()
    await page.getByRole('button', { name: 'Read story' }).click()
    await page.locator('[data-choice="library"]').click()
    await page.reload()
    await expect(page.locator('[data-choice="park"]')).toBeVisible()
  })
}

test('story history stays navigable across a replay boundary', async ({ page }) => {
  await page.goto('./branching-stories/')
  let scene = story.scenes.find((entry) => entry.id === story.start_scene_id)
  while (!scene.ending_label) {
    const choice = scene.choices[0]
    await page.locator(`[data-choice="${choice.id}"]`).click()
    scene = story.scenes.find((entry) => entry.id === choice.next_scene_id)
  }
  await expect(page.locator('h1')).toHaveText(scene.ending_label)
  await page.getByRole('button', { name: 'Read again' }).click()
  await page.locator('[data-toggle]').first().click()
  await page.locator('[data-choice="library"]').click()
  const library = await page.locator('#view p[lang="fr"]').allTextContents()
  await page.goBack()
  await expect(page.locator('[data-choice="library"]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('[data-choice="library"]')).toBeVisible()
  await expect(page.locator('[data-toggle]').first()).toHaveAttribute('aria-expanded', 'true')
  await page.goForward()
  await expect(page.locator('[data-choice="library"]')).toBeVisible()
  await page.goForward()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText(library)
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
      await page.getByRole('button', { name: 'Hide & rebuild' }).click()
      await expect(page.getByRole('button', { name: 'Check sentence' })).toBeVisible()
    } else {
      await page.locator('[data-choice="park"]').click()
      await expect(page.locator('[data-choice="play"]')).toBeVisible()
    }
  })
}
