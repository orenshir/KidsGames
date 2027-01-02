import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, finishSession, solveGrid } from './helpers.js'
import { explanationMarkup, explanationSpeech } from '../petit-ancrage/dom.js'
import { topics } from '../french-scroll/topics.js'

test.use({ baseURL: anchorURL })

test('explanation speech preserves exact text and uses only authored French spans', () => {
  const text = 'Use je joue (I play) or nous jouons (we play). Keep the spelling.'
  expect(explanationSpeech(text, ['je joue', 'nous jouons'])).toEqual([
    { text: 'Use ', language: 'en' },
    { text: 'je joue', language: 'fr' },
    { text: ' (I play) or ', language: 'en' },
    { text: 'nous jouons', language: 'fr' },
    { text: ' (we play). Keep the spelling.', language: 'en' },
  ])
  expect(explanationSpeech('Allons: nous allons, vous allez.', ['Allons', 'nous allons', 'vous allez']))
    .toEqual([{ text: 'Allons: nous allons, vous allez.', language: 'fr' }])
  expect(explanationSpeech('Sometimes actions change.', ['on']))
    .toEqual([{ text: 'Sometimes actions change.', language: 'en' }])
  expect(() => explanationSpeech(text, ['missing'])).toThrow('exact French substrings')
  for (const chapter of chapters) {
    for (const [tag, clause] of Object.entries(chapter.rule_clauses)) {
      expect(explanationSpeech(clause, chapter.rule_french[tag]).map((part) => part.text).join('')).toBe(clause)
    }
    expect(explanationSpeech(chapter.micro_rule, chapter.micro_rule_french).map((part) => part.text).join('')).toBe(chapter.micro_rule)
  }
  for (const topic of topics) {
    for (const entry of topic.models) {
      expect(explanationSpeech(entry.rule, entry.rule_french).map((part) => part.text).join('')).toBe(entry.rule)
    }
  }
})

test('explanations preserve wording, distinguish continued models, and escape authored markup', async ({ page }) => {
  const text = 'Keep <img src=x onerror=alert(1)> unchanged. Use the model: je joue (I play); nous jouons (we play).'
  await page.setContent(explanationMarkup(text))
  await expect(page.locator('img')).toHaveCount(0)
  await expect(page.getByRole('list')).toHaveText(text)
  await expect(page.locator('li')).toHaveText([
    'Keep <img src=x onerror=alert(1)> unchanged.',
    'Use the model:',
    'je joue (I play);',
    'nous jouons (we play).',
  ])
  await expect(page.locator('.explanation-example')).toHaveCount(2)
  await expect(page.locator('.explanation-meaning')).toContainText(['(1)', '(I play)', '(we play)'])
  await page.setContent(explanationMarkup('In these notes, put a space before ? ! : ; and inside « ».'))
  await expect(page.locator('li')).toHaveCount(1)
  await expect(page.locator('.explanation-example')).toHaveCount(0)
})

test('explanations keep short paragraphs and colon models separate', async ({ page }) => {
  await page.setContent(explanationMarkup('Before the model.\nUse the model: je vais jouer (I am going to play).\nTry it again.'))
  await expect(page.getByRole('list')).toHaveText(
    'Before the model. Use the model: je vais jouer (I am going to play). Try it again.')
  await expect(page.locator('.explanation-step')).toHaveText([
    'Before the model.',
    'Use the model:',
    'Try it again.',
  ])
  await expect(page.locator('.explanation-example')).toHaveText('je vais jouer (I am going to play).')
})

test('explanation emphasis marks grammar cues by role, not generic directions', () => {
  const markup = explanationMarkup('Use the model: je joue (I play). Before now, not never; person and action. Keep practising.')
  expect(markup).toMatch(/class="explanation-cue explanation-sequence">before<\/strong>/i)
  expect(markup).toContain('class="explanation-cue explanation-sequence">now</strong>')
  expect(markup).toContain('class="explanation-cue explanation-negation">not</strong>')
  expect(markup).toContain('class="explanation-cue explanation-negation">never</strong>')
  expect(markup).toContain('class="explanation-cue explanation-person">person</strong>')
  expect(markup).toContain('class="explanation-cue explanation-action">action</strong>')
  expect(markup).not.toContain('explanation-cue">Use</strong>')
  expect(markup).not.toContain('explanation-cue">Keep</strong>')
  expect(markup).toContain('<span class="explanation-meaning">(I play)</span>')
})

