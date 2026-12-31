const $ = (selector) => document.querySelector(selector)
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
let audio
let offlineReady = false
let resetArmed = false
let lastRuleTag = null
let focusAfterRender = false
let utterance = null
let stopWaitingForVoice = null
const navigation = new Map()
let restoringHistory = false
let playerCount = 1
const exerciseScreens = ['builder', 'pattern', 'memory', 'proofreader', 'handoff', 'journey-results']

function rememberNavigation(drawer = null) {
  if (!chapters.length || restoringHistory) return
  const previous = navigation.get(history.state?.anchorNavigation)
  const next = { screen, chapter, session, round, lastRuleTag, drawer }
  const sameScreen = previous && previous.screen === screen && previous.chapter === chapter &&
    previous.session === session && Boolean(previous.drawer) === Boolean(drawer)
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
  if (screen === 'proofreader') renderProofreader()
  if (screen === 'builder') renderBuilder()
  if (screen === 'pattern') renderPattern()
  if (screen === 'memory') renderMemory()
  if (screen === 'handoff') renderHandoff()
  if (screen === 'journey-results') renderJourneyResults()
  if (saved.drawer) openDrawer(saved.drawer)
  restoringHistory = false
}

const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]))
const action = (name, label, className = '', attributes = '') =>
  `<button data-action="${name}" class="${className}" ${attributes}>${label}</button>`
