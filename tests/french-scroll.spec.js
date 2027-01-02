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
  await page.locator('#feed article').nth(index).evaluate((card) => {
    card.scrollIntoView({ block: 'start', behavior: 'instant' })
    card.focus({ preventScroll: true })
  })
  await expect(page.locator('#position')).toHaveText(new RegExp(`^${index + 1} /`))
  return page.locator('#feed article').nth(index)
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
  await article.getByRole('button', { name: /Flip for/ }).click()
  await expect(article.locator('.rule')).toContainText('j’ai lu means I read')
  await expect(article.locator('.rule')).toContainText('je lis means I read')
  await expect(article.locator('.rule')).toContainText('je vais lire means I am going to read')
  await expect(article.locator('.rule')).not.toContainText(/participle|infinitive|conjugat/i)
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
      nextTop: element.nextElementSibling.getBoundingClientRect().top,
    }))
    expect(bounds.headingTop - bounds.top).toBe(12)
    expect(bounds.bottom - bounds.contentBottom).toBe(16)
    expect(bounds.nextTop).toBe(bounds.bottom)
    expect((await heading.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)))).toBeGreaterThanOrEqual(31.5)
    expect((await rule.boundingBox()).y).toBe((await reader.boundingBox()).y)
    await reader.focus()
    await expect(reader).toBeInViewport()
    await expect(page.locator('#next')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    await page.getByRole('button', { name: 'Menu and topics' }).click()
    await expect(page.locator('#topic-goal')).toHaveText(chapters[0].learning_goal)
  })
}

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`snaps cards and reveals meanings without moving content at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await choose(page, 'questions')
    const chapter = chapters.find((entry) => entry.id === 'questions')
    const cards = createCards([chapter])
    for (const [index, card] of cards.entries()) {
      if (card.sentence) continue
      const article = await view(page, index)
      const flip = article.locator('[data-action="flip"]')
      const frenchReader = article.getByRole('button', { name: 'Listen to French' })
      const explanationReader = article.getByRole('button', { name: 'Read explanation' })
      await expect(frenchReader).toBeVisible()
      await expect(flip).toHaveAccessibleName('Flip for meaning')
      await expect(explanationReader).toBeVisible()
      expect(await article.evaluate((element) => {
        const actions = element.querySelector('.study-actions')
        return actions.previousElementSibling.matches('h2, .context') &&
          actions.nextElementSibling.matches('.back') &&
          actions.nextElementSibling.nextElementSibling.matches('.rule-block') &&
          element.querySelector('.rule').nextElementSibling.matches('[data-action="read-explanation"]')
      })).toBe(true)
      for (const button of [frenchReader, flip, explanationReader]) {
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(48)
        expect((await button.boundingBox()).width).toBeGreaterThanOrEqual(48)
        await expect(button).toHaveText('')
      }
      expect((await frenchReader.boundingBox()).y).toBe((await flip.boundingBox()).y)
      await flip.focus()
      const geometry = () => article.evaluate((element) => ({
        height: element.getBoundingClientRect().height,
        next: element.nextElementSibling.offsetTop,
        scroll: element.parentElement.scrollTop,
        content: [...element.querySelectorAll('h2, .study-actions, .rule')].map((item) =>
          item.getBoundingClientRect().toJSON()),
      }))
      const before = await geometry()
      await flip.press('Enter')
      await expect(article.locator('.back')).toBeVisible()
      await expect(flip).toHaveAccessibleName('Flip to French')
      await expect(flip).toHaveAttribute('title', 'Flip to French')
      expect(await geometry()).toEqual(before)
      await flip.press('Enter')
      await expect(article.locator('.back')).toBeHidden()
      expect(await geometry()).toEqual(before)
      expect(await article.locator('.rule').evaluate((element) =>
        getComputedStyle(element).borderLeftWidth)).toBe('0px')
      await expect(article.getByRole('button', { name: 'Read explanation' })).toBeVisible()
    }
    await view(page, 0)
    const feed = page.locator('#feed')
    const target = await feed.evaluate((element) => {
      const card = element.children[1]
      element.scrollTop = card.offsetTop
      return element.children[1].offsetTop
    })
    await expect.poll(() => feed.evaluate((element) => element.scrollTop)).toBeCloseTo(target, 0)
    await expect(page.locator('#position')).toHaveText(/^2 \//)
    await expect(page.locator('#next')).toBeInViewport()
  })

  test(`question explanations stay visible as instruction, model and meaning at ${viewport.width}px offline`, async ({ page, context }) => {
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
    await expect(article.locator('.back')).toBeHidden()
    await expect(lines).toBeVisible()
    await expect(lines.locator('li')).toHaveText([
      'After est-ce que, put the person before the action:',
      'Comment est-ce que tu vas au parc ? (How do you go to the park?)',
    ])
    await expect(lines.locator('.explanation-meaning')).toHaveText('(How do you go to the park?)')
    await expect(lines.locator('.explanation-cue')).toHaveText(['After', 'person', 'before', 'action'])
    const cues = await lines.locator('.explanation-cue').evaluateAll((elements) => elements.map((element) => ({
      size: parseFloat(getComputedStyle(element).fontSize),
      colour: getComputedStyle(element).color,
      base: parseFloat(getComputedStyle(element.closest('li')).fontSize),
    })))
    for (const cue of cues) expect(cue.size).toBeGreaterThan(cue.base)
    expect(cues[1].colour).not.toBe(cues[3].colour)
    const sizes = await lines.locator('li').evaluateAll((elements) => elements.map((element) =>
      parseFloat(getComputedStyle(element).fontSize)))
    expect(sizes[0]).toBeGreaterThanOrEqual(18)
    expect(sizes[1]).toBeGreaterThan(sizes[0])
    await article.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(lines).toBeVisible()
    await article.getByRole('button', { name: 'Flip to French' }).click()
    await expect(lines).toBeVisible()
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
    await expect(page.locator('#feed article')).toHaveCount(cards.length)
    for (const [index, card] of cards.entries()) {
      const article = await view(page, index)
      if (card.sentence) continue
      await expect(article.locator('h2')).toHaveText(card.french)
      await article.getByRole('button', { name: /Flip for/ }).click()
      await expect(article.locator('.back')).toContainText(card.meaning)
      await expect(article.locator('.rule')).toContainText(card.rule)
      if (card.context) await expect(article.locator('.context')).toHaveText(card.context)
      await article.getByRole('button', { name: 'Flip to French' }).click()
      await expect(article.locator('.back')).toBeHidden()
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
    const limit = 3 * Math.max(...groups.map((group) => group.length))
    let index = 0
    for (let skip = 0; skip < 100; skip++) {
      index += groups[skip % groups.length].length
      await page.getByRole('button', { name: 'Next topic' }).click()
      await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', String(index))
      await expect(page.locator('#topic')).toHaveValue(groups[(skip + 1) % groups.length][0].chapter.id)
      expect(await page.locator('#feed article').count()).toBeLessThanOrEqual(limit)
    }
    expect(await page.locator('#feed *').count()).toBeLessThan(2500)
    const first = page.locator('#feed article').first()
    const earlier = Number(await first.getAttribute('data-index'))
    expect(earlier).toBeGreaterThan(0)
    await first.evaluate((card) => { card.parentElement.scrollTop = card.offsetTop })
    await expect(page.locator('#topic')).toHaveValue(groups[99 % groups.length][0].chapter.id)
    await expect.poll(() => page.locator('#feed article').first().getAttribute('data-index'))
      .not.toBe(String(earlier))
    const anchor = page.locator(`#feed article[data-index="${earlier}"]`)
    expect(Math.abs((await anchor.boundingBox()).y - (await page.locator('#feed').boundingBox()).y)).toBeLessThanOrEqual(1)
    expect(await page.locator('#feed').evaluate((feed) => feed.scrollTop)).toBeGreaterThan(0)
    await page.evaluate((steps) => {
      for (let step = 0; step < steps; step++) document.querySelector('#previous').click()
    }, earlier)
    await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', '0')
    await expect(page.locator('#previous')).toBeDisabled()
    await expect(page.locator('#topic')).toHaveValue(chapters[0].id)
    await expect(page.locator('#feed article').first().locator('h2')).toHaveText(groups[0][0].french)
    expect(await page.locator('#feed article').count()).toBeLessThanOrEqual(limit)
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

