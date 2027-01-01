import { $, escape, action } from './dom.js'
import { validateChapters } from './content.js'
import { today, hash, shuffle, sentenceBits as splitSentence, adjacentCells } from './puzzle.js'
import { createAudio } from './audio.js'
import { createViews } from './views.js'

const STORAGE_KEY = 'bc-french-anchor-progress-v1'
const PROOFREADER_KEY = 'bc-french-proofreader-v1'
let proofreaderQueue = []
let proofreaderStorageAvailable = true
try {
  const saved = JSON.parse(localStorage.getItem(PROOFREADER_KEY))
  if (saved && Array.isArray(saved.queue)) {
    proofreaderQueue = saved.queue.filter((item) => item &&
      typeof item.chapter_id === 'string' && typeof item.rule_tag === 'string' &&
      Number.isInteger(item.box) && item.box >= 0 && item.box <= 5 &&
      Number.isFinite(item.due) && item.due >= 0)
  }
} catch { proofreaderStorageAvailable = false }
const emptyProgress = () => ({ completed: [], sound: false })
let progress = emptyProgress()
let storageAvailable = true
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
  if (saved && Array.isArray(saved.completed)) {
    progress = normalizeProgress(saved)
  }
} catch { storageAvailable = false }

let chapters = []
let screen = 'home'
let chapter = null
let session = null
let round = null
let peekTimer
let offlineReady = false
let resetArmed = false
let lastRuleTag = null
let focusAfterRender = false
const navigation = new Map()
let restoringHistory = false
const exerciseScreens = ['builder', 'pattern', 'memory', 'proofreader', 'journey-results']

function rememberNavigation(drawer = null) {
  if (!chapters.length || restoringHistory) return
  const previous = navigation.get(history.state?.anchorNavigation)
  const next = { screen, chapter, session, round, lastRuleTag, drawer }
  const sameScreen = previous && previous.screen === screen && previous.chapter === chapter &&
    previous.session === session && Boolean(previous.drawer) === Boolean(drawer) &&
    (screen !== 'retrieval' || previous.round.revealed === round.revealed)
  const replace = !previous || sameScreen || (previous.drawer && !drawer)
  const id = sameScreen ? history.state.anchorNavigation : crypto.randomUUID()
  navigation.set(id, next)
  history[replace ? 'replaceState' : 'pushState']({ anchorNavigation: id }, '')
}

function restoreNavigation(event) {
  const saved = navigation.get(event.state?.anchorNavigation)
  if (!saved) return home()
  restoringHistory = true
  stopSpeech()
  hidePeek()
  $('#drawer').close()
  ;({ screen, chapter, session, round, lastRuleTag } = saved)
  focusAfterRender = true
  if (screen === 'home') renderHome()
  if (screen === 'entry') renderEntry()
  if (screen === 'arrange') renderArrange()
  if (screen === 'play') renderPlay()
  if (screen === 'results') renderResults()
  if (screen === 'retrieval') renderRetrieval()
  if (screen === 'proofreader') renderProofreader()
  if (screen === 'builder') renderBuilder()
  if (screen === 'pattern') renderPattern()
  if (screen === 'memory') renderMemory()
  if (screen === 'journey-results') renderJourneyResults()
  if (saved.drawer) openDrawer(saved.drawer)
  restoringHistory = false
}

const completionCount = () => chapters.filter((item) => progress.completed.includes(item.id)).length
function normalizeProgress(saved) {
  return {
    completed: [...new Set(saved.completed.filter((id) => typeof id === 'string'))],
    sound: saved.sound === true,
  }
}
function persist() {
  try {
    progress = normalizeProgress(progress)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    storageAvailable = true
  }
  catch { storageAvailable = false }
}
function announce(text) { $('#announcement').textContent = text }
const keySentence = () => chapter.anchor_chunks.map((chunk) => chunk.text).join(' ')
const sentenceBits = () => splitSentence(keySentence())
const arranged = () => session.grid.cells[8] === null &&
  session.grid.cells.slice(0, 8).every((bit, index) => session.grid.bits[bit] === session.grid.bits[index])