const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function validateChapters(items) {
  const require = (valid, path, message) => {
    if (!valid) throw new Error(`${path}: ${message}`)
  }
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const ids = new Set()
  require(Array.isArray(items) && items.length > 0, 'puzzles.json', 'provide at least one chapter')
  for (const [index, item] of items.entries()) {
    const path = `puzzles.json[${index}]`
    require(item && typeof item === 'object', path, 'provide a chapter object')
    for (const key of ['id', 'title', 'learning_goal', 'meaning', 'bc_strand', 'culture_note', 'micro_rule', 'contrast_example']) {
      require(text(item[key]), `${path}.${key}`, 'provide non-empty text')
    }
    require(!ids.has(item.id), `${path}.id`, 'chapter IDs must be unique')
    ids.add(item.id)
    require(item.rule_clauses && typeof item.rule_clauses === 'object' && !Array.isArray(item.rule_clauses),
      `${path}.rule_clauses`, 'provide keyed rule explanations')
    for (const [tag, clause] of Object.entries(item.rule_clauses)) {
      require(text(tag) && text(clause), `${path}.rule_clauses`, 'provide non-empty tags and explanations')
    }
    const rule = (value, location) => require(text(value) && Object.hasOwn(item.rule_clauses, value),
      location, 'rule_tag must name a rule_clauses entry')
    require(Array.isArray(item.anchor_chunks) && item.anchor_chunks.length === 4,
      `${path}.anchor_chunks`, 'provide four chunks')
    item.anchor_chunks.forEach((chunk, slot) => {
      const location = `${path}.anchor_chunks[${slot}]`
      require(chunk && text(chunk.text) && text(chunk.role), location, 'provide text and role')
      rule(chunk.rule_tag, `${location}.rule_tag`)
    })
    if (item.vocabulary !== undefined) {
      require(Array.isArray(item.vocabulary), `${path}.vocabulary`, 'provide an array')
      const vocabularyIds = new Set()
      item.vocabulary.forEach((entry, slot) => {
        const location = `${path}.vocabulary[${slot}]`
        require(entry && text(entry.id) && !vocabularyIds.has(entry.id),
          `${location}.id`, 'provide a non-empty, unique vocabulary ID')
        vocabularyIds.add(entry.id)
        require(Number.isInteger(entry.chunk_index) && entry.chunk_index >= 0 &&
          entry.chunk_index < item.anchor_chunks.length,
        `${location}.chunk_index`, 'reference an existing anchor chunk')
        require(text(entry.surface) && item.anchor_chunks[entry.chunk_index].text.includes(entry.surface),
          `${location}.surface`, 'provide an exact substring of the referenced chunk')
        require(text(entry.meaning), `${location}.meaning`, 'provide a non-empty English meaning')
      })
    }
    require(Array.isArray(item.proofreader_cards) && item.proofreader_cards.length >= 2,
      `${path}.proofreader_cards`, 'provide at least two proofreader cards')
    const cardIds = new Set()
    item.proofreader_cards.forEach((card, slot) => {
      const location = `${path}.proofreader_cards[${slot}]`
      require(card && text(card.id) && !cardIds.has(card.id), location, 'provide a unique card ID')
      cardIds.add(card.id)
      rule(card.rule_tag, `${location}.rule_tag`)
      require(Number.isInteger(card.clause_index) &&
        Object.keys(item.rule_clauses)[card.clause_index] === card.rule_tag,
      `${location}.clause_index`, 'index must match rule_tag in rule_clauses insertion order')
      require(['text_msg', 'sign', 'teen_note'].includes(card.note_type),
        `${location}.note_type`, 'use text_msg, sign, or teen_note')
      require(Array.isArray(card.tokens) && card.tokens.length >= 2 && card.tokens.length <= 16 &&
        card.tokens.every(text), `${location}.tokens`, 'provide 2–16 non-empty word or punctuation tokens')
      require(Array.isArray(card.errors) && card.errors.length <= 2,
        `${location}.errors`, 'provide zero, one, or two errors')
      const errorIndices = new Set()
      card.errors.forEach((error, position) => {
        const errorPath = `${location}.errors[${position}]`
        require(error && Number.isInteger(error.token_index) && error.token_index >= 0 &&
          error.token_index < card.tokens.length && !errorIndices.has(error.token_index),
        `${errorPath}.token_index`, 'provide a unique index into tokens')
        errorIndices.add(error.token_index)
        require(Array.isArray(error.fixes) && error.fixes.length === 3 &&
          error.fixes.every(text) && new Set(error.fixes).size === 3,
        `${errorPath}.fixes`, 'provide three distinct repairs')
        require(error.fixes.includes(error.correct_fix) &&
          error.correct_fix !== card.tokens[error.token_index],
        `${errorPath}.correct_fix`, 'correct_fix must be a repair that changes the token')
        require(text(error.one_line_rule), `${errorPath}.one_line_rule`, 'provide a short repair explanation')
      })
      require(text(card.clean_explanation), `${location}.clean_explanation`, 'explain the correct note')
    })
    require(item.proofreader_cards.some((card) => card.errors.length === 0) &&
      item.proofreader_cards.some((card) => card.errors.length > 0),
    `${path}.proofreader_cards`, 'include a clean note and a sabotaged note')
    for (const key of ['word_sentence', 'pattern_match']) {
      const data = item[key]
      const location = `${path}.${key}`
      require(data && typeof data === 'object', location, 'provide exercise data')
      rule(data.rule_tag, `${location}.rule_tag`)
      require(Number.isInteger(data.clause_index) && Object.keys(item.rule_clauses)[data.clause_index] === data.rule_tag,
        `${location}.clause_index`, 'index must match rule_tag in rule_clauses insertion order')
    }
    const word = item.word_sentence
    require(text(word.en) && text(word.he), `${path}.word_sentence`, 'provide English and Hebrew meanings')
    require(Array.isArray(word.target_tiles) && word.target_tiles.length === 4 &&
      word.target_tiles.every((tile, slot) => tile === item.anchor_chunks[slot].text),
    `${path}.word_sentence.target_tiles`, 'provide the four exact anchor chunks in order')
    require(Array.isArray(word.distractor_tiles) && [1, 2].includes(word.distractor_tiles.length) &&
      word.distractor_tiles.every((tile) => text(tile) && !word.target_tiles.includes(tile)) &&
      new Set(word.distractor_tiles).size === word.distractor_tiles.length,
    `${path}.word_sentence.distractor_tiles`, 'provide one or two distinct near-miss chunks')
    const pattern = item.pattern_match
    require(Array.isArray(pattern.choices) && pattern.choices.length === 2 &&
      pattern.choices.every(text) && new Set(pattern.choices).size === 2,
    `${path}.pattern_match.choices`, 'provide two distinct candidate words')
    require(Array.isArray(pattern.sentences) && pattern.sentences.length === 2,
      `${path}.pattern_match.sentences`, 'provide exactly two sentences')
    pattern.sentences.forEach((sentence, slot) => {
      const valid = Array.isArray(sentence?.valid_choice) ? sentence.valid_choice : [sentence?.valid_choice]
      require(sentence && typeof sentence.before === 'string' && typeof sentence.after === 'string' &&
        text(sentence.before + sentence.after) && text(sentence.why) && valid.length > 0 &&
        new Set(valid).size === valid.length && valid.every((choice) => pattern.choices.includes(choice)),
      `${path}.pattern_match.sentences[${slot}]`, 'provide sentence parts, a reason, and valid candidate choices')
    })
    require(Array.isArray(item.memory_pairs) && item.memory_pairs.length === 6 &&
      item.memory_pairs.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(text)) &&
      new Set(item.memory_pairs.flat()).size === 12,
    `${path}.memory_pairs`, 'provide six pairs with twelve distinct short texts')
  }
}
const completionCount = () => chapters.filter((item) => progress.completed.includes(item.id)).length
function hash(text) {
  let seed = 2166136261
  for (const char of text) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return seed >>> 0
}
function shuffle(items, seed) {
  const result = [...items]
  let value = hash(seed)
  for (let index = result.length - 1; index > 0; index--) {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    const target = value % (index + 1)
    ;[result[index], result[target]] = [result[target], result[index]]
  }
  return result
}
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
function sentenceBits() {
  const words = []
  let pending = ''
  for (const token of keySentence().trim().split(/\s+/).filter(Boolean)) {
    if (/[\p{L}\p{N}]/u.test(token)) {
      words.push(pending ? `${pending} ${token}` : token)
      pending = ''
    } else if (words.length) {
      words[words.length - 1] += ` ${token}`
    } else {
      pending = pending ? `${pending} ${token}` : token
    }
  }
  if (words.length < 8) return []
  return Array.from({ length: 8 }, (_, index) =>
    words.slice(Math.floor(index * words.length / 8), Math.floor((index + 1) * words.length / 8)).join(' '))
}
function adjacentCells(index) {
  return Array.from({ length: 9 }, (_, cell) => cell).filter((cell) =>
    Math.abs(Math.floor(cell / 3) - Math.floor(index / 3)) + Math.abs(cell % 3 - index % 3) === 1)
}
const arranged = () => session.grid.cells[8] === null &&
  session.grid.cells.slice(0, 8).every((bit, index) => session.grid.bits[bit] === session.grid.bits[index])
