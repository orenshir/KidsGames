import { expect, test } from '@playwright/test'
import { verbs, validateVerbs, sentence } from '../verb-patterns/content.js'
import { story, parkStory, stories, validateStory } from '../branching-stories/content.js'

const apps = ['verb-patterns', 'branching-stories']
const clone = (data) => JSON.parse(JSON.stringify(data))

async function choiceTarget(page, forms) {
  const prompt = await page.locator('.sentence').textContent()
  return forms.find((form) => sentence([form.chunks[0], '____', ...form.chunks.slice(2)]) === prompt)
}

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

async function noScroll(page) {
  await fits(page)
  expect(await page.locator('main').evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1)
}

test('companion contracts validate authored content and reject malformed entries', () => {
  expect(() => validateVerbs(verbs)).not.toThrow()
  stories.forEach((item) => expect(() => validateStory(item)).not.toThrow())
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
    (data) => { data.credit = '' },
    (data) => { data.model = '' },
    (data) => { data.sentences[0].en = '' },
    (data) => { data.sentences[1].id = data.sentences[0].id },
    (data) => { data.sentences = [] },
  ]) {
    const data = clone(story); mutate(data)
    expect(() => validateStory(data)).toThrow(/Story /)
  }
  for (const mutate of [
    (data) => { data.sentences[1].choices[0].next = 'missing' },
    (data) => { data.sentences[1].choices[0].en = '' },
    (data) => { data.sentences[2].next = 'missing' },
  ]) {
    const data = clone(parkStory); mutate(data)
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
  expect(story.credit).toContain('Elizur Wright')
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
        speak: (sentence) => {
          window.speechTest.last = sentence
          window.speechTest.spoken.push({ text: sentence.text, voice: sentence.voice.name })
        },
        cancel: () => { window.speechTest.cancellations++ },
        addEventListener: () => {},
        removeEventListener: () => {},
      }, configurable: true,
    })
  })
  await page.goto('./verb-patterns/')
  await page.locator('[data-verb="0"]').click()
  await page.getByRole('button', { name: 'Hear Je joue au parc.' }).click()
  expect(await page.evaluate(() => window.speechTest.last.rate)).toBe(0.75)
  await page.getByRole('button', { name: 'Play memory games' }).click()
  await page.getByRole('button', { name: 'Sentence builder' }).click()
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

for (const app of ['verb-patterns']) {
  test(`Verb Memory stops speech and pending voices on lifecycle changes through ${app}`, async ({ page }) => {
    await page.addInitScript(() => {
      const listeners = new Set()
      window.speechTest = {
        voices: [{ name: 'Canadian', lang: 'fr-CA', localService: true }],
        spoken: [], cancellations: 0,
        voicesChanged: () => { for (const listener of listeners) listener() },
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: class { constructor(text) { this.text = text } }, configurable: true,
      })
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          getVoices: () => window.speechTest.voices,
          speak: (sentence) => window.speechTest.spoken.push(sentence),
          cancel: () => { window.speechTest.cancellations++ },
          addEventListener: (type, listener) => { if (type === 'voiceschanged') listeners.add(listener) },
          removeEventListener: (type, listener) => { if (type === 'voiceschanged') listeners.delete(listener) },
        }, configurable: true,
      })
    })
    await page.goto(`./${app}/`)
    await page.locator('[data-verb="0"]').click()
    await page.getByRole('button', { name: 'Hear Je joue au parc.' }).click()
    await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
    await page.evaluate(() => window.speechTest.spoken[0].onerror())
    await expect(page.locator('#speech-note')).toBeEmpty()
    await page.evaluate(() => window.speechTest.spoken[1].onerror())
    await expect(page.locator('#speech-note')).toContainText('Could not play speech')

    await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(2)
    await page.evaluate(() => window.speechTest.spoken[2].onerror())
    await expect(page.locator('#speech-note')).toBeEmpty()

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      window.speechTest.voices = []
    })
    for (const event of ['visibilitychange', 'pagehide']) {
      await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
      await expect(page.locator('#speech-note')).toContainText('Loading')
      await page.evaluate((event) => {
        if (event === 'visibilitychange') {
          Object.defineProperty(document, 'hidden', { value: true, configurable: true })
          document.dispatchEvent(new Event(event))
          Object.defineProperty(document, 'hidden', { value: false, configurable: true })
        } else window.dispatchEvent(new Event(event))
        window.speechTest.voices = [{ name: 'Canadian', lang: 'fr-CA', localService: true }]
        window.speechTest.voicesChanged()
      }, event)
      expect(await page.evaluate(() => window.speechTest.spoken)).toHaveLength(3)
      await page.evaluate(() => { window.speechTest.voices = [] })
    }
    await page.evaluate(() => { window.speechTest.voices = [{ name: 'Canadian', lang: 'fr-CA', localService: true }] })
    await page.getByRole('button', { name: 'Hear jouer', exact: true }).click()
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
    expect(await page.evaluate(() => window.speechTest.cancellations)).toBe(3)
  })
}

