import { expect, test } from '@playwright/test'
import { chapters } from './helpers.js'
import { createCards, createTopicCards } from '../french-scroll/content.js'
import { topics } from '../french-scroll/topics.js'

async function open(page) {
  await page.goto('./french-scroll/')
  await expect(page.locator('#feed article').first()).toBeVisible()
}

async function choose(page, id) {
  await page.getByRole('button', { name: 'Menu and topics' }).click()
  await page.selectOption('#topic', id)
  await expect(page.locator('#menu')).toBeHidden()
}

async function view(page, index) {
  const article = page.locator('#feed article')
  let active = Number(await article.getAttribute('data-index'))
  while (active < index) {
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    active++
  }
  while (active > index) {
    await page.getByRole('button', { name: 'Previous', exact: true }).click()
    active--
  }
  await expect(page.locator('#position')).toHaveText(new RegExp(`^${index + 1} /`))
  return article
}

async function showMeaning(article) {
  await article.locator('[data-action="meaning"]').click()
}

async function closeMeaning(page) {
  await page.getByRole('button', { name: 'Close meaning' }).click()
}

test('supplemental rules and feedback avoid unexplained technical grammar terms', () => {
  for (const topic of topics) {
    for (const text of [...topic.models.map((model) => model.rule), ...topic.practices.map((practice) => practice.why)]) {
      expect(text, topic.id).not.toMatch(/\b(conjugat\w*|infinitive|participle|adjective|definite article)\b/i)
    }
  }
})

test('time models explain yesterday, today and tomorrow in familiar words', async ({ page }) => {
  await open(page)
  await choose(page, 'topic-frequency')
  const cards = createTopicCards(topics.filter((topic) => topic.id === 'topic-frequency'))
  const index = cards.findIndex((card) => card.french?.startsWith('Hier, j’ai lu.'))
  expect(index).toBeGreaterThanOrEqual(0)
  const article = await view(page, index)
  await expect(article.locator('.rule')).toContainText('j’ai lu means I read')
  await expect(article.locator('.rule')).toContainText('je lis means I read')
  await expect(article.locator('.rule')).toContainText('je vais lire means I am going to read')
  await expect(article.locator('.rule')).not.toContainText(/participle|infinitive|conjugat/i)
})