test('all learning apps load the shared explanation visual system', async ({ page }) => {
  const appURLs = [
    anchorURL,
    new URL('../french-scroll/', anchorURL).href,
    new URL('../verb-patterns/', anchorURL).href,
    new URL('../branching-stories/', anchorURL).href,
  ]
  const markup = explanationMarkup('The person acts. Use the model: je joue (I play).')
  for (const url of appURLs) {
    await page.goto(url)
    await expect(page.locator('link[href$="explanations.css"]')).toHaveCount(1)
    const styles = await page.evaluate((html) => {
      const probe = document.createElement('div')
      probe.innerHTML = html
      document.body.append(probe)
      const result = {
        cueColor: getComputedStyle(probe.querySelector('.explanation-person')).color,
        exampleWeight: getComputedStyle(probe.querySelector('.explanation-example')).fontWeight,
        meaningStyle: getComputedStyle(probe.querySelector('.explanation-meaning')).fontStyle,
      }
      probe.remove()
      return result
    }, markup)
    expect(styles).toEqual({ cueColor: 'rgb(88, 53, 138)', exampleWeight: '700', meaningStyle: 'italic' })
  }
})

test('explanations reset model continuation at accented sentence initials', async ({ page }) => {
  const text = topics.find((topic) => topic.id === 'topic-hobbies').models[0].rule
  await page.setContent(explanationMarkup(text))
  await expect(page.getByRole('list')).toHaveText(text)
  await expect(page.locator('.explanation-step')).toHaveText([
    'Jouer means to play;',
    'with je (I), change -er to -e:',
    'Écouter means to listen;',
    'with nous (we), change -er to -ons:',
  ])
  await expect(page.locator('.explanation-example')).toHaveText([
    'je joue.',
    'nous écoutons.',
  ])
  for (const punctuation of ['.', '!', '?']) {
    for (const initial of ['É', 'À', 'Œ', 'E\u0301', 'A']) {
      await page.setContent(explanationMarkup(`Use the model: je joue${punctuation} ${initial} begins the next instruction.`))
      await expect(page.locator('.explanation-step')).toHaveText([
        'Use the model:',
        `${initial} begins the next instruction.`,
      ])
      await expect(page.locator('.explanation-example')).toHaveText(`je joue${punctuation}`)
    }
  }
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

test('rules and feedback explain patterns without unexplained technical grammar terms', () => {
  for (const chapter of chapters) {
    const explanations = [
      chapter.micro_rule, ...Object.values(chapter.rule_clauses),
      ...chapter.anchor_chunks.map((chunk) => chunk.role),
      ...chapter.pattern_match.sentences.map((sentence) => sentence.why),
      ...chapter.proofreader_cards.flatMap((card) => [
        card.clean_explanation, ...card.errors.map((error) => error.one_line_rule),
      ]),
    ]
    for (const text of explanations) {
      expect(text, chapter.id).not.toMatch(/\b(conjugat\w*|infinitive|participle|adjective|affirmative)\b/i)
    }
  }
})

test('past, present and future rules show meanings in the chapter drawer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('#rule').click()
  const drawer = page.locator('#drawer-content')
  await expect(drawer).toContainText("j'ai joué (I played)")
  await expect(drawer).toContainText('nous avons joué (we played)')
  await expect(drawer).toContainText('je joue (I play)')
  await expect(drawer).toContainText('je vais jouer')
  await expect(page.locator('#close-drawer')).toBeInViewport()
  await fitsPhone(page)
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
      await expect(page.locator('.rule-clause.highlight > ul')).toHaveText(chapter.rule_clauses.completed_action)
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
