const $ = (selector) => document.querySelector(selector)
const STORAGE_KEY = 'bc-french-anchor-progress-v1'
const emptyProgress = () => ({ completed: [], sound: false })
let progress = emptyProgress()
let storageAvailable = true
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
  if (saved && Array.isArray(saved.completed)) {
    progress = {
      completed: saved.completed.filter((id) => typeof id === 'string'),
      sound: saved.sound === true,
    }
  }
} catch { storageAvailable = false }

let chapters = []
let mode = 'anchor'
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
    for (const key of ['id', 'title', 'learning_goal', 'bc_strand', 'culture_note', 'micro_rule', 'contrast_example']) {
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
    require(Array.isArray(item.mutator_rounds) && item.mutator_rounds.length === 4,
      `${path}.mutator_rounds`, 'provide four mutations')
    item.mutator_rounds.forEach((mutation, slot) => {
      const location = `${path}.mutator_rounds[${slot}]`
      require(mutation && text(mutation.prompt), location, 'provide a prompt')
      rule(mutation.rule_tag, `${location}.rule_tag`)
      require(Array.isArray(mutation.answers) && mutation.answers.length === 4 && mutation.answers.every(text),
        `${location}.answers`, 'provide four answers')
      require(Array.isArray(mutation.options) && mutation.options.length === 4,
        `${location}.options`, 'provide four option lists')
      mutation.options.forEach((options, position) => {
        require(Array.isArray(options) && options.length === 3 && options.every(text) &&
          new Set(options).size === 3 && options.includes(mutation.answers[position]),
        `${location}.options[${position}]`, 'provide three distinct options including the answer')
      })
      require(Array.isArray(mutation.affected) && mutation.affected.length > 0 &&
        new Set(mutation.affected).size === mutation.affected.length &&
        mutation.affected.every((position) => Number.isInteger(position) && position >= 0 && position < 4),
      `${location}.affected`, 'provide distinct chunk indexes from 0 to 3')
    })
    require(Array.isArray(item.busted_cards) && item.busted_cards.length === 3,
      `${path}.busted_cards`, 'provide three detective cards')
    item.busted_cards.forEach((card, slot) => {
      const location = `${path}.busted_cards[${slot}]`
      require(card && typeof card.valid === 'boolean', location, 'provide a valid boolean')
      require(Array.isArray(card.chunks) && card.chunks.length > 0 && card.chunks.length <= 4 && card.chunks.every(text),
        `${location}.chunks`, 'provide one to four message chunks')
      rule(card.rule_tag, `${location}.rule_tag`)
      if (!card.valid) {
        require(Number.isInteger(card.broken_index) && card.broken_index >= 0 &&
          card.broken_index < card.chunks.length && text(card.correction) &&
          card.correction !== card.chunks[card.broken_index],
        location, 'provide a broken_index and a different correction')
      }
    })
    require(item.busted_cards.filter((card) => card.valid).length === 2,
      `${path}.busted_cards`, 'provide two valid cards and one sabotage')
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
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)) }
  catch { storageAvailable = false }
}
function announce(text) { $('#announcement').textContent = text }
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
  $('#anchor').disabled = screen !== 'play' || round.complete
  $('#sound').textContent = progress.sound ? '♪ On' : '♪ Off'
  $('#sound').setAttribute('aria-pressed', String(progress.sound))
}
function paint(content, footer) {
  $('#view').innerHTML = content
  $('#thumb-zone').innerHTML = footer
  header()
  if (focusAfterRender) {
    $('#view').focus({ preventScroll: true })
    focusAfterRender = false
  }
}
function home() {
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
    <p class="subtitle">Memorize example sentences.</p>
    <div class="mode-picker" aria-label="Game mode">
      ${action('mode-anchor', 'Anchor', mode === 'anchor' ? 'selected' : '', `aria-pressed="${mode === 'anchor'}"`)}
      ${action('mode-detective', 'Busted!', mode === 'detective' ? 'selected' : '', `aria-pressed="${mode === 'detective'}"`)}
    </div>
    <div class="status-line"><span>${completionCount()}/${chapters.length} chapters completed</span>${action('progress', 'Progress', '', 'style="min-height:48px;padding:4px 8px;font-size:12px"')}</div>
    <div class="chapter-grid">${chapters.map((item, index) => action('chapter',
      `<span class="number">CHAPTER ${String(index + 1).padStart(2, '0')}</span><span>${escape(item.title)}</span><small>${progress.completed.includes(item.id) ? '✓ Completed' : '9 steps · tap to explore'}</small>`,
      'chapter', `data-id="${escape(item.id)}"`)).join('')}</div>
    <div class="status-line"><span>${escape(connectionText())}</span><span>Daily seed: ${today()}</span></div>
  </section>`, action('daily', 'Daily · Start', 'primary'))
}
function entry(item, daily = false) {
  hidePeek()
  chapter = item
  screen = 'entry'
  session = { seed: daily ? today() : `chapter:${item.id}`, mode }
  lastRuleTag = null
  focusAfterRender = true
  paint(`<section class="screen entry">
    <p class="eyebrow">${daily ? `DAILY · ${today()}` : `CHAPTER ${chapters.indexOf(item) + 1}`} · ${mode === 'anchor' ? 'ANCHOR LAB' : 'DETECTIVE'}</p>
    <h1>${escape(item.title)}</h1>
    <p class="entry-goal"><strong>You’ll learn:</strong> ${escape(item.learning_goal)}</p>
    <div class="card rule-card">
      <h2>Pattern to notice</h2><p>${escape(item.micro_rule)}</p>
      <p class="contrast"><strong>Example:</strong> <span lang="fr">${escape(item.contrast_example)}</span></p>
    </div>
    <div class="anchor-slots" aria-label="Anchor sentence">${item.anchor_chunks.map((chunk, index) =>
      action('role', escape(chunk.text), `role-slot role-${index}`, `data-index="${index}" lang="fr"`)).join('')}</div>
    <p class="role-info" id="role-info">Tap a coloured chunk to discover its role.</p>
    <small>${mode === 'anchor' ? 'Study these chunks. Rebuild, change four patterns, judge three messages, then recall.' : 'Study the pattern. Judge three messages in each of three passes; find the broken chunk in each sabotage.'} Start hides the anchor. No timer.</small>
  </section>`, action('start', 'Start', 'primary'))
}
function stepsFor() {
  if (session.mode === 'detective') {
    return [0, 1, 2].flatMap((group) => shuffle(chapter.busted_cards, `${session.seed}:case:${group}`)
      .map((card, index) => ({ type: 'detective', card, group, index })))
  }
  return [
    { type: 'lock' },
    ...chapter.mutator_rounds.map((mutation) => ({ type: 'mutate', mutation })),
    ...shuffle(chapter.busted_cards, `${session.seed}:case:0`).map((card, index) =>
      ({ type: 'detective', card, group: 0, index })),
    { type: 'boss' },
  ]
}
function beginSession() {
  Object.assign(session, { step: 0, steps: stepsFor() })
  screen = 'play'
  setupRound()
}
function setupRound() {
  hidePeek()
  lastRuleTag = null
  const step = session.steps[session.step]
  round = { complete: false, feedback: '', chosen: [], locating: false }
  if (step.type === 'lock' || step.type === 'boss') {
    round.bank = shuffle(chapter.anchor_chunks.map((chunk, index) => ({ ...chunk, index })), `${session.seed}:${step.type}`)
    if (round.bank.every((chunk, index) => chunk.index === index)) round.bank.reverse()
  }
  if (step.type === 'mutate') {
    round.values = step.mutation.answers.map((answer, index) => {
      const options = step.mutation.options[index]
      if (!step.mutation.affected.includes(index)) return options.indexOf(answer)
      const wrong = options.map((option, optionIndex) => option === answer ? -1 : optionIndex).filter((value) => value >= 0)
      return wrong[hash(`${session.seed}:${session.step}:${index}`) % wrong.length]
    })
  }
  focusAfterRender = true
  renderPlay()
}
function miss(tag, text = '') {
  lastRuleTag = tag
  round.feedback = `${text ? `${text} ` : ''}${chapter.rule_clauses[tag]}`
  sound('error')
  announce(round.feedback)
}
function complete() {
  round.complete = true
  round.feedback = 'Correct. Continue when you’re ready.'
  sound('lock')
  announce(round.feedback)
}
function renderPlay() {
  const step = session.steps[session.step]
  const title = { lock: 'Rebuild the sentence', mutate: 'Sentence variations', detective: 'Busted! Detective', boss: 'Recall the sentence' }[step.type]
  let body
  if (step.type === 'lock' || step.type === 'boss') {
    body = `<p class="instruction">${step.type === 'boss' ? 'Cold recall. Rebuild the original anchor.' : 'Tap chunks in order. Tap a placed chunk to undo.'}</p>
      <div class="play-space">
        <div class="sentence-well" aria-label="Your sentence">${round.chosen.length ? round.chosen.map((index, position) =>
          action('unplace', escape(chapter.anchor_chunks[index].text), `tile ${round.complete ? 'locked' : ''}`,
            `data-index="${position}" lang="fr" ${round.complete ? 'disabled' : ''}`)).join('') : '<p class="placeholder">Your sentence goes here</p>'}</div>
        <div class="tile-bank" aria-label="Scrambled chunks">${round.bank.map((chunk) =>
          action('place', escape(chunk.text), 'tile', `data-index="${chunk.index}" lang="fr" ${round.chosen.includes(chunk.index) || round.complete ? 'disabled' : ''}`)).join('')}</div>
      </div>`
  } else if (step.type === 'mutate') {
    const mutation = step.mutation
    body = `<div class="mutation">${escape(mutation.prompt)}</div>
      <p class="instruction">Pulsing bars change. Tap to cycle; green means locked.</p>
      <div class="play-space bars">${mutation.answers.map((answer, index) => {
        const value = mutation.options[index][round.values[index]]
        const locked = value === answer
        return action('cycle', `<span lang="fr">${escape(value)}</span><small>${locked ? '✓ locked' : '↻ cycle'}</small>`,
          `bar ${mutation.affected.includes(index) ? 'affected' : ''} ${locked ? 'locked' : ''} ${lastRuleTag && !locked ? 'wrong' : ''}`,
          `data-index="${index}" ${locked || round.complete ? 'disabled' : ''}`)
      }).join('')}</div>`
  } else {
    const cards = session.steps.filter((item) => item.type === 'detective' && item.group === step.group)
    body = `<p class="instruction">${round.locating ? 'Find the sabotage: tap the one broken chunk.' : `Case ${step.group + 1}: 2 valid messages, 1 sabotage. Judge the outlined message.`}</p>
      <div class="play-space">${round.locating
        ? `<div class="broken-chunks">${step.card.chunks.map((chunk, index) =>
          action('broken', escape(chunk), 'tile', `data-index="${index}" lang="fr"`)).join('')}</div>`
        : `<div class="messages">${cards.map((item, index) => `<div class="message ${index === step.index ? 'active' : ''} ${index < step.index ? 'reviewed' : ''}">
          <span class="badge">${index < step.index ? '✓' : String(index + 1).padStart(2, '0')}</span><p lang="fr">${escape(item.card.chunks.join(' '))}</p></div>`).join('')}</div>`}
        ${round.complete && !step.card.valid ? `<p class="subtitle" lang="fr">Repair: ${escape(step.card.correction)}</p>` : ''}
      </div>`
  }
  const footer = round.complete ? action('next', session.step === session.steps.length - 1 ? 'Finish' : 'Next', 'primary')
    : step.type === 'detective' ? round.locating ? action('locate-hint', 'Tap the broken chunk above', '', 'disabled')
      : action('valid', 'VALID', 'primary') + action('busted', 'BUSTED', 'danger')
      : action('check', 'Check', 'primary')
  paint(`<section class="screen gameplay" data-step="${session.step}" data-type="${step.type}">
    <div class="round-top"><h2>${title}</h2><small>${session.step + 1}/${session.steps.length}</small></div>
    <div class="progress" aria-label="Step ${session.step + 1} of ${session.steps.length}">${session.steps.map((_, index) => `<span class="${index < session.step ? 'done' : index === session.step ? 'current' : ''}"></span>`).join('')}</div>
    ${body}
    <p class="feedback ${round.complete ? 'success' : ''}" role="status">${escape(round.feedback || 'Take your time. Use Anchor to see the sentence again.')}</p>
  </section>`, footer)
}
function check() {
  const step = session.steps[session.step]
  if (step.type === 'lock' || step.type === 'boss') {
    const wrongIndex = chapter.anchor_chunks.findIndex((_, index) => round.chosen[index] !== index)
    if (wrongIndex < 0) complete()
    else miss(chapter.anchor_chunks[wrongIndex].rule_tag, round.chosen.length < chapter.anchor_chunks.length ? 'Place all four chunks.' : 'Check this part of the sentence.')
  } else {
    const wrongIndex = step.mutation.answers.findIndex((answer, index) => step.mutation.options[index][round.values[index]] !== answer)
    if (wrongIndex < 0) complete()
    else miss(step.mutation.rule_tag, 'A pulsing bar still needs changing.')
  }
  renderPlay()
}
function classify(valid) {
  const card = session.steps[session.step].card
  if (card.valid !== valid) miss(card.rule_tag, 'Look again.')
  else if (!valid) {
    round.locating = true
    round.feedback = 'Good detection. Now find the broken chunk.'
    sound('tap')
  } else complete()
  renderPlay()
}
function finishSession() {
  if (!progress.completed.includes(chapter.id)) progress.completed.push(chapter.id)
  persist()
  screen = 'results'
  focusAfterRender = true
  renderResults()
}
function renderResults() {
  paint(`<section class="screen results">
    <p class="eyebrow">PRACTICE COMPLETE</p><h1>Your example sentence</h1>
    <div class="play-space">
    <div class="card"><h2>${escape(chapter.title)}</h2>
      <p class="result-sentence" lang="fr">${escape(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))}</p></div>
    <p class="subtitle">Play any chapter again whenever you feel like it. No schedule, no timer.</p>
    </div><small>${escape(connectionText())}</small>
  </section>`, action('home', 'Chapters', 'primary'))
}
function openDrawer(content) {
  hidePeek()
  $('#drawer-content').innerHTML = content
  if (!$('#drawer').open) $('#drawer').showModal()
}
function openRule() {
  if (!chapter) {
    openDrawer(`<h2 id="drawer-title">A small practice loop</h2><p>Study the coloured anchor, then rebuild it. Change the pulsing chunks, spot sabotage, and finish with cold recall.</p>
      <p>Use Anchor to see the example sentence for two seconds whenever you need a reminder. There are no scores or penalties.</p>
      <p>Choose Busted! for three shuffled passes of the same three messages. Both modes are solo practice.</p>`)
    return
  }
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    ${Object.entries(chapter.rule_clauses).map(([tag, text]) => `<p class="rule-clause ${lastRuleTag === tag ? 'highlight' : ''}">${escape(text)}</p>`).join('')}
    <h3>Francophone connection</h3><p lang="fr">${escape(chapter.culture_note)}</p><small>${escape(chapter.bc_strand)}</small>`)
}
function openProgress() {
  resetArmed = false
  openDrawer(`<h2 id="drawer-title">Your chapters</h2>
    <p>${completionCount()}/${chapters.length} chapters completed</p>
    <p class="subtitle">Play at your own pace. Replay any completed chapter whenever you like.</p>
    <div class="review-list">${chapters.filter((item) => progress.completed.includes(item.id)).map((item) =>
      action('chapter', escape(item.title), '', `data-id="${escape(item.id)}"`)).join('') || '<p>No completed chapters yet. Choose any chapter to start.</p>'}</div>
    ${action('reset', 'Reset Progress', 'danger')}<p id="reset-note" class="subtitle"></p>`)
}
function peek() {
  if (screen !== 'play' || round.complete || !$('#peek').hidden) return
  $('#peek').textContent = chapter.anchor_chunks.map((chunk) => chunk.text).join(' ')
  $('#peek').setAttribute('lang', 'fr')
  $('#peek').hidden = false
  announce('Example sentence shown for two seconds.')
  sound('tap')
  peekTimer = setTimeout(hidePeek, 2000)
}