test('opens the meaning from French text until dismissed and restores focus', async ({ page }) => {
  await open(page)
  await page.clock.install()
  const article = page.locator('#feed article').first()
  const trigger = article.locator('[data-action="meaning"]')
  await trigger.focus()
  await trigger.press('Space')
  const dialog = page.getByRole('dialog', { name: 'Meaning' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('#meaning-text')).toHaveText(chapters[0].meaning)
  await page.clock.fastForward(3000)
  await expect(dialog).toBeVisible()
  await closeMeaning(page)
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  expect(new URL(page.url()).hash).toBe('')
})

for (const viewport of [{ width: 320, height: 640 }, { width: 375, height: 667 }, { width: 480, height: 854 }]) {
  test(`uses content-height cards with compact study controls at ${viewport.width}px offline`, async ({ page, context }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await expect(page.locator('#offline')).toContainText('Saved for offline')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    const article = page.locator('#feed article').first()
    const heading = article.locator('h2')
    const rule = article.locator('.rule')
    const reader = article.getByRole('button', { name: 'Read explanation' })
    await expect(article.locator('.eyebrow, .goal')).toHaveCount(0)
    const bounds = await article.evaluate((element) => ({
      top: element.getBoundingClientRect().top,
      headingTop: element.querySelector('h2').getBoundingClientRect().top,
      bottom: element.getBoundingClientRect().bottom,
      contentBottom: element.querySelector('.rule-block').getBoundingClientRect().bottom,
    }))
    expect(bounds.headingTop - bounds.top).toBe(12)
    expect(bounds.bottom - bounds.contentBottom).toBe(16)
    await expect(page.locator('#feed article')).toHaveCount(1)
    expect((await heading.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)))).toBeGreaterThanOrEqual(31.5)
    expect((await rule.boundingBox()).y).toBe((await reader.boundingBox()).y)
    const layout = await article.evaluate((element) => {
      const actions = element.querySelector('.study-actions').getBoundingClientRect()
      const heading = element.querySelector('h2')
      const firstText = document.createRange()
      firstText.selectNodeContents(heading.querySelector('.meaning-trigger').firstChild)
      const firstLine = firstText.getClientRects()[0]
      const rule = element.querySelector('.rule').getBoundingClientRect()
      const reader = element.querySelector('[data-action="read-explanation"]').getBoundingClientRect()
      const text = element.querySelector('.rule li')
      const ruleText = document.createRange()
      ruleText.selectNodeContents(text)
      return {
        actions: actions.toJSON(), firstLine: firstLine.toJSON(),
        rule: rule.toJSON(), reader: reader.toJSON(),
        ruleFirstLine: ruleText.getClientRects()[0].toJSON(),
        panel: element.querySelector('.rule li').getBoundingClientRect().toJSON(),
        studyBottom: element.querySelector('.study-text').getBoundingClientRect().bottom,
      }
    })
    expect(layout.firstLine.top).toBeLessThan(layout.actions.bottom)
    expect(layout.firstLine.left).toBeGreaterThanOrEqual(layout.actions.right)
    expect(layout.ruleFirstLine.left).toBeGreaterThanOrEqual(layout.reader.right)
    expect(layout.panel.right).toBeCloseTo(layout.rule.right)
    expect(layout.rule.top - layout.studyBottom).toBe(8)
    await reader.focus()
    await expect(reader).toBeInViewport()
    await expect(page.locator('#next')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    const word = await view(page, 1)
    const wordLayout = await word.evaluate((element) => {
      const heading = element.querySelector('h2').getBoundingClientRect()
      const context = element.querySelector('.context').getBoundingClientRect()
      const study = element.querySelector('.study-text').getBoundingClientRect()
      const rule = element.querySelector('.rule-block').getBoundingClientRect()
      return { heading: heading.toJSON(), context: context.toJSON(), study: study.toJSON(), rule: rule.toJSON() }
    })
    expect(wordLayout.context.top).toBeCloseTo(wordLayout.heading.bottom)
    expect(wordLayout.rule.top - wordLayout.study.bottom).toBe(8)
    await page.getByRole('button', { name: 'Menu and topics' }).click()
    await expect(page.locator('#topic-goal')).toHaveText(chapters[0].learning_goal)
  })
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`flips through cards and reveals meanings at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await choose(page, 'questions')
    const chapter = chapters.find((entry) => entry.id === 'questions')
    const cards = createCards([chapter])
    for (const [index, card] of cards.entries()) {
      if (card.sentence) continue
      const article = await view(page, index)
      const meaning = article.locator('[data-action="meaning"]')
      const frenchReader = article.getByRole('button', { name: 'Listen to French' })
      const explanationReader = article.getByRole('button', { name: 'Read explanation' })
      await expect(frenchReader).toBeVisible()
      await expect(meaning).toHaveAccessibleName(card.french)
      await expect(meaning).toHaveAttribute('aria-haspopup', 'dialog')
      await expect(meaning).toHaveAccessibleDescription('Show meaning in a dialog.')
      expect((await meaning.boundingBox()).height).toBeGreaterThanOrEqual(48)
      expect((await meaning.boundingBox()).width).toBeGreaterThanOrEqual(48)
      await expect(explanationReader).toBeVisible()
      expect(await article.evaluate((element) => {
        const actions = element.querySelector('.study-actions')
        return actions.nextElementSibling.matches('h2') &&
          actions.parentElement.nextElementSibling.matches('.rule-block') &&
          element.querySelector('.rule').previousElementSibling.matches('[data-action="read-explanation"]')
      })).toBe(true)
      for (const button of [frenchReader, explanationReader]) {
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(48)
        expect((await button.boundingBox()).width).toBeGreaterThanOrEqual(48)
        await expect(button).toHaveText('')
      }
      await meaning.focus()
      const geometry = () => article.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        scroll: element.parentElement.scrollTop,
        content: [...element.querySelectorAll('h2, .study-actions, .rule')].map((item) =>
          item.getBoundingClientRect().toJSON()),
      }))
      const before = await geometry()
      await meaning.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeVisible()
      await expect(page.locator('#meaning-text')).toHaveText(card.meaning)
      await expect(page.getByRole('button', { name: 'Close meaning' })).toBeFocused()
      const close = await page.getByRole('button', { name: 'Close meaning' }).boundingBox()
      expect(close.width).toBeGreaterThanOrEqual(48)
      expect(close.height).toBeGreaterThanOrEqual(48)
      expect(close.y + close.height).toBeLessThanOrEqual(viewport.height)
      expect(await geometry()).toEqual(before)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeHidden()
      await expect(meaning).toBeFocused()
      expect(await geometry()).toEqual(before)
      expect(await article.locator('.rule').evaluate((element) =>
        getComputedStyle(element).borderLeftWidth)).toBe('0px')
      await expect(article.getByRole('button', { name: 'Read explanation' })).toBeVisible()
    }
    await view(page, 0)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.locator('#position')).toHaveText(/^2 \//)
    await expect(page.locator('#next')).toBeInViewport()
  })

  test(`explanations stay visible as instruction, model and meaning at ${viewport.width}px offline`, async ({ page, context }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await expect(page.locator('#offline')).toContainText('Saved for offline')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    await choose(page, 'questions')
    const chapter = chapters.find((entry) => entry.id === 'questions')
    const index = createCards([chapter]).findIndex((card) => card.rule === chapter.rule_clauses.order)
    const article = await view(page, index)
    const lines = article.locator('.explanation-lines')
    await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeHidden()
    await expect(lines).toBeVisible()
    await expect(lines.locator('li')).toHaveText([
      'After est-ce que, name the person before the action:',
      'Est-ce que tu vas au parc ?',
    ])
    await expect(lines.locator('.explanation-cue')).toHaveText(['After', 'person', 'before', 'action'])
    const cues = await lines.locator('.explanation-cue').evaluateAll((elements) => elements.map((element) => ({
      className: element.className,
      size: parseFloat(getComputedStyle(element).fontSize),
      colour: getComputedStyle(element).color,
      weight: getComputedStyle(element).fontWeight,
      decoration: getComputedStyle(element).textDecorationLine,
      base: parseFloat(getComputedStyle(element.closest('li')).fontSize),
    })))
    expect(cues.map((cue) => cue.className)).toEqual([
      'explanation-cue explanation-sequence',
      'explanation-cue explanation-person',
      'explanation-cue explanation-sequence',
      'explanation-cue explanation-action',
    ])
    for (const cue of cues) {
      expect(cue.size).toBeGreaterThan(cue.base)
      expect(Number(cue.weight)).toBeGreaterThanOrEqual(700)
      expect(cue.decoration).toContain('underline')
    }
    expect(cues[1].colour).not.toBe(cues[3].colour)
    const sizes = await lines.locator('li').evaluateAll((elements) => elements.map((element) =>
      parseFloat(getComputedStyle(element).fontSize)))
    expect(sizes[0]).toBeGreaterThanOrEqual(18)
    expect(sizes[1]).toBeGreaterThan(sizes[0])
    await expect(lines.locator('.explanation-example')).toHaveCSS('font-weight', '700')
    await showMeaning(article)
    await closeMeaning(page)
    await expect(lines).toBeVisible()
    await choose(page, 'time_frames')
    const time = chapters.find((entry) => entry.id === 'time_frames')
    const timeIndex = createCards([time]).findIndex((card) => card.rule === time.rule_clauses.past)
    expect(timeIndex).toBeGreaterThanOrEqual(0)
    await view(page, timeIndex)
    await expect(lines.locator('.explanation-meaning').first()).toHaveText('(I played)')
    await expect(lines.locator('.explanation-meaning').first()).toHaveCSS('font-style', 'italic')
    const reader = article.getByRole('button', { name: 'Read explanation' })
    await reader.focus()
    await expect(reader).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await expect(page.locator('#next')).toBeInViewport()
  })
}

test('shares exact models, vocabulary context and local rules across every chapter', async ({ page }) => {
  await open(page)
  for (const chapter of chapters) {
    await choose(page, chapter.id)
    const cards = createCards([chapter])
    await expect(page.locator('#feed article')).toHaveCount(1)
    for (const [index, card] of cards.entries()) {
      const article = await view(page, index)
      if (card.sentence) continue
      await expect(article.locator('h2')).toHaveText(card.french)
      await showMeaning(article)
      await expect(page.locator('#meaning-text')).toHaveText(card.meaning)
      await closeMeaning(page)
      await expect(article.locator('.rule')).toContainText(card.rule)
      if (card.context) await expect(article.locator('.context')).toHaveText(card.context)
      await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeHidden()
    }
  }
})

test('offers supported practice, explanatory retry, independent retrieval and an endless next topic', async ({ page }) => {
  await open(page)
  await choose(page, chapters[0].id)
  const cards = createCards([chapters[0]])
  const index = cards.findIndex((card) => card.sentence)
  let article = await view(page, index)
  await expect(article.locator('details')).toHaveAttribute('open', '')
  await expect(article.getByRole('button', { name: 'Listen', exact: true })).toBeHidden()
  await article.getByRole('button', { name: 'joué', exact: true }).click()
  await expect(article.locator('.feedback')).toContainText('Not quite.')
  await expect(article.locator('.feedback')).toContainText(cards[index].sentence.why)
  await article.getByRole('button', { name: 'jouer', exact: true }).click()
  await expect(article.locator('.feedback')).toContainText('Yes')
  await expect(article.locator('.answer-slot')).toHaveText('jouer')
  await article.getByRole('button', { name: 'Try again' }).click()
  await expect(article.locator('.answer-slot')).toHaveText('___')
  await expect(article.locator('.feedback')).toBeEmpty()
  await article.getByRole('button', { name: 'Show model' }).click()
  await expect(article.locator('.model')).toContainText(cards[index].sentence.why)
  await article.getByRole('button', { name: 'Try again' }).click()
  article = await view(page, index + 1)
  await expect(article.locator('details')).not.toHaveAttribute('open', '')
  await article.getByRole('button', { name: 'Check word' }).click()
  await expect(article.locator('.feedback')).toContainText('Enter a word')
  await article.locator('input').fill('  JOUER  ')
  await article.locator('input').press('Enter')
  await expect(article.locator('.feedback')).toContainText('Yes')
  await expect(article.locator('.answer-slot')).toHaveText('jouer')
  await page.getByRole('button', { name: 'Next topic' }).click()
  await expect(page.locator('#topic')).toHaveValue(chapters[1].id)
  await expect(page.locator('#position')).toHaveText(`1 / ${createCards([chapters[1]]).length}`)
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`preserves practice when reversing a full cache at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page)
    const cards = createCards([chapters[0]])
    const index = cards.findIndex((card) => card.sentence)
    const article = await view(page, index)
    const valid = cards[index].sentence.valid_choice
    const answer = Array.isArray(valid) ? valid[0] : valid
    await article.locator('input').fill(answer)
    await article.getByRole('button', { name: 'Check word' }).click()
    await expect(article.locator('.feedback')).toContainText('Yes')
    await page.evaluate(() => {
      for (let step = 0; step < 64; step++) document.querySelector('#next').click()
      for (let step = 0; step < 64; step++) document.querySelector('#previous').click()
    })
    await expect(article).toHaveAttribute('data-index', String(index))
    await expect(article.locator('.answer-slot')).toHaveText(answer)
    await expect(article.locator('.feedback')).toContainText('Yes')
    await expect(article.getByRole('button', { name: 'Try again' })).toBeVisible()
    await expect(page.locator('#feed article')).toHaveCount(1)
    await page.evaluate(() => {
      for (let step = 0; step < 65; step++) document.querySelector('#next').click()
      for (let step = 0; step < 65; step++) document.querySelector('#previous').click()
    })
    await expect(article).toHaveAttribute('data-index', String(index))
    await expect(article.locator('.answer-slot')).toHaveText('___')
    await expect(article.locator('input')).toHaveValue('')
    await expect(article.locator('.feedback')).toBeEmpty()
  })

  test(`bounds long offline sessions and recreates earlier topics at ${viewport.width}px`, async ({ page, context }) => {
    test.setTimeout(60000)
    await page.setViewportSize(viewport)
    await open(page)
    await expect(page.locator('#offline')).toContainText('Saved for offline')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    const groups = [
      ...chapters.map((chapter) => createCards([chapter])),
      ...topics.map((topic) => createTopicCards([topic])),
    ]
    let index = 0
    for (let skip = 0; skip < 100; skip++) {
      index += groups[skip % groups.length].length
      await page.getByRole('button', { name: 'Next topic' }).click()
      await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', String(index))
      await expect(page.locator('#topic')).toHaveValue(groups[(skip + 1) % groups.length][0].chapter.id)
      await expect(page.locator('#feed article')).toHaveCount(1)
    }
    expect(await page.locator('#feed *').count()).toBeLessThan(2500)
    await page.evaluate((steps) => {
      for (let step = 0; step < steps; step++) document.querySelector('#previous').click()
    }, index)
    await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', '0')
    await expect(page.locator('#previous')).toBeDisabled()
    await expect(page.locator('#topic')).toHaveValue(chapters[0].id)
    await expect(page.locator('#feed article').first().locator('h2')).toHaveText(groups[0][0].french)
    await expect(page.locator('#feed article')).toHaveCount(1)
    expect(await page.locator('#feed *').count()).toBeLessThan(2500)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    await expect(page.locator('#next-topic')).toBeInViewport()
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
  })

  test(`keeps nearby practice and keyboard navigation through topic boundaries at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page)
    const cards = createCards([chapters[0]])
    const index = cards.length - 1
    const article = await view(page, index)
    await article.locator('input').fill('wrong')
    await article.getByRole('button', { name: 'Check word' }).click()
    await expect(article.locator('.feedback')).toContainText('Not quite.')
    await article.locator('input').fill(cards[index].sentence.valid_choice)
    await article.getByRole('button', { name: 'Check word' }).click()
    await expect(article.locator('.feedback')).toContainText('Yes')
    await page.getByRole('button', { name: 'Next topic' }).click()
    await page.keyboard.press('ArrowLeft')
    await expect(article).toBeFocused()
    await expect(article.locator('.answer-slot')).toHaveText(cards[index].sentence.valid_choice)
    await article.getByRole('button', { name: 'Try again' }).click()
    await expect(article.locator('.answer-slot')).toHaveText('___')
    await expect(article.locator('.feedback')).toBeEmpty()
    await expect(article.locator('input')).toBeFocused()
  })
}

test('flips back through topics while keeping only the active card rendered', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page)
  for (const chapter of chapters.slice(0, 3)) await page.getByRole('button', { name: 'Next topic' }).click()
  await expect(page.locator('#feed article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await expect(page.locator('#topic')).toHaveValue(chapters[2].id)
  await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', String(
    createCards([chapters[0]]).length + createCards([chapters[1]]).length +
    createCards([chapters[2]]).length - 1))
})

test('accepts every authored valid candidate and explains incorrect candidates', async ({ page }) => {
  await open(page)
  for (const chapter of chapters) {
    await choose(page, chapter.id)
    const cards = createCards([chapter])
    for (const [index, card] of cards.entries()) {
      if (!card.sentence) continue
      const article = await view(page, index)
      const valid = Array.isArray(card.sentence.valid_choice) ? card.sentence.valid_choice : [card.sentence.valid_choice]
      const invalid = card.choices.find((choice) => !valid.includes(choice))
      if (invalid) {
        await article.locator('input').fill(invalid)
        await article.getByRole('button', { name: 'Check word' }).click()
        await expect(article.locator('.feedback')).toContainText(`Not quite. ${card.sentence.why}`)
      }
      for (const candidate of valid) {
        await article.locator('input').fill(candidate)
        await article.getByRole('button', { name: 'Check word' }).click()
        await expect(article.locator('.answer-slot')).toHaveText(candidate)
        await expect(article.locator('.model')).toContainText(card.sentence.why)
        await article.getByRole('button', { name: 'Try again' }).click()
      }
    }
  }
})

for (const [topicIndex, topic] of topics.entries()) {
  test(`reads, reviews and retries curriculum topic: ${topic.title}`, async ({ page }) => {
    const width = topicIndex % 2 ? 480 : 320
    await page.setViewportSize({ width, height: width === 320 ? 640 : 854 })
    await open(page)
    await choose(page, topic.id)
    const cards = createTopicCards([topic])
    await expect(page.locator('#feed article')).toHaveCount(1)
    const first = await view(page, 0)
    await showMeaning(first)
    await expect(page.locator('#meaning-text')).toHaveText(topic.models[0].meaning)
    await closeMeaning(page)
    await expect(first.locator('.rule')).toContainText(topic.models[0].rule)
    const wordIndex = topic.models.length
    const word = await view(page, wordIndex)
    await showMeaning(word)
    await expect(page.locator('#meaning-text')).toHaveText(topic.words[0][1])
    await closeMeaning(page)
    for (const [index, card] of cards.entries()) {
      if (!card.sentence) continue
      const article = await view(page, index)
      const valid = card.sentence.valid_choice
      const invalid = card.choices.find((choice) => choice !== valid)
      await article.locator('input').fill(invalid)
      await article.getByRole('button', { name: 'Check word' }).click()
      await expect(article.locator('.feedback')).toContainText(`Not quite. ${card.sentence.why}`)
      await article.getByRole('button', { name: 'Show model' }).click()
      await expect(article.locator('.answer-slot')).toHaveText(valid)
      await article.getByRole('button', { name: 'Try again' }).click()
      await article.locator('input').fill(valid.replace(/’/g, "'"))
      await article.locator('input').press('Enter')
      await expect(article.locator('.feedback')).toContainText('Yes')
      await expect(article.locator('.model')).toContainText(card.sentence.why)
      await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    const following = topics[topicIndex + 1]?.id || chapters[0].id
    await page.getByRole('button', { name: 'Next topic' }).click()
    await expect(page.locator('#topic')).toHaveValue(following)
  })
}

for (const [width, height] of [[320, 640], [480, 854]]) {
  test(`distinguishes nasal vowels from /n/ liaison at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    await choose(page, 'topic-phonemes')
    const article = await view(page, 3)
    await expect(article.locator('h2')).toHaveText('Un enfant a du pain. Son ami arrive.')
    await showMeaning(article)
    await closeMeaning(page)
    await expect(article.locator('.rule')).toContainText('In enfant and pain, the vowel sound comes through your nose; do not add a separate n sound.')
    await expect(article.locator('.rule')).toContainText('In un enfant and son ami, link the words with an n sound.')
    await expect(article.locator('.rule')).toContainText('Sounds vary across French-speaking accents.')
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeHidden()
  })
}