test('Verb Memory keeps keyboard focus while changing verbs', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.locator('[data-verb="1"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Study the model' })).toBeVisible()
  await page.getByRole('button', { name: 'Forms & clues' }).click()
  await expect(page.locator('tbody td:first-of-type')).toHaveText(verbs[1].tenses[0].forms.map((form) => form.answer))
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await expect(page.locator('h1')).toBeFocused()
  await page.locator('[data-verb="2"]').focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Forms & clues' }).click()
  await expect(page.locator('tbody td:first-of-type')).toHaveText(verbs[2].tenses[0].forms.map((form) => form.answer))
})

test('Verb Memory revisits every subject and offers review or skipping without penalties', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.locator('[data-verb="3"]').click()
  const forms = verbs[3].tenses[0].forms
  for (let round = 0; round < 6; round++) {
    await expect(page.locator('.sentence')).toHaveText(
      forms[round].chunks.join(' ').replace(/' /g, "'").replace(/ \./g, '.'))
    await page.getByRole('button', { name: 'Play memory games' }).click()
    await expect(page.locator('[data-choice]')).toHaveCount(new Set(forms.map((form) => form.answer)).size)
    await page.getByRole('button', { name: 'Sentence builder' }).click()
    for (const slot of [0, 1, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
    await page.getByRole('button', { name: 'Check sentence' }).click()
    await page.getByRole('button', { name: 'Check my memory' }).click()
    for (let check = 0; check < 6; check++) {
      await page.locator('#answer').fill(forms[(round + check + 3) % 6].answer)
      await page.getByRole('button', { name: 'Check form' }).click()
      await page.getByRole('button', { name: check === 5 ? 'See recall summary' : 'Next subject' }).click()
    }
    await page.getByRole('button', { name: 'Practise again' }).click()
  }
  await expect(page.locator('.sentence')).toHaveText("J'ai faim.")
  await page.getByRole('button', { name: 'Play memory games' }).click()
  await page.getByRole('button', { name: 'Sentence builder' }).click()
  await page.locator('[data-part="1"]').click()
  await page.getByRole('button', { name: 'Review model' }).click()
  await expect(page.locator('.sentence')).toHaveText("J'ai faim.")
  await page.getByRole('button', { name: 'Play memory games' }).click()
  await page.getByRole('button', { name: 'Sentence builder' }).click()
  await expect(page.locator('[data-undo]')).toHaveCount(0)
})

test('Verb Memory records only independent recall, allows review, and resets with two taps', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.locator('[data-verb="1"]').click()
  await page.getByRole('button', { name: 'Check my memory' }).click()
  await page.locator('#answer').fill('sommes')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Next subject' }).click()
  await page.locator('#answer').fill('etes')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Not quite')
  await page.locator('#answer').fill('êtes')
  await page.keyboard.press('Enter')
  await expect(page.locator('#view')).toContainText('Practised with help')
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await expect(page.locator('[data-verb="1"]')).toContainText('1/6 forms recalled')
  await page.reload()
  await expect(page.locator('[data-verb="1"]')).toContainText('1/6 forms recalled')
  await page.locator('[data-verb="1"]').click()
  await page.getByRole('button', { name: 'Check my memory' }).click()
  await page.getByRole('button', { name: 'Review this form' }).click()
  await expect(page.locator('#feedback')).toContainText('Nous sommes à la maison.')
  await page.locator('#answer').fill('sommes')
  await page.keyboard.press('Enter')
  await expect(page.locator('#view')).toContainText('Practised with help')
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await expect(page.locator('[data-verb="1"]')).toContainText('Not checked yet')
  await page.locator('[data-verb="1"]').click()
  await page.getByRole('button', { name: 'Check my memory' }).click()
  for (let round = 0; round < 6; round++) {
    await page.locator('#answer').fill(verbs[1].tenses[0].forms[(round + 3) % 6].answer)
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: round === 5 ? 'See recall summary' : 'Next subject' }).click()
  }
  await expect(page.locator('#view')).toContainText('6/6 forms recalled')
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await page.getByRole('button', { name: 'Reset recall' }).click()
  await expect(page.locator('[data-verb="1"]')).toContainText('6/6 forms recalled')
  await page.getByRole('button', { name: 'Keep progress' }).click()
  await expect(page.locator('[data-verb="1"]')).toContainText('6/6 forms recalled')
  await page.getByRole('button', { name: 'Reset recall' }).click()
  await page.getByRole('button', { name: 'Confirm reset' }).click()
  await page.reload()
  await expect(page.locator('[data-verb] small')).toHaveText(verbs.map(() => 'Not checked yet'))
})