test('keeps scroll position and keyboard focus when a focused old topic is pruned', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page)
  const original = page.locator('#feed article[data-index="0"]')
  await original.evaluate((card) => card.focus({ preventScroll: true }))
  let index
  for (const chapter of chapters.slice(0, 3)) {
    const last = page.locator('#feed article').last()
    index = Number(await last.getAttribute('data-index'))
    await last.evaluate((card) => { card.parentElement.scrollTop = card.offsetTop })
    const size = createCards([chapter]).length
    await expect(page.locator('#position')).toHaveText(`${size} / ${size}`)
  }
  await expect(original).toHaveCount(0)
  const current = page.locator(`#feed article[data-index="${index}"]`)
  await expect(current).toBeFocused()
  expect(Math.abs((await current.boundingBox()).y - (await page.locator('#feed').boundingBox()).y)).toBeLessThanOrEqual(1)
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#feed article:focus')).toHaveAttribute('data-index', String(index - 1))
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
    await expect(page.locator('#feed article')).toHaveCount(cards.length)
    const first = await view(page, 0)
    await first.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(first.locator('.back')).toContainText(topic.models[0].meaning)
    await expect(first.locator('.rule')).toContainText(topic.models[0].rule)
    const wordIndex = topic.models.length
    const word = await view(page, wordIndex)
    await word.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(word.locator('.back')).toHaveText(topic.words[0][1])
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
    await article.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(article.locator('.rule')).toContainText('In enfant and pain, the vowel sound comes through your nose; do not add a separate n sound.')
    await expect(article.locator('.rule')).toContainText('In un enfant and son ami, link the words with an n sound.')
    await expect(article.locator('.rule')).toContainText('Sounds vary across French-speaking accents.')
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await article.getByRole('button', { name: 'Flip to French' }).click()
    await expect(article.locator('.back')).toBeHidden()
  })
}