for (const [width, height] of [[320, 640], [375, 667], [480, 854]]) {
  test(`flips and reveals meanings by keyboard with visible navigation at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    await choose(page, chapters[0].id)
    const card = page.locator('#feed article').first()
    await card.focus()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: 'Listen to French' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(card.locator('[data-action="meaning"]')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card.locator('[data-action="meaning"]')).toBeFocused()
    await card.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('#position')).toHaveText(/^2 \//)
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('#position')).toHaveText(/^1 \//)
    const count = createCards([chapters[0]]).length
    for (let index = 0; index < count; index++) {
      await view(page, index)
      for (const name of ['Menu and topics', 'Previous', 'Next', 'Next topic']) {
        const button = page.getByRole('button', { name, exact: true })
        await expect(button).toBeInViewport()
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(52)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
    }
    await view(page, 0)
    const box = await page.locator('#feed').boundingBox()
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.wheel(0, height * 2)
    await expect(page.locator('#position')).toHaveText(/^1 \//)
  })
}

test('reaches the toolbar from a card by keyboard even when more topics are appended', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page)
  await page.getByRole('button', { name: 'Next topic' }).click()
  await page.getByRole('button', { name: 'Next topic' }).click()
  const active = page.locator('#feed article:focus')
  await expect(active).toBeFocused()
  const card = page.locator(`#feed article[data-index="${await active.getAttribute('data-index')}"]`)
  await card.getByRole('button', { name: 'Read explanation' }).focus()
  await page.keyboard.press('Tab')
  const skip = card.getByRole('link', { name: 'Skip to toolbar' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Menu and topics' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#menu')).toBeVisible()
})

