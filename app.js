const $ = (selector) => document.querySelector(selector)
const STORAGE_KEY = 'bc-french-anchor-progress-v1'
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
const listenButton = () => action('listen',
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  'listen', 'aria-label="Hear the chapter sentence" title="Hear the chapter sentence"')
function stopSpeech() {
  stopWaitingForVoice?.()
  if (!utterance) return
  utterance = null
  window.speechSynthesis.cancel()
}
function speechNotice(message) {
  const note = $('#speech-note')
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
function listen() {
  if (!chapter || !['entry', 'results'].includes(screen)) return
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    speechNotice('Text-to-speech is unavailable on this device. You can still say the sentence aloud.')
    return
  }
  stopSpeech()
  try {
    const voice = frenchVoice()
    if (!voice) {
      speechNotice('Loading on-device French voices…')
      const synthesis = window.speechSynthesis
      const checkVoice = (finished = false) => {
        try {
          if (frenchVoice()) {
            stopWaitingForVoice()
            speechNotice('A French voice is ready. Tap the speaker to hear the sentence.')
          } else if (finished) {
            stopWaitingForVoice()
            speechNotice(synthesis.getVoices().length
              ? 'No on-device French voice is ready. Enable or download a French voice in your phone’s speech settings, then try again.'
              : 'Your browser has not provided any speech voices. Try again, or check that a French voice is enabled in your phone’s speech settings.')
          }
        } catch {
          stopSpeech()
          speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.')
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
    const sentence = new SpeechSynthesisUtterance(keySentence())
    sentence.voice = voice
    sentence.lang = voice.lang
    sentence.onend = () => { if (utterance === sentence) utterance = null }
    sentence.onerror = () => {
      if (utterance !== sentence) return
      utterance = null
      speechNotice('The sentence could not be spoken. Check your phone’s speech settings and try again.')
    }
    $('#speech-note').hidden = true
    utterance = sentence
    window.speechSynthesis.speak(sentence)
  } catch {
    stopSpeech()
    speechNotice('Text-to-speech is unavailable right now. Check your phone’s speech settings and try again.')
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
  if (!storageAvailable) return 'Progress is session-only'
  if (!navigator.onLine) return offlineReady ? 'Ready offline' : 'Offline'
  return offlineReady ? 'Saved for offline' : 'Saving for offline…'
}
function hidePeek() {
  clearTimeout(peekTimer)
  $('#peek').hidden = true
}
function header() {
  $('.micro-header').hidden = screen === 'home'
}
function paint(content, footer) {
  rememberNavigation($('#drawer').open ? $('#drawer-content').innerHTML : null)
  $('#view').innerHTML = content
  $('#thumb-zone').innerHTML = footer
  header()
  if (focusAfterRender) {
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
  </section>`, action('daily', 'Daily · Start', 'primary'))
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
    <p class="role-info" id="role-info">Say it aloud. Tap a chunk for its role.</p>
  </section>`, (sentenceBits().length ? action('arrange', 'Arrange sentence') : '') +
    action('start', 'Hide & recall', 'primary'))
}
function beginArrange() {
  stopSpeech()
  hidePeek()
  const bits = sentenceBits()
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
    <h1>Arrange the sentence</h1>
    <p class="instruction">Read left to right, row by row. Slide a piece next to the empty cell. Leave the empty cell last.</p>
    <div class="sentence-grid" role="group" aria-label="Sliding sentence puzzle">${cells.map((bit, cell) =>
      bit === null ? `<span class="empty-cell"><span class="sr-only">Empty cell, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}</span></span>` :
        action('slide', escape(bits[bit]), 'grid-tile',
          `data-index="${cell}" data-bit="${bit}" lang="fr" aria-label="${escape(bits[bit])}, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}" ${solved || !movable.includes(cell) ? 'disabled' : ''}`)).join('')}</div>
    <p class="feedback" role="status">${solved
      ? 'Sentence arranged. Say it aloud, then try recalling it.'
      : 'Tap a piece beside the empty cell, or skip to recall. No timer or penalties.'}</p>
  </section>`, action('peek', 'Show sentence · 2s', '', 'id="anchor"') +
    action('start', solved ? 'Hide & recall' : 'Skip to recall', 'primary'))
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
    $('[data-action="start"]').focus({ preventScroll: true })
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
  hidePeek()
  rememberNavigation(content)
  $('#drawer-content').innerHTML = content
  if (!$('#drawer').open) $('#drawer').showModal()
}
function openRule() {
  if (!chapter) {
    openDrawer(`<h2 id="drawer-title">A small memory loop</h2><p>Read the English meaning and concept. Say the French sentence aloud, hide it, and rebuild that exact sentence once.</p>
      <p>Before recall, Arrange sentence offers an optional 3 × 3 sliding puzzle: eight sentence pieces and one empty cell. Read row by row. Skip to recall whenever you like.</p>
      <p>During recall, tap Show sentence · 2s whenever you need a reminder. There are no scores or penalties.</p>
      <p>There are no variations or detective exercises. After recall, see the same sentence, meaning, and concept again.</p>`)
    return
  }
  const tags = [...new Set(chapter.anchor_chunks.map((chunk) => chunk.rule_tag))]
  const related = Object.entries(chapter.rule_clauses).filter(([tag]) => !tags.includes(tag))
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    <p>${escape(chapter.micro_rule)}</p>
    <h3>In your sentence</h3>
    ${tags.map((tag) => `<div class="rule-example">
      <h3 lang="fr">${escape(chapter.anchor_chunks.filter((chunk) => chunk.rule_tag === tag).map((chunk) => chunk.text).join(' … '))}</h3>
      <p class="rule-clause ${lastRuleTag === tag ? 'highlight' : ''}">${escape(chapter.rule_clauses[tag])}</p></div>`).join('')}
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
  if (!['play', 'arrange'].includes(screen) || !$('#peek').hidden) return
  $('#peek').textContent = keySentence()
  $('#peek').setAttribute('lang', 'fr')
  $('#peek').hidden = false
  announce('Example sentence shown for two seconds.')
  sound('tap')
  peekTimer = setTimeout(hidePeek, 2000)
}

$('#home').addEventListener('click', home)
$('#rule').addEventListener('click', openRule)
$('#close-drawer').addEventListener('click', () => $('#drawer').close())
$('#drawer').addEventListener('close', () => {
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
    button.textContent = `Game effects: ${progress.sound ? 'On' : 'Off'}`
    button.setAttribute('aria-pressed', String(progress.sound))
    rememberNavigation($('#drawer-content').innerHTML)
    return sound('tap')
  }
  if (name === 'listen') return listen()
  if (name === 'role') {
    lastRuleTag = chapter.anchor_chunks[index].rule_tag
    $('#role-info').textContent = chapter.anchor_chunks[index].role
    return sound('tap')
  }
  if (name === 'start') return beginSession()
  if (name === 'arrange' && screen === 'entry') return beginArrange()
  if (name === 'progress') return openProgress()
  if (name === 'reset') {
    if (!resetArmed) {
      resetArmed = true
      button.textContent = 'Confirm Reset Progress'
      $('#reset-note').textContent = 'This removes completed chapters and your sound preference. Close this drawer to cancel.'
    } else {
      progress = emptyProgress()
      persist()
      $('#drawer').close()
      home()
      announce('Progress reset.')
    }
    return
  }
  if (name === 'peek') return peek()
  if (screen === 'arrange' && name === 'slide') return slide(index)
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
      await navigator.serviceWorker.register('./sw.js')
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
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