const listenButton = (text = keySentence(), label = 'Hear the chapter sentence') => action('listen',
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  'listen', `data-text="${escape(text)}" aria-label="${escape(label)}" title="${escape(label)}"`)
function stopSpeech() {
  stopWaitingForVoice?.()
  if (!utterance) return
  utterance = null
  window.speechSynthesis.cancel()
}
function speechNotice(message, note = $('#speech-note')) {
  if (note) {
    note.textContent = message
    note.hidden = false
  }
  announce(message)
}
function frenchVoice() {
  const voices = window.speechSynthesis.getVoices().filter((voice) =>
    voice.localService && /^fr(?:[-_]|$)/i.test(voice.lang))
  return voices.find((voice) => /^fr[-_]CA$/i.test(voice.lang)) || voices[0]
}
function listen(text, note) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    speechNotice('Text-to-speech is unavailable on this device. You can still say the sentence aloud.', note)
    return
  }
  stopSpeech()
  try {
    const voice = frenchVoice()
    if (!voice) {
      speechNotice('Loading on-device French voices…', note)
      const synthesis = window.speechSynthesis
      const checkVoice = (finished = false) => {
        try {
          if (!note?.isConnected || (note.closest('dialog') && !note.closest('dialog').open)) {
            stopSpeech()
            return
          }
          if (frenchVoice()) {
            stopWaitingForVoice()
            listen(text, note)
          } else if (finished) {
            stopWaitingForVoice()
            speechNotice(synthesis.getVoices().length
              ? 'No on-device French voice is ready. Enable or download a French voice in your phone’s speech settings, then try again.'
              : 'Your browser has not provided any speech voices. Try again, or check that a French voice is enabled in your phone’s speech settings.', note)
          }
        } catch {
          stopSpeech()
          speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.', note)
        }
      }
      const onVoicesChanged = () => checkVoice()
      const timer = setTimeout(() => checkVoice(true), 2000)
      stopWaitingForVoice = () => {
        clearTimeout(timer)
        synthesis.removeEventListener('voiceschanged', onVoicesChanged)
        stopWaitingForVoice = null
      }
      synthesis.addEventListener('voiceschanged', onVoicesChanged)
      return
    }
    const sentence = new SpeechSynthesisUtterance(text)
    sentence.voice = voice
    sentence.lang = voice.lang
    sentence.onend = () => { if (utterance === sentence) utterance = null }
    sentence.onerror = () => {
      if (utterance !== sentence) return
      utterance = null
      speechNotice('The sentence could not be spoken. Check your phone’s speech settings and try again.', note)
    }
    if (note) note.hidden = true
    utterance = sentence
    window.speechSynthesis.speak(sentence)
  } catch {
    stopSpeech()
    speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.', note)
  }
}
function sound(kind) {
  if (!progress.sound) return
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)()
    void audio.resume()
    const notes = {
      tap: [[440, 0, .05]],
      lock: [[523, 0, .12], [659, .1, .14]],
      error: [[155, 0, .14], [130, .12, .12]],
    }[kind]
    for (const [frequency, delay, duration] of notes) {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const start = audio.currentTime + delay
      oscillator.type = kind === 'error' ? 'triangle' : 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(.0001, start)
      gain.gain.exponentialRampToValueAtTime(.08, start + .01)
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start(start)
      oscillator.stop(start + duration + .02)
    }
  } catch { announce('Sound is unavailable in this browser. Practice still works.') }
}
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
function renderHome() {
  paint(`<section class="screen home-screen">
    <div class="masthead"><div><p class="eyebrow">BC CORE FRENCH · GRADES 6–8</p><h1>Petit Ancrage</h1></div></div>
    <p class="subtitle">One catchy sentence. Study, hide, recall.</p>
    <div class="status-line"><span>${completionCount()}/${chapters.length} chapters completed</span><div class="status-actions">${action('help', 'How to play')}${action('progress', 'Progress')}</div></div>
    <div class="chapter-grid">${chapters.map((item, index) => action('chapter',
      `<span class="number">CHAPTER ${String(index + 1).padStart(2, '0')}</span><span>${escape(item.title)}</span><small>${progress.completed.includes(item.id) ? '✓ Completed' : 'Study · recall'}</small>`,
      'chapter', `data-id="${escape(item.id)}"`)).join('')}</div>
    <div class="status-line"><span>${escape(connectionText())}</span><span>Daily seed: ${today()}</span></div>
  </section>`, action('players', playerCount === 1 ? '1 player' : '2 players', '',
    `aria-pressed="${playerCount === 2}" aria-label="Toggle two-player pass-and-play"`) +
    action('daily', 'Daily · Start', 'primary'))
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
function renderEntry() {
  const item = chapter
  const daily = session.seed !== `chapter:${item.id}`
  paint(`<section class="screen entry">
    <p class="eyebrow">${daily ? `DAILY · ${escape(session.seed)}` : `CHAPTER ${chapters.indexOf(item) + 1}`} · STUDY</p>
    <div class="masthead"><h1>${escape(item.title)}</h1>${listenButton()}</div>
    <p id="speech-note" class="subtitle" hidden></p>
    <div class="card rule-card">
      <h2>The concept</h2><p>${escape(item.micro_rule)}</p>
    </div>
    <div class="anchor-slots" aria-label="Anchor sentence">${item.anchor_chunks.map((chunk, index) =>
      action('role', escape(chunk.text), `role-slot role-${index}`, `data-index="${index}" lang="fr"`)).join('')}</div>
    <p class="meaning"><strong>Meaning:</strong> ${escape(item.meaning)}</p>
    <div class="entry-extra"><p class="role-info" id="role-info">Say it aloud. Tap a chunk for its role.</p>${action('proofreader', 'Busted!')}</div>
  </section>`, action('journey', session.player ? `Player ${session.player} · Start` : 'Start chapter', 'primary') +
    (sentenceBits().length ? action('arrange', 'Arrange sentence') : '') +
    action('start', 'Hide & recall'))
}
function beginJourney() {
  stopSpeech()
  hidePeek()
  if (!session.journey) {
    session = { seed: session.seed, journey: true, player: 1, players: playerCount }
  }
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
function renderBuilder() {
  const word = chapter.word_sentence
  paint(`<section class="screen builder">
    <p class="eyebrow">PLAYER ${session.player} · ANCHOR LOCK-IN</p>
    <p id="speech-note" class="subtitle" hidden></p>
    <div class="card meaning-prompt">${action('language', 'EN / עב', '', `aria-label="Switch meaning to ${round.language === 'en' ? 'Hebrew' : 'English'}" aria-pressed="${round.language === 'he'}"`)}
      <p lang="${round.language}" dir="${round.language === 'he' ? 'rtl' : 'ltr'}">${escape(word[round.language])}</p></div>
    <div class="builder-tray" role="group" aria-label="Your French sentence">
      ${round.chosen.map((index, slot) => action('builder-unplace',
        escape(round.bank.find((tile) => tile.index === index).text), 'tile',
        `data-index="${slot}" lang="fr" ${round.done ? 'disabled' : ''}`)).join('')}
      ${round.chosen.length ? '' : '<p class="placeholder">Rebuild the anchor. Leave the near-miss tiles.</p>'}
    </div>
    <div class="tile-bank builder-bank" role="group" aria-label="French tile pool">${round.bank.map((tile) =>
      action('builder-place', escape(tile.text), 'tile',
        `data-index="${tile.index}" lang="fr" ${round.done || round.chosen.includes(tile.index) ? 'disabled' : ''}`)).join('')}</div>
    <p class="builder-feedback" role="status">${escape(round.feedback || 'Tap a placed tile to return it. Choose only the four anchor chunks.')}</p>
  </section>`, action(round.done ? 'builder-next' : 'builder-check', round.done ? 'Next · Letter slide' : 'Check', 'primary') +
    (round.done ? listenButton() : ''))
}
function checkBuilder() {
  if (round.done) return
  const word = chapter.word_sentence
  const mismatch = word.target_tiles.findIndex((_, index) => round.chosen[index] !== index)
  if (mismatch !== -1 || round.chosen.length !== word.target_tiles.length) {
    round.missed = true
    const distractor = round.chosen.some((index) => index >= word.target_tiles.length)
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
  hidePeek()
  screen = 'pattern'
  lastRuleTag = null
  round = {
    choices: shuffle(chapter.pattern_match.choices, `${session.seed}:pattern:choices`),
    sentences: shuffle(chapter.pattern_match.sentences, `${session.seed}:pattern:sentences`),
    candidate: null, selections: [[], []], checked: [], revealed: false, missed: false, feedback: '',
  }
  focusAfterRender = true
  renderPattern()
}
const fitsPattern = (sentence, choice) => [sentence.valid_choice].flat().includes(choice)
function renderPattern() {
  const choice = round.choices[round.candidate]
  const done = round.checked.length === 2
  paint(`<section class="screen pattern">
    <p class="eyebrow">PLAYER ${session.player} · PATTERN MATCH</p>
    <h1>Where does it fit?</h1>
    <p class="instruction">Choose a word. Tap where it fits, then Check. Test both words.</p>
    <div class="pattern-sentences">${round.sentences.map((sentence, index) => `<div class="card pattern-sentence">
      <p lang="fr">${escape(sentence.before)}${action('pattern-slot',
        round.candidate !== null && round.selections[round.candidate].includes(index) ? escape(choice) : '[ ___ ]',
        'pattern-slot', `data-index="${index}" aria-label="Sentence ${index + 1} slot: ${round.candidate !== null && round.selections[round.candidate].includes(index) ? escape(choice) : 'blank'}" aria-pressed="${round.candidate !== null && round.selections[round.candidate].includes(index)}" ${round.candidate === null || round.checked.includes(round.candidate) ? 'disabled' : ''}`)}${escape(sentence.after)}</p>
      ${round.revealed ? `<p class="pattern-why">${fitsPattern(sentence, choice) ? 'Fits' : 'Does not fit'}: ${escape(sentence.why)}</p>` : ''}
    </div>`).join('')}</div>
    <div class="pattern-choices" role="group" aria-label="Candidate words">${round.choices.map((candidate, index) =>
      action('pattern-choice', escape(candidate) + (round.checked.includes(index) ? '<span class="sr-only"> checked</span>' : ''),
        round.checked.includes(index) ? 'candidate-checked' : '',
        `data-index="${index}" lang="fr" aria-pressed="${round.candidate === index}"`)).join('')}</div>
    <p class="feedback" role="status">${escape(round.feedback || 'Select a word first. Each word needs its own check.')}</p>
  </section>`, action(done ? 'pattern-next' : 'pattern-check', done ? 'Next · Busted!' : 'Check', 'primary'))
}
function checkPattern() {
  if (round.candidate === null) {
    round.feedback = 'Choose a candidate word first.'
    renderPattern()
    return
  }
  if (round.checked.includes(round.candidate)) return
  const choice = round.choices[round.candidate]
  const correct = round.sentences.every((sentence, index) =>
    round.selections[round.candidate].includes(index) === fitsPattern(sentence, choice))
  round.revealed = true
  if (correct) {
    round.checked.push(round.candidate)
    round.feedback = round.checked.length === 2 ? 'Both words checked. Ready for Busted!' : 'Correct. Now check the other word.'
    sound('lock')
    if (round.checked.length === 2 && !round.missed) reviewRule(chapter.pattern_match.rule_tag, false)
  } else {
    round.missed = true
    lastRuleTag = chapter.pattern_match.rule_tag
    reviewRule(lastRuleTag, true)
    round.feedback = 'Check the two reasons, adjust the slots, then try again.'
    sound('error')
  }
  announce(round.feedback)
  renderPattern()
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
function renderMemory() {
  paint(`<section class="screen memory">
    <p class="eyebrow">PLAYER ${session.player} · OPTIONAL COOLDOWN</p>
    <h1>Memory flip</h1>
    <div class="memory-grid" role="group" aria-label="Six memory pairs">${round.cards.map((card, index) => {
      const matched = round.matched.includes(card.pair)
      const visible = matched || round.faceUp.includes(index)
      return action('memory-flip', visible ? escape(card.text) : '<span aria-hidden="true">?</span>',
        `memory-card ${matched ? 'matched' : ''}`,
        `data-index="${index}" aria-label="Card ${index + 1}${visible ? `: ${escape(card.text)}` : ': face down'}" aria-pressed="${visible}" ${matched ? 'disabled' : ''}`)
    }).join('')}</div>
    <p class="feedback" role="status">${escape(round.feedback)}</p>
  </section>`, action('memory-skip', 'Skip') +
    (round.matched.length === 6 ? action('journey-finish', 'Next', 'primary') : ''))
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
  if (session.player < session.players) {
    session = { seed: session.seed, journey: true, player: session.player + 1, players: session.players }
    screen = 'handoff'
    round = null
    focusAfterRender = true
    renderHandoff()
  } else {
    screen = 'journey-results'
    focusAfterRender = true
    renderJourneyResults()
  }
}
function renderHandoff() {
  paint(`<section class="screen handoff"><h1>Pass to Player ${session.player}</h1>
    <p>Study the same anchor, then try the same seeded exercises. Take your time.</p></section>`,
  action('handoff', `Player ${session.player} · Ready`, 'primary'))
}
function renderJourneyResults() {
  paint(`<section class="screen results"><p class="eyebrow">CHAPTER PRACTICE COMPLETE</p>
    <div class="masthead"><h1>Your key sentence</h1>${listenButton()}</div>
    <p id="speech-note" class="subtitle" hidden></p>
    <div class="card"><p class="result-sentence" lang="fr">${escape(keySentence())}</p>
    <p class="meaning">${escape(chapter.meaning)}</p></div>
    <div class="card rule-card"><p>${escape(chapter.micro_rule)}</p></div>
    <p class="subtitle">Your anchor is saved. Bonus exercises never block chapter completion.</p></section>`,
  action('home', 'Chapters', 'primary'))
}
function openExerciseRule(tag) {
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    <p class="rule-clause highlight">${escape(chapter.rule_clauses[tag])}</p>`)
}
const proofCard = () => session.proofreader.cards[round.index]
const proofTokenText = (token) => token.replaceAll(' ', '␠').replaceAll('\u00a0', '␠')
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
function renderProofreader() {
  const card = proofCard()
  const game = session.proofreader
  const error = card.errors.find((item) => item.token_index === round.selected)
  const context = `${card.rule_tag.replaceAll('_', ' ')} · ${card.errors.length
    ? `Find ${card.errors.length} trap${card.errors.length === 1 ? '' : 's'}`
    : 'Clean note — tap Valid'}`
  paint(`<section class="screen proofreader" data-type="proofreader">
    <p class="proof-context" title="${escape(context)}">${escape(context)}</p>
    <div class="round-top"><h1>Busted!</h1><small>Note ${round.index + 1}/${game.cards.length}</small>${round.done
      ? listenButton(card.tokens.map((token, index) => round.repairs[index] ?? token).join(' '), 'Hear the validated note') : ''}</div>
    <p id="speech-note" class="subtitle" hidden></p>
    <p class="proof-instruction">Tap a trap, then repair it. ␠ means a space.</p>
    <div class="proof-note card" role="group" aria-label="French ${escape(card.note_type.replaceAll('_', ' '))}" lang="fr">
      ${card.tokens.map((token, index) => action('proof-token',
        escape(proofTokenText(round.repairs[index] ?? token)),
        `proof-token ${Object.hasOwn(round.repairs, index) ? 'repaired' : ''}`,
        `data-index="${index}" aria-pressed="${round.selected === index}" ${round.done || Object.hasOwn(round.repairs, index) ? 'disabled' : ''}`)).join('')}
    </div>
    <div class="proof-feedback" role="status">
      <p>${escape(round.feedback || 'Find the traps, or choose No Bugs for a clean note.')}</p>
      ${round.showClause ? `<p class="rule-clause highlight">${escape(chapter.rule_clauses[card.rule_tag])}</p>
        <p class="proof-fix">${escape(round.oneLine)}</p>` : ''}
    </div>
    <small class="proof-score">Streak: ${game.streak} · Points: ${game.points}${!proofreaderStorageAvailable ? ' · Reviews session-only' : ''}</small>
    <div class="repair-dock" role="group" aria-label="Repair choices" ${!error || round.done ? 'hidden' : ''}>
      ${error && !round.done ? error.fixes.map((fix, index) =>
        action('proof-fix', escape(proofTokenText(fix)), '', `data-index="${index}" lang="fr"`)).join('') : ''}
    </div>
  </section>`, round.done ? action('proof-next', 'Next', 'primary')
    : action('proof-valid', 'No Bugs · Valid') + action('proof-check', 'Check', 'primary'))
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
  const bits = session.journey ? [...keySentence()].filter((char) => /\p{L}/u.test(char)).slice(0, 8) : sentenceBits()
  if (session.journey && bits.length < 8) {
    beginPattern()
    announce('This anchor has fewer than eight letters. Continuing to pattern matching.')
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
function renderArrange() {
  const { bits, cells } = session.grid
  const solved = arranged()
  const movable = adjacentCells(cells.indexOf(null))
  paint(`<section class="screen arrangement">
    <p class="eyebrow">OPTIONAL · SENTENCE PRACTICE</p>
    <h1>${session.journey ? 'Letter slide' : 'Arrange the sentence'}</h1>
    <p class="instruction">${session.journey ? `Arrange the anchor’s first eight letters: ${escape(bits.join(''))}. ` : ''}Read left to right, row by row. Slide a piece next to the empty cell. Leave the empty cell last.</p>
    <div class="sentence-grid" role="group" aria-label="Sliding sentence puzzle">${cells.map((bit, cell) =>
      bit === null ? `<span class="empty-cell"><span class="sr-only">Empty cell, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}</span></span>` :
        action('slide', escape(bits[bit]), 'grid-tile',
          `data-index="${cell}" data-bit="${bit}" lang="fr" aria-label="${escape(bits[bit])}, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}" ${solved || !movable.includes(cell) ? 'disabled' : ''}`)).join('')}</div>
    <p class="feedback" role="status">${solved
      ? 'Sentence arranged. Say it aloud, then try recalling it.'
      : 'Tap a piece beside the empty cell, or skip to recall. No timer or penalties.'}</p>
  </section>`, (session.journey ? '' : action('peek', 'Show sentence · 2s', '', 'id="anchor"')) +
    action(session.journey ? 'slide-next' : 'start',
      session.journey ? (solved ? 'Next · Pattern match' : 'Skip to pattern match') : (solved ? 'Hide & recall' : 'Skip to recall'), 'primary'))
}
function slide(index) {
  const cells = session.grid.cells
  const empty = cells.indexOf(null)
  if (arranged() || !adjacentCells(empty).includes(index)) return
  ;[cells[empty], cells[index]] = [cells[index], cells[empty]]
  sound('tap')
  renderArrange()
  if (arranged()) {
    announce('Sentence arranged. Ready to hide and recall.')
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
function renderPlay() {
  paint(`<section class="screen gameplay" data-type="recall">
      <div class="round-top"><h2>Recall the sentence</h2></div>
      <p class="instruction">Tap chunks in the order you studied. Tap a placed chunk to undo.</p>
      <div class="play-space">
        <div class="sentence-well" aria-label="Your sentence">${round.chosen.length ? round.chosen.map((index, position) =>
          action('unplace', escape(chapter.anchor_chunks[index].text), 'tile',
            `data-index="${position}" lang="fr"`)).join('') : '<p class="placeholder">Your sentence goes here</p>'}</div>
        <div class="tile-bank" aria-label="Scrambled chunks">${round.bank.map((chunk) =>
          action('place', escape(chunk.text), 'tile', `data-index="${chunk.index}" lang="fr" ${round.chosen.includes(chunk.index) ? 'disabled' : ''}`)).join('')}</div>
      </div>
    <p class="feedback" role="status">${escape(round.feedback || 'Need a reminder? Show the sentence for two seconds.')}</p>
  </section>`, action('peek', 'Show sentence · 2s', '', 'id="anchor"') + action('check', 'Check & reveal', 'primary'))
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
function renderResults() {
  paint(`<section class="screen results">
    <p class="eyebrow">SENTENCE RECALLED</p>
    <div class="masthead"><h1>Your key sentence</h1>${listenButton()}</div>
    <p id="speech-note" class="subtitle" hidden></p>
    <div class="play-space">
    <div class="card"><h2>${escape(chapter.title)}</h2>
      <p class="result-sentence" lang="fr">${escape(keySentence())}</p>
      <p class="meaning"><strong>Meaning:</strong> ${escape(chapter.meaning)}</p></div>
    <div class="card rule-card"><h2>The concept</h2><p>${escape(chapter.micro_rule)}</p></div>
    <p class="subtitle">Play any chapter again whenever you feel like it. No schedule, no timer.</p>
    </div><small>${escape(connectionText())}</small>
  </section>`, action('home', 'Chapters', 'primary'))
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
      <p>Start chapter adds an English/Hebrew word builder, an eight-letter slide, two-sentence pattern matching, Busted!, and optional memory pairs. The word builder saves chapter completion. Choose two players on home to pass the same seeded journey to a friend.</p>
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
  const tags = [...new Set(chapter.anchor_chunks.map((chunk) => chunk.rule_tag))]
  const related = Object.entries(chapter.rule_clauses).filter(([tag]) => !tags.includes(tag))
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    <div role="status" aria-live="polite"><p id="drawer-speech-note" class="subtitle" hidden></p></div>
    <p>${escape(chapter.micro_rule)}</p>
    <h3>In your sentence</h3>
    ${tags.map((tag) => `<div class="rule-example">
      ${chapter.anchor_chunks.filter((chunk) => chunk.rule_tag === tag).map((chunk) =>
        `<div class="masthead"><h3 lang="fr">${escape(chunk.text)}</h3>${screen !== 'play'
          ? listenButton(chunk.text, `Hear example: ${chunk.text}`) : ''}</div>`).join('')}
      <p class="rule-clause ${lastRuleTag === tag ? 'highlight' : ''}">${escape(chapter.rule_clauses[tag])}</p></div>`).join('')}
    ${screen !== 'play' && chapter.vocabulary?.length ? `<section class="vocabulary"><h3>Vocabulary</h3>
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
    <p class="subtitle">Play at your own pace. Replay any completed chapter whenever you like.</p>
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

watchOverflow($('#view'), $('#view-scroll-hint'))
watchOverflow($('#drawer-content'), $('#drawer-scroll-hint'))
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
  if (name === 'players') {
    playerCount = playerCount === 1 ? 2 : 1
    renderHome()
    return
  }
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
  // Standalone study actions leave guided mode; history keeps the saved handoff session.
  if (screen === 'entry' && ['start', 'arrange', 'proofreader'].includes(name)) session = { seed: session.seed }
  if (name === 'start') return beginSession()
  if (name === 'journey' && screen === 'entry') return beginJourney()
  if (screen === 'builder') {
    if (name === 'language') { round.language = round.language === 'en' ? 'he' : 'en'; renderBuilder() }
    if (name === 'builder-place' && !round.done && round.chosen.length < 4) {
      round.chosen.push(index); sound('tap'); renderBuilder()
    }
    if (name === 'builder-unplace' && !round.done) { round.chosen.splice(index, 1); renderBuilder() }
    if (name === 'builder-check') return checkBuilder()
    if (name === 'builder-next' && round.done) return beginArrange()
    return
  }
  if (screen === 'pattern') {
    if (name === 'pattern-choice') {
      round.candidate = index; round.revealed = round.checked.includes(index); renderPattern()
    }
    if (name === 'pattern-slot' && round.candidate !== null && !round.checked.includes(round.candidate)) {
      const selection = round.selections[round.candidate]
      if (selection.includes(index)) selection.splice(selection.indexOf(index), 1)
      else selection.push(index)
      round.revealed = false
      sound('tap')
      renderPattern()
    }
    if (name === 'pattern-check') return checkPattern()
    if (name === 'pattern-next' && round.checked.length === 2) return beginProofreader()
    return
  }
  if (screen === 'memory') {
    if (name === 'memory-flip') return flipMemory(index)
    if (name === 'memory-skip' || (name === 'journey-finish' && round.matched.length === 6)) return finishJourney()
    return
  }
  if (name === 'handoff' && screen === 'handoff') { screen = 'entry'; renderEntry(); return }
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