test('keeps compact controls and layout when showing meanings across phone widths', async ({ page }) => {
  await open(page)
  const article = page.locator('#feed article').first()
  const meaning = article.locator('[data-action="meaning"]')
  const geometry = () => article.evaluate((element) => ({
    content: [...element.querySelectorAll('h2, .study-actions, [data-action="meaning"], .rule')].map((item) =>
      item.getBoundingClientRect().toJSON()),
    scroll: element.parentElement.scrollTop,
  }))
  for (let width = 320; width <= 480; width += 4) {
    await page.setViewportSize({ width, height: 854 })
    const before = await geometry()
    await meaning.click()
    await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await closeMeaning(page)
    expect(await geometry(), `hidden at ${width}px`).toEqual(before)
  }
})

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`keeps speech loading and missing-voice notices beside the active reader at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const session = await page.context().newCDPSession(page)
    await session.send('Page.setFontSizes', { fontSizes: { standard: 24 } })
    await page.addInitScript(() => {
      window.voices = [{ lang: 'de-DE', localService: true }]
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {} })
      Object.defineProperty(window, 'speechSynthesis', {
        value: Object.assign(new EventTarget(), {
          getVoices: () => window.voices,
          speak: () => {},
          cancel: () => {},
        }),
      })
    })
    await open(page)
    await choose(page, 'questions')
    const article = await view(page, 0)
    const note = article.locator('.speech-note')
    const french = article.getByRole('button', { name: 'Listen to French' })
    await french.click()
    await expect(note).toContainText('Loading on-device French voices')
    await expect(note).toBeInViewport({ ratio: 1 })
    expect(await note.evaluate((element) => element.nextElementSibling.matches('.study-text'))).toBe(true)
    await expect(note).toContainText('No on-device French voice is ready')
    await expect(note).toBeInViewport({ ratio: 1 })
    await page.evaluate(() => { window.voices.push({ lang: 'fr-CA', localService: true }) })
    const english = article.getByRole('button', { name: 'Read explanation' })
    await english.click()
    await expect(note).toContainText('Loading on-device English voices')
    expect(await note.evaluate((element) =>
      element.nextElementSibling.matches('.rule-block'))).toBe(true)
    await expect(note).toBeInViewport({ ratio: 1 })
    await expect(note).toContainText('No on-device English voice is ready')
    await expect(note).toBeInViewport({ ratio: 1 })
    await page.evaluate(() => { window.voices = [{ lang: 'de-DE', localService: true }] })
    await french.click()
    await expect(note).toContainText('Loading on-device French voices')
    await expect(note).toBeInViewport({ ratio: 1 })
    expect(await note.evaluate((element) => element.nextElementSibling.matches('.study-text'))).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await expect(page.locator('#next')).toBeInViewport()
  })
}

test('listens on demand with local Canadian French and cancels on card, meaning and topic changes', async ({ page }) => {
  await page.addInitScript(() => {
    window.spoken = []
    window.cancelled = 0
    window.voices = [
      { name: 'Remote', lang: 'fr-CA', localService: false },
      { name: 'France', lang: 'fr-FR', localService: true },
      { name: 'Canada', lang: 'fr-CA', localService: true },
    ]
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text } } })
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), {
        getVoices: () => window.voices,
        speak: (utterance) => window.spoken.push({ text: utterance.text, voice: utterance.voice.name, rate: utterance.rate }),
        cancel: () => window.cancelled++,
      }),
    })
  })
  await open(page)
  expect(await page.evaluate(() => window.spoken)).toEqual([])
  let article = await view(page, 0)
  await article.getByRole('button', { name: 'Listen to French' }).click()
  expect(await page.evaluate(() => window.spoken)).toEqual([{
    text: chapters[0].anchor_chunks.map((chunk) => chunk.text).join(' '), voice: 'Canada', rate: 0.75,
  }])
  await showMeaning(article)
  expect(await page.evaluate(() => window.cancelled)).toBe(1)
  await closeMeaning(page)
  await article.getByRole('button', { name: 'Listen to French' }).click()
  article = await view(page, 1)
  expect(await page.evaluate(() => window.cancelled)).toBe(2)
  await article.getByRole('button', { name: 'Listen to French' }).click()
  await choose(page, chapters[1].id)
  expect(await page.evaluate(() => window.cancelled)).toBe(3)
  await page.evaluate(() => { window.voices = [{ name: 'Remote', lang: 'fr-CA', localService: false }] })
  await page.locator('#feed article').first().getByRole('button', { name: 'Listen to French' }).click()
  await expect(page.locator('#feed article').first().locator('.speech-note')).toContainText('No on-device French voice is ready')
})

test('reloads offline and completes the reading, check and retry loop without changing other caches or progress', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.evaluate(async () => {
    await caches.open('petit-ancrage-preserved')
    localStorage.setItem('bc-french-anchor-progress-v1', '{"completed":["time_frames"],"sound":false}')
  })
  await page.goto('./french-scroll/')
  await expect(page.locator('#offline')).toContainText('Saved for offline')
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('/french-scroll/sw.js')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('#offline')).toContainText('Saved for offline')
  for (const chapter of chapters) {
    await choose(page, chapter.id)
    const cards = createCards([chapter])
    const first = await view(page, 0)
    await showMeaning(first)
    await expect(page.locator('#meaning-text')).toHaveText(chapter.meaning)
    await closeMeaning(page)
    const index = cards.findIndex((card) => card.sentence)
    const article = await view(page, index)
    await article.getByRole('button', { name: 'Show model' }).click()
    await article.getByRole('button', { name: 'Try again' }).click()
    const valid = cards[index].sentence.valid_choice
    await article.locator('input').fill(Array.isArray(valid) ? valid[0] : valid)
    await article.getByRole('button', { name: 'Check word' }).click()
    await expect(article.locator('.feedback')).toContainText('Yes')
  }
  for (const topic of topics) {
    await choose(page, topic.id)
    const cards = createTopicCards([topic])
    const first = await view(page, 0)
    await showMeaning(first)
    await expect(page.locator('#meaning-text')).toHaveText(topic.models[0].meaning)
    await closeMeaning(page)
    const index = cards.findIndex((card) => card.sentence)
    const article = await view(page, index)
    await article.locator('input').fill(cards[index].sentence.valid_choice)
    await article.locator('input').press('Enter')
    await expect(article.locator('.feedback')).toContainText('Yes')
  }
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBe('{"completed":["time_frames"],"sound":false}')
  expect(await page.evaluate(() => caches.keys())).toContain('petit-ancrage-preserved')
})

test('reports content and offline installation failures explicitly', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await context.route('**/petit-ancrage/puzzles.json', (route) => route.fulfill({ status: 503, body: 'Unavailable' }))
  await page.goto('./french-scroll/')
  await expect(page.locator('#offline')).toContainText('Chapter request failed (503)')
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled()
  await context.unroute('**/petit-ancrage/puzzles.json')
  await context.route('**/french-scroll/icon-192.png', (route) => route.abort())
  await open(page)
  await expect(page.locator('#offline')).toContainText('Offline saving unavailable')
  await expect(page.locator('#menu')).toBeHidden()
  await expect(page.locator('#offline-error')).toBeVisible()
  await expect(page.locator('#offline-error')).toContainText('Offline saving unavailable')
  await expect(page.locator('#next')).toBeInViewport()
  await showMeaning(page.locator('#feed article').first())
  await expect(page.getByRole('dialog', { name: 'Meaning' })).toBeVisible()
})

test('has its own relative install identity and standalone start URL', async ({ page, context, request }) => {
  await open(page)
  const cdp = await context.newCDPSession(page)
  const { manifest, errors } = await cdp.send('Page.getAppManifest')
  expect(errors).toEqual([])
  expect(manifest.name).toBe('French Scroll')
  expect(manifest.id).toBe(new URL('/french-scroll/', page.url()).href)
  expect(manifest.startUrl).toBe(page.url())
  expect(manifest.scope).toBe(page.url())
  const response = await request.get('./french-scroll/manifest.json')
  const data = await response.json()
  for (const value of [data.id, data.start_url, data.scope, ...data.icons.map((icon) => icon.src)]) expect(value).toMatch(/^\.\//)
  expect(data.display).toBe('standalone')
})

test('opens its standalone start URL and reads offline independently of the directory', async ({ page, context, request }) => {
  await context.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => query === '(display-mode: standalone)'
      ? { matches: true } : matchMedia(query)
  })
  const manifestURL = new URL('./french-scroll/manifest.json', test.info().project.use.baseURL)
  const manifest = await (await request.get(manifestURL.href)).json()
  await page.goto(new URL(manifest.start_url, manifestURL).href)
  await expect(page.locator('#feed article').first()).toBeVisible()
  await expect(page.locator('#offline')).toContainText('Saved for offline')
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('/french-scroll/sw.js')
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('#feed article').first()).toBeVisible()
  await choose(page, chapters[0].id)
  await showMeaning(page.locator('#feed article').first())
  await expect(page.locator('#meaning-text')).toHaveText(chapters[0].meaning)
})