test('Verb Memory merges recall changes across open instances', async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('./verb-patterns/')
  await other.goto('./verb-patterns/')
  await page.locator('[data-verb="1"]').click()
  await page.getByRole('button', { name: 'Check my memory' }).click()
  await page.locator('#answer').fill('sommes')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Next subject' }).click()
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()

  await other.locator('[data-verb="0"]').click()
  await other.getByRole('button', { name: 'Check my memory' }).click()
  await other.locator('#answer').fill('jouons')
  await other.keyboard.press('Enter')
  await other.getByRole('button', { name: 'Next subject' }).click()
  await other.getByRole('button', { name: 'Verbs', exact: true }).click()
  await expect(page.locator('[data-verb="0"]')).toContainText('1/6 forms recalled')
  await expect(page.locator('[data-verb="1"]')).toContainText('1/6 forms recalled')
  await expect(other.locator('[data-verb="0"]')).toContainText('1/6 forms recalled')
  await expect(other.locator('[data-verb="1"]')).toContainText('1/6 forms recalled')

  await page.getByRole('button', { name: 'Reset recall' }).click()
  await page.getByRole('button', { name: 'Confirm reset' }).click()
  await expect(other.locator('[data-verb] small')).toHaveText(verbs.map(() => 'Not checked yet'))
  await other.close()
})

test('Verb Memory keeps playing when progress storage fails', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('Storage blocked') }
    Storage.prototype.setItem = () => { throw new Error('Storage blocked') }
  })
  await page.goto('./verb-patterns/')
  await expect(page.locator('#status')).toContainText('Could not load')
  await page.locator('[data-verb="0"]').click()
  await page.getByRole('button', { name: 'Check my memory' }).click()
  await page.locator('#answer').fill('jouons')
  await page.keyboard.press('Enter')
  await expect(page.locator('#status')).toContainText('Progress saving unavailable')
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await expect(page.locator('[data-verb="0"]')).toContainText('1/6 forms recalled')
})