$('#home').addEventListener('click', home)
$('#rule').addEventListener('click', openRule)
$('#anchor').addEventListener('click', peek)
$('#sound').addEventListener('click', () => {
  progress.sound = !progress.sound
  persist()
  header()
  sound('tap')
})
$('#close-drawer').addEventListener('click', () => $('#drawer').close())
$('#drawer').addEventListener('close', () => { resetArmed = false })
$('#debug-frame').addEventListener('change', (event) => $('#app').classList.toggle('debug-on', event.target.checked))
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const name = button.dataset.action
  const index = Number(button.dataset.index)
  if (name === 'home') return home()
  if (name === 'mode-anchor' || name === 'mode-detective') {
    mode = name === 'mode-anchor' ? 'anchor' : 'detective'
    sound('tap')
    return renderHome()
  }
  if (name === 'chapter') {
    $('#drawer').close()
    return entry(chapters.find((item) => item.id === button.dataset.id))
  }
  if (name === 'daily') return entry(chapters[hash(today()) % chapters.length], true)
  if (name === 'role') {
    $('#role-info').textContent = chapter.anchor_chunks[index].role
    return sound('tap')
  }
  if (name === 'start') return beginSession()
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
  if (screen !== 'play' || round.complete && name !== 'next') return
  if (name === 'place') { round.chosen.push(index); sound('tap'); renderPlay() }
  if (name === 'unplace') { round.chosen.splice(index, 1); sound('tap'); renderPlay() }
  if (name === 'cycle') {
    const mutation = session.steps[session.step].mutation
    round.values[index] = (round.values[index] + 1) % mutation.options[index].length
    sound(mutation.options[index][round.values[index]] === mutation.answers[index] ? 'lock' : 'tap')
    renderPlay()
  }
  if (name === 'check') check()
  if (name === 'valid' || name === 'busted') classify(name === 'valid')
  if (name === 'broken') {
    const card = session.steps[session.step].card
    if (index === card.broken_index) { round.locating = false; complete() }
    else miss(card.rule_tag, 'That chunk is not sabotaged.')
    renderPlay()
  }
  if (name === 'next') {
    if (session.step === session.steps.length - 1) finishSession()
    else { session.step++; setupRound() }
  }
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
void boot()