const listenButton = (text = keySentence(), label = 'Hear the chapter sentence') => action('listen',
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  'listen', `data-text="${escape(text)}" aria-label="${escape(label)}" title="${escape(label)}"`)
function connectionText() {
  if (!storageAvailable || !proofreaderStorageAvailable) return 'Progress is session-only'
  if (!navigator.onLine) return offlineReady ? 'Ready offline' : 'Offline'
  return offlineReady ? 'Saved for offline' : 'Saving for offline…'
}
function hidePeek() {
  clearTimeout(peekTimer)
  $('#peek').hidden = true
}
function header() {
  $('.micro-header').hidden = screen === 'home'
  const controls = exerciseScreens.includes(screen) || session?.journey
  $('#home').textContent = controls ? 'Home' : '‹ Chapters'
  $('#proof-controls').hidden = !controls
  $('#proof-controls').innerHTML = controls
    ? action('peek', 'Anchor · 2s', '', 'aria-label="Show anchor sentence for two seconds"') +
      action('sound', `Sound: ${progress.sound ? 'On' : 'Off'}`, '',
        `aria-pressed="${progress.sound}"`)
    : ''
}
function paint(content, footer) {
  stopSpeech()
  rememberNavigation($('#drawer').open ? $('#drawer-content').innerHTML : null)
  $('#view').innerHTML = content
  $('#thumb-zone').innerHTML = footer
  header()
  if (focusAfterRender) {
    $('#view').scrollTop = 0
    $('#view').focus({ preventScroll: true })
    focusAfterRender = false
  }
}
function home() {
  stopSpeech()
  hidePeek()
  screen = 'home'
  chapter = null
  session = null
  round = null
  lastRuleTag = null
  focusAfterRender = true
  renderHome()
}
function entry(item, daily = false) {
  stopSpeech()
  hidePeek()
  chapter = item
  screen = 'entry'
  session = { seed: daily ? today() : `chapter:${item.id}` }
  lastRuleTag = null
  focusAfterRender = true
  renderEntry()
}
function beginJourney() {
  stopSpeech()
  hidePeek()
  session = { seed: session.seed, journey: true }
  beginBuilder()
}
function beginBuilder() {
  screen = 'builder'
  lastRuleTag = null
  round = {
    chosen: [], language: 'en', feedback: '', missed: false, done: false,
    bank: shuffle([...chapter.word_sentence.target_tiles, ...chapter.word_sentence.distractor_tiles]
      .map((text, index) => ({ text, index })), `${session.seed}:words`),
  }
  focusAfterRender = true
  renderBuilder()
}
function checkBuilder() {
  if (round.done) return
  const word = chapter.word_sentence
  const distractor = round.chosen.some((index) => index >= word.target_tiles.length)
  if (round.chosen.length < word.target_tiles.length && !distractor) {
    round.feedback = 'Place all four chunks before checking.'
    renderBuilder()
    return
  }
  const mismatch = word.target_tiles.findIndex((_, index) => round.chosen[index] !== index)
  if (mismatch !== -1 || round.chosen.length !== word.target_tiles.length) {
    round.missed = true
    lastRuleTag = distractor ? word.rule_tag : chapter.anchor_chunks[Math.max(0, mismatch)].rule_tag
    reviewRule(lastRuleTag, true)
    round.feedback = 'Not quite. Check the highlighted rule, then return a tile to try again.'
    sound('error')
    renderBuilder()
    openExerciseRule(lastRuleTag)
    return
  }
  round.done = true
  if (!round.missed) {
    for (const tag of new Set([word.rule_tag, ...chapter.anchor_chunks.map((chunk) => chunk.rule_tag)])) {
      reviewRule(tag, false)
    }
  }
  if (!progress.completed.includes(chapter.id)) progress.completed.push(chapter.id)
  persist()
  round.feedback = 'Anchor locked in. The bonus exercises are next.'
  sound('lock')
  announce(round.feedback)
  renderBuilder()
}
function beginPattern() {
  stopSpeech()
  hidePeek()
  screen = 'pattern'
  lastRuleTag = null
  round = {
    choices: shuffle(chapter.pattern_match.choices, `${session.seed}:pattern:choices`),
    sentences: shuffle(chapter.pattern_match.sentences, `${session.seed}:pattern:sentences`),
    index: 0, candidate: null, done: false, missed: false, feedback: '',
  }
  focusAfterRender = true
  renderPattern()
}
const fitsPattern = (sentence, choice) => [sentence.valid_choice].flat().includes(choice)
function choosePattern(index) {
  if (round.done) return
  round.candidate = index
  const sentence = round.sentences[round.index]
  const choice = round.choices[index]
  if (fitsPattern(sentence, choice)) {
    round.done = true
    round.feedback = 'That fits. Read the completed sentence aloud.'
    sound('lock')
    if (round.index === 1 && !round.missed) reviewRule(chapter.pattern_match.rule_tag, false)
  } else {
    round.missed = true
    lastRuleTag = chapter.pattern_match.rule_tag
    reviewRule(lastRuleTag, true)
    round.feedback = 'Not this word. Read the hint, then try the other word.'
    sound('error')
  }
  announce(`${round.feedback} ${sentence.why}`)
  renderPattern()
  const focusTarget = round.done
    ? $('[data-action="pattern-next"]')
    : $(`[data-action="pattern-choice"][data-index="${index}"]`)
  focusTarget.focus({ preventScroll: true })
}
function beginMemory() {
  hidePeek()
  screen = 'memory'
  round = {
    cards: shuffle(chapter.memory_pairs.flatMap((pair, pairIndex) =>
      pair.map((text) => ({ text, pair: pairIndex }))), `${session.seed}:memory`),
    faceUp: [], matched: [], feedback: 'Find six pairs: symbols and meanings, or matching anchor halves.',
  }
  focusAfterRender = true
  renderMemory()
}
function flipMemory(index) {
  const card = round.cards[index]
  if (round.matched.includes(card.pair)) return
  if (round.faceUp.length === 2) round.faceUp = []
  if (round.faceUp.includes(index)) return
  round.faceUp.push(index)
  round.feedback = 'Choose another card.'
  if (round.faceUp.length === 2) {
    if (round.cards[round.faceUp[0]].pair === card.pair) {
      round.matched.push(card.pair)
      round.faceUp = []
      round.feedback = round.matched.length === 6 ? 'All six pairs found.' : 'Pair found. Keep going, or Skip whenever you like.'
      sound('lock')
    } else {
      round.feedback = 'Not a pair. Your next tap turns these back over.'
      sound('tap')
    }
  } else sound('tap')
  announce(`Card ${index + 1}: ${card.text}. ${round.feedback}`)
  renderMemory()
}
function finishJourney() {
  hidePeek()
  screen = 'journey-results'
  focusAfterRender = true
  renderJourneyResults()
}
function openExerciseRule(tag) {
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    <p class="rule-clause highlight">${escape(chapter.rule_clauses[tag])}</p>`)
}
const proofCard = () => session.proofreader.cards[round.index]
function saveProofreaderQueue() {
  try {
    localStorage.setItem(PROOFREADER_KEY, JSON.stringify({ queue: proofreaderQueue }))
    proofreaderStorageAvailable = true
  } catch {
    proofreaderStorageAvailable = false
    announce('Rule reviews are session-only. Practice still works.')
  }
}
function reviewProofreaderRule(missed) {
  reviewRule(proofCard().rule_tag, missed)
}
function reviewRule(tag, missed) {
  let review = proofreaderQueue.find((item) =>
    item.chapter_id === chapter.id && item.rule_tag === tag)
  if (missed) {
    if (!review) {
      review = { chapter_id: chapter.id, rule_tag: tag, box: 0, due: Date.now() }
      proofreaderQueue.push(review)
    }
    review.box = 0
    review.due = Date.now()
  } else {
    if (!review || review.due > Date.now()) return
    review.box = Math.min(5, review.box + 1)
    review.due = Date.now() + [0, 1, 3, 7, 14, 30][review.box] * 86400000
  }
  saveProofreaderQueue()
}
function beginProofreader() {
  stopSpeech()
  hidePeek()
  const due = new Set(proofreaderQueue.filter((item) =>
    item.chapter_id === chapter.id && item.due <= Date.now()).map((item) => item.rule_tag))
  session.proofreader = {
    cards: [...chapter.proofreader_cards].sort((a, b) => Number(due.has(b.rule_tag)) - Number(due.has(a.rule_tag))),
    streak: 0, points: 0,
  }
  screen = 'proofreader'
  nextProofreaderRound()
}
function nextProofreaderRound(index = 0) {
  hidePeek()
  lastRuleTag = null
  round = { index, selected: null, repairs: {}, feedback: '', showClause: false, oneLine: '', done: false, missed: false }
  focusAfterRender = true
  renderProofreader()
}
function proofreaderMistake(message, error = null) {
  round.missed = true
  round.showClause = true
  round.feedback = message
  round.oneLine = error?.one_line_rule || 'This part is correct; change only a real trap.'
  lastRuleTag = proofCard().rule_tag
  session.proofreader.streak = 0
  session.proofreader.points = Math.max(0, session.proofreader.points - 1)
  reviewProofreaderRule(true)
  sound('error')
  announce(`${message} ${round.oneLine}`)
  renderProofreader()
}
function selectProofToken(index) {
  if (round.done || Object.hasOwn(round.repairs, index)) return
  const error = proofCard().errors.find((item) => item.token_index === index)
  if (!error) {
    round.selected = null
    return proofreaderMistake('That token is already valid. Slow down and read the note.')
  }
  round.selected = index
  round.feedback = 'Choose the repair for the selected token.'
  sound('tap')
  renderProofreader()
  $('[data-action="proof-fix"]').focus({ preventScroll: true })
}
function repairProofToken(index) {
  if (round.done) return
  const error = proofCard().errors.find((item) => item.token_index === round.selected)
  if (!error) return
  if (error.fixes[index] !== error.correct_fix) {
    return proofreaderMistake('Not that repair. Try again.', error)
  }
  const tokenIndex = round.selected
  round.repairs[tokenIndex] = error.correct_fix
  round.selected = null
  round.showClause = false
  round.feedback = 'Repair placed. Find any other traps, then Check.'
  sound('lock')
  announce(round.feedback)
  renderProofreader()
  $('[data-action="proof-check"]').focus({ preventScroll: true })
}
function checkProofreader(valid) {
  if (round.done) return
  const card = proofCard()
  const missing = card.errors.find((error) => round.repairs[error.token_index] !== error.correct_fix)
  if (valid && card.errors.length) {
    return proofreaderMistake('This note has a trap. Repair it before checking.', missing || card.errors[0])
  }
  if (!valid && !card.errors.length) {
    round.feedback = 'This note is clean. Choose No Bugs · Valid to confirm.'
    renderProofreader()
    return
  }
  if (missing) return proofreaderMistake('There is still a trap to repair.', missing)
  round.done = true
  round.selected = null
  round.showClause = false
  round.feedback = card.clean_explanation
  if (!round.missed) {
    session.proofreader.streak++
    session.proofreader.points += 10
    reviewProofreaderRule(false)
  }
  sound('lock')
  announce(round.feedback)
  renderProofreader()
  $('[data-action="proof-next"]').focus({ preventScroll: true })
}
function beginArrange() {
  stopSpeech()
  hidePeek()
  const bits = sentenceBits()
  if (session.journey && !bits.length) {
    beginPattern()
    announce('This anchor has fewer than eight words. Continuing to pattern practice.')
    return
  }
  if (!bits.length) {
    announce('This sentence is too short for eight pieces. Use Hide & recall instead.')
    return
  }
  const cells = [...bits.keys(), null]
  let previous = -1
  for (let step = 0; step < 40; step++) {
    const empty = cells.indexOf(null)
    const next = shuffle(adjacentCells(empty).filter((cell) => cell !== previous),
      `${session.seed}:grid:${step}`)[0]
    ;[cells[empty], cells[next]] = [cells[next], cells[empty]]
    previous = empty
  }
  session.grid = { bits, cells }
  if (arranged()) [cells[7], cells[8]] = [cells[8], cells[7]]
  screen = 'arrange'
  focusAfterRender = true
  renderArrange()
}
function slide(index) {
  const cells = session.grid.cells
  const empty = cells.indexOf(null)
  const text = session.grid.bits[cells[index]]
  if (arranged() || !adjacentCells(empty).includes(index)) {
    listen(text)
    return
  }
  ;[cells[empty], cells[index]] = [cells[index], cells[empty]]
  sound('tap')
  renderArrange()
  listen(text)
  if (arranged()) {
    announce(session.journey ? 'Sentence arranged. Ready for pattern practice.' : 'Sentence arranged. Ready to hide and recall.')
    $('[data-action="slide-next"], [data-action="start"]').focus({ preventScroll: true })
  } else {
    $(`[data-action="slide"][data-index="${empty}"]`).focus({ preventScroll: true })
  }
}
function beginSession() {
  stopSpeech()
  screen = 'play'
  hidePeek()
  lastRuleTag = null
  round = { feedback: '', chosen: [], bank: shuffle(chapter.anchor_chunks.map((chunk, index) =>
    ({ ...chunk, index })), session.seed) }
  if (round.bank.every((chunk, index) => chunk.index === index)) round.bank.reverse()
  focusAfterRender = true
  renderPlay()
}
function beginRetrieval() {
  stopSpeech()
  hidePeek()
  session = { seed: session.seed }
  screen = 'retrieval'
  lastRuleTag = null
  round = { revealed: false, answer: '', feedback: '', correct: false, usedReview: false }
  focusAfterRender = true
  renderRetrieval()
}
function checkRetrieval() {
  if (round.revealed) return
  const normalize = (text) => text.normalize('NFC').toLocaleLowerCase('fr')
    .replaceAll('’', "'").replace(/\s+/gu, ' ').replace(/\s*([,.;:!?])\s*/gu, '$1').trim()
  if (!round.answer.trim()) {
    round.feedback = 'Write the French sentence before checking, or review the model.'
  } else if (normalize(round.answer) !== normalize(keySentence())) {
    round.feedback = 'Not yet. Check the words, order, accents and punctuation. Retry or review the model.'
  } else {
    const assisted = round.usedReview
    // Browser Back restores this hidden attempt after the model has been seen.
    round.usedReview = true
    round = { ...round, revealed: true, correct: true, usedReview: assisted,
      feedback: assisted ? 'Correct with rule review. Try a fresh check without help.'
        : 'You recalled the sentence without the model this time.' }
    focusAfterRender = true
  }
  renderRetrieval()
  if (!round.correct) $('#recall-answer').focus()
  announce(round.feedback)
}
function check() {
  if (chapter.anchor_chunks.every((_, index) => round.chosen[index] === index)) {
    sound('lock')
    announce('Sentence recalled.')
    return finishSession()
  }
  round.feedback = round.chosen.length < chapter.anchor_chunks.length
    ? 'Place all four chunks before checking.'
    : 'Not quite. Try the order you studied. Show the sentence for a reminder.'
  sound('error')
  announce(round.feedback)
  renderPlay()
}
function finishSession() {
  hidePeek()
  if (!progress.completed.includes(chapter.id)) progress.completed.push(chapter.id)
  persist()
  screen = 'results'
  focusAfterRender = true
  renderResults()
}
function openDrawer(content) {
  stopSpeech()
  hidePeek()
  rememberNavigation(content)
  $('#drawer-content').innerHTML = content
  if (!$('#drawer').open) $('#drawer').showModal()
  $('#drawer-content').scrollTop = 0
  $('#drawer-content').focus({ preventScroll: true })
}
function watchOverflow(region, hint) {
  const update = () => {
    // The hint must not create its own need for scrolling.
    const available = region.clientHeight + (hint.hidden ? 0 : hint.offsetHeight)
    const overflow = region.scrollHeight > available + 1
    hint.hidden = !overflow
    const above = region.scrollTop > 1
    const below = region.scrollTop + region.clientHeight < region.scrollHeight - 1
    hint.textContent = !overflow ? '' : above
      ? (below ? '↑ Scroll up · More below ↓' : '↑ Scroll up')
      : 'Scroll for more ↓'
  }
  const resize = new ResizeObserver(update)
  resize.observe(region)
  new MutationObserver(update).observe(region, { childList: true, subtree: true, characterData: true, attributes: true })
  region.addEventListener('scroll', update, { passive: true })
}
function openRule() {
  if (!chapter) {
    openDrawer(`<h2 id="drawer-title">A small memory loop</h2><p>Read the English meaning and concept. Say the French sentence aloud, hide it, and rebuild that exact sentence once.</p>
      <p>Before recall, Arrange sentence offers an optional 3 × 3 sliding puzzle: eight sentence pieces and one empty cell. Read row by row. Skip to recall whenever you like.</p>
      <p>During recall, tap Show sentence · 2s whenever you need a reminder. There are no scores or penalties.</p>
      <p>Check my memory asks you to write the exact French sentence from its English meaning, without tiles. Check it, retry or review the model. Play games for more practice, then try a fresh check. A correct answer means recalled this time, not remembered forever; revisit after a break or tomorrow.</p>
      <p>Start chapter adds an English/Hebrew word builder, an eight-piece word slide, optional pattern practice one sentence at a time, Busted!, and optional memory pairs. Tap slide cards to hear their French words or phrases. Skip pattern practice whenever you like. The word builder saves chapter completion.</p>
      <p>Busted! is separate optional proofreading: tap traps and choose repairs, or use No Bugs · Valid for a clean note. ␠ marks a space. Missed rules stay on this device for spaced review; points and streaks last only for that set of notes.</p>`)
    return
  }
  if (screen === 'proofreader') {
    const card = proofCard()
    openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
      <p class="rule-clause ${round.showClause ? 'highlight' : ''}">${escape(chapter.rule_clauses[card.rule_tag])}</p>
      ${round.showClause ? `<p>${escape(round.oneLine)}</p>` : ''}`)
    return
  }
  if (screen === 'builder' || screen === 'pattern') {
    return openExerciseRule(lastRuleTag || chapter[screen === 'builder' ? 'word_sentence' : 'pattern_match'].rule_tag)
  }
  if (screen === 'retrieval' && !round.revealed) round.usedReview = true
  const tags = [...new Set(chapter.anchor_chunks.map((chunk) => chunk.rule_tag))]
  const related = Object.entries(chapter.rule_clauses).filter(([tag]) => !tags.includes(tag))
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    <div role="status" aria-live="polite"><p id="drawer-speech-note" class="subtitle" hidden></p></div>
    <p>${escape(chapter.micro_rule)}</p>
    <h3>In your sentence</h3>
    ${tags.map((tag) => `<div class="rule-example">
      ${chapter.anchor_chunks.filter((chunk) => chunk.rule_tag === tag).map((chunk) =>
        `<div class="masthead"><h3 lang="fr">${escape(chunk.text)}</h3>${screen !== 'play' && (screen !== 'retrieval' || round.revealed)
          ? listenButton(chunk.text, `Hear example: ${chunk.text}`) : ''}</div>`).join('')}
      <p class="rule-clause ${lastRuleTag === tag ? 'highlight' : ''}">${escape(chapter.rule_clauses[tag])}</p></div>`).join('')}
    ${screen !== 'play' && (screen !== 'retrieval' || round.revealed) && chapter.vocabulary?.length ? `<section class="vocabulary"><h3>Vocabulary</h3>
      ${chapter.anchor_chunks.map((chunk, index) => {
        const entries = chapter.vocabulary.filter((entry) => entry.chunk_index === index)
        return entries.length ? `<h4 lang="fr">${escape(chunk.text)}</h4><dl>${entries.map((entry) =>
          `<dt class="masthead"><span lang="fr">${escape(entry.surface)}</span>${listenButton(entry.surface, `Hear vocabulary: ${entry.surface}`)}</dt><dd>${escape(entry.meaning)}</dd>`).join('')}</dl>` : ''
      }).join('')}</section>` : ''}
    ${related.length ? `<details class="more-rules"><summary>More examples</summary>${related.map(([, text]) =>
      `<p class="rule-clause">${escape(text)}</p>`).join('')}</details>` : ''}
    <h3>Francophone connection</h3><p lang="fr">${escape(chapter.culture_note)}</p><small>${escape(chapter.bc_strand)}</small>`)
}
function openProgress() {
  resetArmed = false
  openDrawer(`<h2 id="drawer-title">Your chapters</h2>
    <p>${completionCount()}/${chapters.length} chapters completed</p>
    <p class="subtitle">Completion records practice, not lasting memory. Replay any chapter, then use Check my memory without tiles. Revisit after a break or tomorrow.</p>
    <div class="review-list">${chapters.filter((item) => progress.completed.includes(item.id)).map((item) =>
      action('chapter', escape(item.title), '', `data-id="${escape(item.id)}"`)).join('') || '<p>No completed chapters yet. Choose any chapter to start.</p>'}</div>
    ${action('sound', `Game effects: ${progress.sound ? 'On' : 'Off'}`, '', `id="sound" aria-pressed="${progress.sound}"`)}
    <p class="subtitle">Effects are taps and chimes. Use the speaker beside a sentence to hear French.</p>
    ${action('reset', 'Reset Progress', 'danger')}<p id="reset-note" class="subtitle"></p>`)
}
function peek() {
  if (!['entry', 'play', 'arrange', ...exerciseScreens].includes(screen) || !$('#peek').hidden) return
  $('#peek').textContent = keySentence()
  $('#peek').setAttribute('lang', 'fr')
  $('#peek').hidden = false
  announce('Example sentence shown for two seconds.')
  sound('tap')
  peekTimer = setTimeout(hidePeek, 2000)
}

const { stopSpeech, listen, sound } = createAudio({ announce, isSoundEnabled: () => progress.sound })
const {
  renderHome,
  renderEntry,
  renderBuilder,
  renderPattern,
  renderMemory,
  renderJourneyResults,
  renderProofreader,
  renderArrange,
  renderPlay,
  renderResults,
  renderRetrieval,
} = createViews({
  getState: () => ({ chapters, progress, chapter, session, round, proofreaderStorageAvailable }),
  paint, listenButton, connectionText, completionCount, keySentence, sentenceBits, arranged, proofCard,
})

watchOverflow($('#view'), $('#view-scroll-hint'))
watchOverflow($('#drawer-content'), $('#drawer-scroll-hint'))
document.addEventListener('input', (event) => {
  if (screen === 'retrieval' && event.target.id === 'recall-answer') round.answer = event.target.value
})
$('#home').addEventListener('click', home)
$('#rule').addEventListener('click', openRule)
$('#close-drawer').addEventListener('click', () => {
  stopSpeech()
  $('#drawer').close()
})
$('#drawer').addEventListener('cancel', stopSpeech)
$('#drawer').addEventListener('close', () => {
  stopSpeech()
  resetArmed = false
  if (!$('#drawer').open && navigation.get(history.state?.anchorNavigation)?.drawer) history.back()
})
window.addEventListener('popstate', restoreNavigation)
$('#debug-frame').addEventListener('change', (event) => $('#app').classList.toggle('debug-on', event.target.checked))
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const name = button.dataset.action
  const index = Number(button.dataset.index)
  if (name === 'home') return home()
  if (name === 'chapter') {
    $('#drawer').close()
    return entry(chapters.find((item) => item.id === button.dataset.id))
  }
  if (name === 'daily') return entry(chapters[hash(today()) % chapters.length], true)
  if (name === 'help') return openRule()
  if (name === 'sound') {
    progress.sound = !progress.sound
    persist()
    button.textContent = `${exerciseScreens.includes(screen) || session?.journey ? 'Sound' : 'Game effects'}: ${progress.sound ? 'On' : 'Off'}`
    button.setAttribute('aria-pressed', String(progress.sound))
    rememberNavigation($('#drawer').open ? $('#drawer-content').innerHTML : null)
    return sound('tap')
  }
  if (name === 'listen') return listen(button.dataset.text,
    $(button.closest('#drawer-content') ? '#drawer-speech-note' : '#speech-note'))
  if (name === 'peek') return peek()
  if (name === 'role') {
    lastRuleTag = chapter.anchor_chunks[index].rule_tag
    $('#role-info').textContent = chapter.anchor_chunks[index].role
    return sound('tap')
  }
  // Standalone study actions leave guided mode.
  if (screen === 'entry' && ['start', 'arrange', 'proofreader'].includes(name)) session = { seed: session.seed }
  if (name === 'start') return beginSession()
  if (name === 'retrieve' && chapter) return beginRetrieval()
  if (name === 'retrieve-reveal' && screen === 'retrieval' && !round.revealed) {
    hidePeek()
    round.usedReview = true
    round = { ...round, revealed: true,
      feedback: 'Compare your attempt with the model. Notice missing words or changed order.' }
    focusAfterRender = true
    renderRetrieval()
    return announce('Model revealed. Compare it with what you remembered.')
  }
  if (name === 'retrieve-check' && screen === 'retrieval') return checkRetrieval()
  if (name === 'journey' && ['entry', 'retrieval', 'results', 'journey-results'].includes(screen)) return beginJourney()
  if (screen === 'builder') {
    if (name === 'language') { round.language = round.language === 'en' ? 'he' : 'en'; renderBuilder() }
    if (name === 'builder-place' && !round.done && round.chosen.length < 4) {
      round.chosen.push(index); round.feedback = ''; sound('tap'); renderBuilder()
    }
    if (name === 'builder-unplace' && !round.done) { round.chosen.splice(index, 1); round.feedback = ''; renderBuilder() }
    if (name === 'builder-check') return checkBuilder()
    if (name === 'builder-next' && round.done) return beginArrange()
    return
  }
  if (screen === 'pattern') {
    if (name === 'pattern-choice') return choosePattern(index)
    if (name === 'pattern-skip') return beginProofreader()
    if (name === 'pattern-next' && round.done) {
      if (round.index === 1) return beginProofreader()
      stopSpeech()
      hidePeek()
      round.index++
      round.candidate = null
      round.done = false
      round.feedback = ''
      focusAfterRender = true
      renderPattern()
    }
    return
  }
  if (screen === 'memory') {
    if (name === 'memory-flip') return flipMemory(index)
    if (name === 'memory-skip' || (name === 'journey-finish' && round.matched.length === 6)) return finishJourney()
    return
  }
  if (name === 'proofreader' && screen === 'entry') return beginProofreader()
  if (name === 'arrange' && screen === 'entry') return beginArrange()
  if (name === 'progress') return openProgress()
  if (name === 'reset') {
    if (!resetArmed) {
      resetArmed = true
      button.textContent = 'Confirm Reset Progress'
      $('#reset-note').textContent = 'This removes completed chapters, your sound preference, and proofreader rule reviews. Close this drawer to cancel.'
    } else {
      progress = emptyProgress()
      persist()
      proofreaderQueue = []
      saveProofreaderQueue()
      $('#drawer').close()
      home()
      announce('Progress reset.')
    }
    return
  }
  if (screen === 'proofreader') {
    if (name === 'proof-token') return selectProofToken(index)
    if (name === 'proof-fix') return repairProofToken(index)
    if (name === 'proof-check') return checkProofreader(false)
    if (name === 'proof-valid') return checkProofreader(true)
    if (name === 'proof-next' && round.done) {
      if (round.index + 1 === session.proofreader.cards.length) {
        return session.journey ? beginMemory() : entry(chapter)
      }
      return nextProofreaderRound(round.index + 1)
    }
    return
  }
  if (screen === 'arrange' && name === 'slide') return slide(index)
  if (screen === 'arrange' && name === 'slide-next' && session.journey) return beginPattern()
  if (screen !== 'play') return
  if (name === 'place') { round.chosen.push(index); sound('tap'); renderPlay() }
  if (name === 'unplace') { round.chosen.splice(index, 1); sound('tap'); renderPlay() }
  if (name === 'check') check()
})
async function boot() {
  let content
  try {
    const response = await fetch('./puzzles.json')
    if (!response.ok) throw new Error('Puzzles unavailable')
    content = await response.text()
  } catch {
    paint('<section class="loading"><h1>Let’s reconnect</h1><p>The first visit needs a connection to save your French chapters.</p></section>',
      action('reload', 'Try again', 'primary'))
    $('#thumb-zone').addEventListener('click', () => location.reload(), { once: true })
    return
  }
  try {
    content = JSON.parse(content)
    validateChapters(content)
  } catch (error) {
    paint(`<section class="loading"><h1>Practice content needs fixing</h1><p>${escape(error.message)}</p></section>`,
      action('reload', 'Try again', 'primary'))
    $('#thumb-zone').addEventListener('click', () => location.reload(), { once: true })
    return
  }
  chapters = content
  home()
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js')
      if (!registration.active) await new Promise((resolve, reject) => {
        const worker = registration.installing || registration.waiting
        const check = () => {
          if (worker.state === 'activated') resolve()
          if (worker.state === 'redundant') reject(new Error('Offline installation failed.'))
        }
        worker.addEventListener('statechange', check)
        check()
      })
      if (navigator.serviceWorker.controller?.scriptURL !== registration.active.scriptURL) {
        await new Promise((resolve) => {
          const check = () => {
            if (navigator.serviceWorker.controller?.scriptURL !== registration.active.scriptURL) return
            navigator.serviceWorker.removeEventListener('controllerchange', check)
            resolve()
          }
          navigator.serviceWorker.addEventListener('controllerchange', check)
          check()
        })
      }
      offlineReady = true
      if (screen === 'home') renderHome()
    } catch { announce('Offline saving is unavailable. Use HTTPS or localhost.') }
  }
}
window.addEventListener('online', () => { if (screen === 'home') renderHome() })
window.addEventListener('offline', () => { if (screen === 'home') renderHome() })
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech() })
window.addEventListener('pagehide', stopSpeech)
void boot()