for (const width of [320, 480]) {
  for (const [index, verb] of verbs.entries()) {
    test(`Verb Memory mixes all ${verb.infinitive} variations and fades spelling support at ${width}px offline`, async ({ page, context }) => {
      test.setTimeout(90000)
      const forms = verb.tenses[0].forms
      await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
      await page.goto('./verb-patterns/')
      await expect(page.locator('#status')).toContainText('Saved for offline')
      await context.setOffline(true)
      await page.reload()
      await page.locator(`[data-verb="${index}"]`).click()
      expect(await page.locator('.explanation-lines').first().evaluate((node) => {
        const list = getComputedStyle(node)
        const item = getComputedStyle(node.querySelector('li'))
        return { marker: list.listStyleType, padding: list.paddingLeft, gap: list.rowGap,
          itemPadding: item.paddingTop, background: item.backgroundColor }
      })).toEqual({ marker: 'none', padding: '0px', gap: '4px', itemPadding: '0px', background: 'rgba(0, 0, 0, 0)' })
      await page.evaluate(() => { Math.random = () => 0 })
      await page.getByRole('button', { name: 'Play memory games' }).click()
      const subjects = []
      for (let round = 0; round < 6; round++) {
        const target = await choiceTarget(page, forms)
        subjects.push(target.subject_id)
        await expect(page.locator('[data-choice]')).toHaveCount(new Set(forms.map((form) => form.answer)).size)
        await expect(page.locator('[data-speak]')).toHaveCount(0)
        if (round === 0) {
          await page.locator(`[data-choice="${forms.find((form) => form.answer !== target.answer).answer}"]`).click()
          await expect(page.locator('#feedback')).toContainText('Not quite')
          await expect(page.getByRole('button', { name: 'Next subject' })).toBeDisabled()
        }
        await page.locator(`[data-choice="${target.answer}"]`).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText(target.meaning)
        await fits(page)
        await page.getByRole('button', { name: 'Next subject' }).click()
      }
      expect(new Set(subjects).size).toBe(6)
      for (let round = 0; round < 6; round++) {
        const model = await page.locator('.sentence').textContent()
        const form = forms.find((item) => sentence(item.chunks) === model)
        expect(form.subject_id).toBe(subjects[round])
        await page.getByRole('button', { name: 'Hide & spell' }).click()
        let previousLength = form.answer.length
        while (true) {
          await expect(page.locator('[data-speak]')).toHaveCount(0)
          const input = page.locator('#spelling-answer')
          const prefix = await input.getAttribute('data-prefix')
          expect(prefix.length).toBeLessThan(previousLength)
          previousLength = prefix.length
          if (round === 0 && prefix) {
            await input.fill('wrong')
            await page.keyboard.press('Enter')
            await expect(input).toHaveValue('wrong')
            await expect(page.locator('#feedback')).toContainText('Not quite')
            await page.getByRole('button', { name: 'Review this form' }).click()
            await expect(page.locator('.sentence')).toHaveText(model)
            await page.getByRole('button', { name: 'Hide & spell' }).click()
            await expect(page.locator('#spelling-answer')).toBeEmpty()
          }
          await page.locator('#spelling-answer').fill(form.answer.slice(prefix.length))
          await page.keyboard.press('Enter')
          await expect(page.locator('.sentence')).toHaveText(model)
          await fits(page)
          if (!prefix) break
          await page.getByRole('button', { name: 'Less support' }).click()
        }
        await page.getByRole('button', { name: round === 5 ? 'Finish spelling' : 'Next subject' }).click()
      }
      await expect(page.getByRole('heading', { name: 'Spelling practice complete' })).toBeVisible()
      expect(await page.evaluate(() => localStorage.getItem('verb-patterns-recall-v1'))).toBeNull()
      await page.getByRole('button', { name: 'Check my memory' }).click()
      for (let round = 0; round < 6; round++) {
        await page.locator('#answer').fill(forms[(round + 3) % 6].answer)
        await page.keyboard.press('Enter')
        await page.getByRole('button', { name: round === 5 ? 'See recall summary' : 'Next subject' }).click()
      }
      await expect(page.locator('#view')).toContainText('6/6 forms recalled')
      await page.getByRole('button', { name: 'Verbs', exact: true }).click()
      await page.locator(`[data-verb="${index}"]`).click()
      await page.evaluate(() => { Math.random = () => 0.99 })
      await page.getByRole('button', { name: 'Play memory games' }).click()
      expect((await choiceTarget(page, forms)).subject_id).not.toBe(subjects[0])
      await page.getByRole('button', { name: 'Verbs', exact: true }).click()
      await page.reload()
      await expect(page.locator(`[data-verb="${index}"]`)).toContainText('6/6 forms recalled')
    })
  }
}