for (const [width, height] of [[320, 640], [375, 667], [480, 854]]) {
  test(`scrolls and flips by keyboard with visible navigation at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    await choose(page, chapters[0].id)
    const card = page.locator('#feed article').first()
    await card.focus()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: 'Listen to French' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: 'Flip for meaning' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(card.locator('.back')).toBeVisible()
    await card.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('#position')).toHaveText(/^2 \//)
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('#position')).toHaveText(/^1 \//)
    const count = await page.locator('#feed article').count()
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
    await expect(page.locator('#position')).not.toHaveText(/^1 \//)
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

test('keeps compact controls and flip geometry stable across phone widths', async ({ page }) => {
  await open(page)
  const article = page.locator('#feed article').first()
  const flip = article.locator('[data-action="flip"]')
  const geometry = () => article.evaluate((element) => ({
    content: [...element.querySelectorAll('h2, .study-actions, [data-action="flip"], .back, .rule')].map((item) =>
      item.getBoundingClientRect().toJSON()),
    next: element.nextElementSibling.offsetTop,
    scroll: element.parentElement.scrollTop,
  }))
  for (let width = 320; width <= 480; width += 4) {
    await page.setViewportSize({ width, height: 854 })
    await article.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }))
    expect(await article.evaluate((element) =>
      element.querySelector('[data-action="listen"]').offsetTop === element.querySelector('[data-action="flip"]').offsetTop)).toBe(true)
    const before = await geometry()
    await flip.click()
    await expect(flip).toHaveAccessibleName('Flip to French')
    expect(await geometry(), `revealed at ${width}px`).toEqual(before)
    await flip.click()
    await expect(flip).toHaveAccessibleName('Flip for meaning')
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
    expect(await article.evaluate((element) =>
      element.offsetHeight > element.parentElement.clientHeight)).toBe(true)
    const note = article.locator('.speech-note')
    const french = article.getByRole('button', { name: 'Listen to French' })
    await french.click()
    await expect(note).toContainText('Loading on-device French voices')
    await expect(note).toBeInViewport({ ratio: 1 })
    expect(await note.evaluate((element) => element.nextElementSibling.matches('.study-actions'))).toBe(true)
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
    expect(await note.evaluate((element) => element.nextElementSibling.matches('.study-actions'))).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    await expect(page.locator('#next')).toBeInViewport()
  })
}

test('listens on demand with local Canadian French and cancels on scroll, flip and topic changes', async ({ page }) => {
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
  await article.getByRole('button', { name: 'Flip for meaning' }).click()
  expect(await page.evaluate(() => window.cancelled)).toBe(1)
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
    await first.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(first.locator('.back')).toContainText(chapter.meaning)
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
    await first.getByRole('button', { name: 'Flip for meaning' }).click()
    await expect(first.locator('.back')).toContainText(topic.models[0].meaning)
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
  await page.locator('#feed article').first().getByRole('button', { name: 'Flip for meaning' }).click()
  await expect(page.locator('#feed article').first().locator('.back')).toBeVisible()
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
  await page.locator('#feed article').first().getByRole('button', { name: 'Flip for meaning' }).click()
  await expect(page.locator('#feed article').first().locator('.back')).toContainText(chapters[0].meaning)
})