test('Verb Memory spelling accepts equivalent accents but requires correct accents and can restart directly', async ({ page }) => {
  await page.goto('./verb-patterns/')
  await page.locator('[data-verb="1"]').click()
  await page.evaluate(() => { Math.random = () => 0.99 })
  await page.getByRole('button', { name: 'Spelling steps' }).click()
  while (!(await page.locator('.sentence').textContent()).startsWith('Vous')) {
    const model = await page.locator('.sentence').textContent()
    const form = verbs[1].tenses[0].forms.find((item) => sentence(item.chunks) === model)
    await page.getByRole('button', { name: 'Hide & spell' }).click()
    while (true) {
      const prefix = await page.locator('#spelling-answer').getAttribute('data-prefix')
      await page.locator('#spelling-answer').fill(form.answer.slice(prefix.length))
      await page.keyboard.press('Enter')
      if (!prefix) break
      await page.getByRole('button', { name: 'Less support' }).click()
    }
    await page.getByRole('button', { name: 'Next subject' }).click()
  }
  await page.getByRole('button', { name: 'Hide & spell' }).click()
  while (await page.locator('#spelling-answer').getAttribute('data-prefix')) {
    const prefix = await page.locator('#spelling-answer').getAttribute('data-prefix')
    await page.locator('#spelling-answer').fill('êtes'.slice(prefix.length))
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Less support' }).click()
  }
  await page.locator('#spelling-answer').fill('etes')
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('Not quite')
  await page.locator('#spelling-answer').fill('ÊTES'.normalize('NFD'))
  await page.keyboard.press('Enter')
  await expect(page.locator('#feedback')).toContainText('spelling fits')
  await page.getByRole('button', { name: 'Verbs', exact: true }).click()
  await page.locator('[data-verb="1"]').click()
  await page.getByRole('button', { name: 'Spelling steps' }).click()
  await expect(page.getByRole('heading', { name: 'Spelling model · 1/6' })).toBeVisible()
})

for (const width of [320, 360, 390, 480]) {
  test(`Verb Memory verb picker fits ${width}px without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 480 ? 854 : 640 })
    await page.goto('./verb-patterns/')
    await expect(page.locator('[data-verb]')).toHaveCount(6)
    await noScroll(page)
    await page.getByRole('button', { name: 'Reset recall' }).click()
    await noScroll(page)
  })
}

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
  expect(await page.evaluate(() => window.speechTest.last.rate)).toBe(0.75)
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
  await page.getByRole('button', { name: 'Stories', exact: true }).click()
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
  await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'Review story' }).click()
  await page.evaluate(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }) })
  await page.getByRole('button', { name: `Hear ${story.sentences.at(-1).fr}` }).click()
  await expect(page.locator('#speech-note')).toContainText('Text-to-speech is unavailable')
})

for (const width of [320, 480]) {
  for (const app of ['verb-patterns']) {
    test(`Verb Memory complete learning loop through ${app} fits ${width}px offline`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
      await page.goto(`./${app}/`)
      await expect(page.locator('#status')).toContainText('Saved for offline')
      await context.setOffline(true)
      await page.reload()
      await noScroll(page)
      for (const [index, verb] of verbs.entries()) {
        const forms = verb.tenses[0].forms
        await page.locator(`[data-verb="${index}"]`).click()
        await expect(page.locator('.sentence')).toContainText(forms[0].answer)
        await expect(page.locator('#view')).toContainText(forms[0].meaning)
        await expect(page.locator('#view > .explanation-lines').first()).toContainText(verb.tenses[0].construction_note)
        await fits(page)
        await page.getByRole('button', { name: 'Forms & clues' }).click()
        await expect(page.locator('tbody td:first-of-type')).toHaveText(forms.map((form) => form.answer))
        await expect(page.locator('#view')).toContainText(verb.family_note)
        await fits(page)
        await page.getByRole('button', { name: 'Back to model' }).click()
        await page.getByRole('button', { name: 'Play memory games' }).click()
        await expect(page.locator('details, [data-speak]')).toHaveCount(0)
        const target = await choiceTarget(page, forms)
        const wrong = forms.find((form) => form.answer !== target.answer).answer
        await page.locator(`[data-choice="${wrong}"]`).click()
        await expect(page.locator('#feedback')).toContainText('Not quite')
        await expect(page.locator('#feedback')).toBeFocused()
        await fits(page)
        await page.locator(`[data-choice="${target.answer}"]`).focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#feedback')).toContainText(target.meaning)
        await expect(page.locator('#feedback')).toBeFocused()
        await fits(page)
        for (let round = 1; round < 3; round++) {
          await page.getByRole('button', { name: 'Next subject' }).click()
          const next = await choiceTarget(page, forms)
          await page.locator(`[data-choice="${next.answer}"]`).click()
          await fits(page)
        }
        await page.getByRole('button', { name: 'Sentence builder' }).click()
        await expect(page.locator('.sentence, details, [data-speak]')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Check sentence' })).toBeDisabled()
        for (const slot of [1, 0, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
        await page.getByRole('button', { name: 'Check sentence' }).click()
        await expect(page.locator('#feedback')).toContainText('Not quite')
        await expect(page.locator('#feedback')).toBeFocused()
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
        await page.getByRole('button', { name: 'Build again' }).click()
        await expect(page.locator('[data-undo]')).toHaveCount(0)
        await page.getByRole('button', { name: 'Review model' }).click()
        await page.getByRole('button', { name: 'Play memory games' }).click()
        await page.getByRole('button', { name: 'Sentence builder' }).click()
        for (const slot of [0, 1, 2, 3]) await page.locator(`[data-part="${slot}"]`).click()
        await page.getByRole('button', { name: 'Check sentence' }).click()
        await page.getByRole('button', { name: 'Check my memory' }).click()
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
        await expect(page.locator('#view')).toContainText('Practised with help')
        await fits(page)
        for (let check = 1; check < 6; check++) {
          await page.getByRole('button', { name: 'Next subject' }).click()
          await page.locator('#answer').fill(forms[(check + 3) % 6].answer)
          await page.keyboard.press('Enter')
          await fits(page)
        }
        await page.getByRole('button', { name: 'See recall summary' }).click()
        await expect(page.locator('#view')).toContainText('5/6 forms recalled')
        await fits(page)
        await page.getByRole('button', { name: 'Practise again' }).click()
        await expect(page.locator('#view')).toContainText(forms[1].meaning)
        await page.getByRole('button', { name: 'Verbs', exact: true }).click()
        await expect(page.locator(`[data-verb="${index}"]`)).toContainText('5/6 forms recalled')
      }
      await page.reload()
      await expect(page.locator('[data-verb] small')).toHaveText(verbs.map(() => '5/6 forms recalled'))
      await noScroll(page)
    })
  }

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
    await expect(page.locator('[data-answer]')).toHaveCount(0)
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
    const storiesButton = page.getByRole('button', { name: 'Stories', exact: true })
    await expect(storiesButton).toHaveText('Stories')
    await storiesButton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Read story' })).toBeVisible()
    await page.getByRole('button', { name: 'Read story' }).click()
    await page.getByRole('button', { name: 'Next sentence' }).click()
    await page.reload()
    await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[0].fr)
  })
}

test('branching story offers different paths and session-only word marks offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./branching-stories/')
  await expect(page.locator('#status')).toContainText('Saved for offline')
  await context.setOffline(true)
  await page.reload()
  await page.locator('[data-word="renard"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-word="renard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Words I know: 1' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Words I know: 0' })).toBeVisible()
  await page.keyboard.press('Enter')
  await page.locator('#leave').click()
  await expect(page.locator('[data-story]')).toHaveCount(3)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  for (const item of stories.slice(1)) {
    const title = page.locator(`[data-story="${item.id}"] span`)
    await expect(title).toHaveAttribute('lang', 'fr')
    await expect(title).toHaveText(item.title)
    await expect(title.locator('..')).not.toHaveAttribute('lang', 'fr')
  }
  await fits(page)
  await page.getByRole('button', { name: `Read ${parkStory.title}` }).click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await expect(page.getByRole('heading', { name: 'Choose what happens next', exact: true })).toBeVisible()
  await expect(page.locator('.word-thing').first()).toBeVisible()
  await expect(page.locator('.word-action').first()).toBeVisible()
  await page.locator('[data-toggle]').click()
  await expect(page.locator('#translation')).toContainText('She looks at the dog.')
  for (const [index, choice] of parkStory.sentences[1].choices.entries()) {
    const translation = page.locator('#translation p').nth(index + 1)
    await expect(translation.locator('span')).toHaveAttribute('lang', 'fr')
    await expect(translation.locator('span')).toHaveText(choice.fr)
    await expect(translation).toHaveText(`${choice.fr} — ${choice.en}`)
    await expect(translation).not.toHaveAttribute('lang', 'fr')
  }
  await fits(page)
  await page.locator('[data-choice="0"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#view p[lang="fr"]')).toHaveText('Le chien joue avec une balle.')
  await page.locator('[data-word="chien"]').click()
  await expect(page.getByRole('heading', { name: 'Words I know: 2' })).toBeVisible()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.getByRole('button', { name: 'Finish story' }).click()
  await expect(page.locator('#view')).toContainText('Words you marked as known this session: 2')
  await page.getByRole('button', { name: 'Read again' }).click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.locator('[data-choice="1"]').click()
  await expect(page.locator('#view p[lang="fr"]')).toHaveText('Un oiseau chante dans l’arbre.')
  await page.getByRole('button', { name: 'Previous sentence' }).click()
  await expect(page.locator('[data-choice]')).toHaveCount(2)
  await page.locator('[data-choice="1"]').click()
  await page.getByRole('button', { name: 'Next sentence' }).click()
  await page.getByRole('button', { name: 'Finish story' }).click()
  await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Words I know: 0' })).toBeVisible()
})

test('picnic choices lead to their own endings offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 480, height: 854 })
  await page.goto('./branching-stories/')
  await expect(page.locator('#status')).toContainText('Saved for offline')
  await context.setOffline(true)
  await page.reload()
  await page.locator('#leave').click()
  await page.getByRole('button', { name: 'Read Un pique-nique' }).click()
  for (const [choice, ending] of [
    ['0', 'Sam partage la pomme avec Léa.'],
    ['1', 'Sam partage le fromage avec Léa.'],
  ]) {
    await page.getByRole('button', { name: 'Next sentence' }).click()
    await expect(page.getByRole('heading', { name: 'Choose what happens next', exact: true })).toBeVisible()
    await page.locator('[data-toggle]').click()
    const picnic = stories.find((item) => item.id === 'picnic')
    for (const [index, option] of picnic.sentences[1].choices.entries()) {
      const translation = page.locator('#translation p').nth(index + 1)
      await expect(translation.locator('span')).toHaveAttribute('lang', 'fr')
      await expect(translation.locator('span')).toHaveText(option.fr)
      await expect(translation).toHaveText(`${option.fr} — ${option.en}`)
      await expect(translation).not.toHaveAttribute('lang', 'fr')
    }
    await fits(page)
    await page.locator(`[data-choice="${choice}"]`).click()
    await expect(page.locator('#view p[lang="fr"]')).toHaveText(ending)
    await page.getByRole('button', { name: 'Finish story' }).click()
    await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible()
    await expect(page.locator('[data-answer]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Read again' }).click()
  }
})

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
  expect(identities.size).toBe(3)
  const keys = await page.evaluate(() => caches.keys())
  for (const prefix of ['petit-ancrage-', 'verb-patterns-', 'french-paths-']) {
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
    if (app === 'branching-stories') {
      await page.getByRole('button', { name: 'Next sentence' }).click()
      await expect(page.locator('#view p[lang="fr"]')).toHaveText(story.sentences[1].fr)
    } else if (app === 'verb-patterns') {
      await expect(page.locator('#status')).toContainText('Progress saving unavailable')
    } else {
      await expect(page.locator('#status')).toContainText('session-only')
      await page.getByRole('button', { name: 'Hide & rebuild' }).click()
      await expect(page.getByRole('button', { name: 'Check sentence' })).toBeVisible()
    }
  })
}
