const $ = (selector) => document.querySelector(selector)
const STORAGE_KEY = 'bc-french-anchor-progress-v1'
const emptyProgress = () => ({ completed: [], stars: 0, daily: {}, queue: {}, sound: false })
let progress = emptyProgress()
let storageAvailable = true
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
  if (saved && Array.isArray(saved.completed) && Number.isFinite(saved.stars)) {
    progress = {
      completed: saved.completed.filter((id) => typeof id === 'string'),
      stars: Math.max(0, Math.floor(saved.stars)),
      daily: saved.daily && typeof saved.daily === 'object' && !Array.isArray(saved.daily) ? saved.daily : {},
      queue: saved.queue && typeof saved.queue === 'object' && !Array.isArray(saved.queue) ? saved.queue : {},
      sound: saved.sound === true,
    }
  }
} catch { storageAvailable = false }

let chapters = []
let mode = 'anchor'
let players = 1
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
      victory: [[523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .4, .28]],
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
  const due = Object.values(progress.queue).filter((item) => item && item.due <= today()).length
  paint(`<section class="screen home-screen">
    <div class="masthead"><div><p class="eyebrow">BC CORE FRENCH · GRADES 6–8</p><h1>Petit Ancrage</h1></div><span class="seal" aria-hidden="true">✳</span></div>
    <p class="subtitle">One anchor. Nine small steps. No timer.</p>
    <div class="mode-picker" aria-label="Game mode">
      ${action('mode-anchor', 'Anchor', mode === 'anchor' ? 'selected' : '', `aria-pressed="${mode === 'anchor'}"`)}
      ${action('mode-detective', 'Busted!', mode === 'detective' ? 'selected' : '', `aria-pressed="${mode === 'detective'}"`)}
      ${action('players', '2 players', players === 2 ? 'selected' : '', `aria-pressed="${players === 2}"`)}
    </div>
    <div class="status-line"><span>${progress.completed.length}/8 chapters · ${progress.stars} stars</span>${action('progress', `${due} due · Progress`, '', 'style="min-height:48px;padding:4px 8px;font-size:12px"')}</div>
    <div class="chapter-grid">${chapters.map((item, index) => action('chapter',
      `<span class="number">CHAPTER ${String(index + 1).padStart(2, '0')}</span><span>${escape(item.title)}</span><small>${progress.completed.includes(item.id) ? '✓ Completed' : '9 steps · tap to explore'}</small>`,
      'chapter', `data-id="${item.id}"`)).join('')}</div>
    <div class="status-line"><span>${escape(connectionText())}</span><span>Daily seed: ${today()}</span></div>
  </section>`, action('daily', 'Daily · Start', 'primary'))
}
function entry(item, daily = false) {
  hidePeek()
  chapter = item
  screen = 'entry'
  session = { daily, seed: daily ? today() : `chapter:${item.id}`, mode, players }
  lastRuleTag = null
  focusAfterRender = true
  paint(`<section class="screen entry">
    <p class="eyebrow">${daily ? `DAILY · ${today()}` : `CHAPTER ${chapters.indexOf(item) + 1}`} · ${players === 2 ? 'PASS & PLAY' : mode === 'anchor' ? 'ANCHOR LAB' : 'DETECTIVE'}</p>
    <h1>${escape(item.title)}</h1>
    <div class="card rule-card"><p>${escape(item.micro_rule)}</p></div>
    <p class="contrast" lang="fr">${escape(item.contrast_example)}</p>
    <p class="subtitle" lang="fr">${escape(item.culture_note)}</p>
    <div class="anchor-slots" aria-label="Anchor sentence">${item.anchor_chunks.map((chunk, index) =>
      action('role', escape(chunk.text), `role-slot role-${index}`, `data-index="${index}" lang="fr"`)).join('')}</div>
    <p class="role-info" id="role-info">Tap a coloured chunk to discover its role.</p>
    <small>${mode === 'anchor' ? 'Rebuild → 4 mutations → 3 messages → boss recall.' : 'Three detective passes. Each has 2 valid messages and 1 sabotage.'} Start hides the anchor.</small>
  </section>`, action('start', players === 2 ? 'Start · Player 1' : 'Start', 'primary'))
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
function beginTurn() {
  Object.assign(session, { step: 0, correct: 0, peeks: 0, streak: 0, tags: {}, steps: stepsFor() })
  screen = 'play'
  setupRound()
}
function setupRound() {
  hidePeek()
  lastRuleTag = null
  const step = session.steps[session.step]
  round = { complete: false, firstTry: true, feedback: '', chosen: [], locating: false }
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
function ruleTagForSlot(index) {
  const tags = {
    time_frames: ['past', 'past', 'future', 'future'],
    phonics_liaison: ['subject', 'agreement', 'liaison', 'agreement'],
    avoir_vs_etre_states: ['avoir', 'avoir', 'subject', 'etre'],
    negation_sandwich: ['negative', 'past', 'pronoun', 'pronoun'],
    questions: ['question', 'elision', 'subject', 'question'],
    preferences_reasons: ['preference', 'preference', 'reason', 'reason'],
    comparisons: ['subject', 'place', 'comparison', 'comparison'],
    pronoun_order: ['order', 'helper', 'adverb', 'helper'],
  }
  return tags[chapter.id][index]
}
function miss(tag, text = '') {
  round.firstTry = false
  session.streak = 0
  session.tags[tag] = false
  lastRuleTag = tag
  round.feedback = `${text ? `${text} ` : ''}${chapter.rule_clauses[tag]}`
  sound('error')
  announce(round.feedback)
}
function complete(tag) {
  round.complete = true
  if (round.firstTry) {
    session.correct++
    session.streak++
  }
  if (!(tag in session.tags)) session.tags[tag] = round.firstTry
  round.feedback = round.firstTry ? `Locked in. Streak ${session.streak}!` : 'Recovered. This pattern will return in review.'
  sound('lock')
  announce(round.feedback)
}
function renderPlay() {
  const step = session.steps[session.step]
  const title = { lock: 'Anchor lock-in', mutate: 'Pattern mutator', detective: 'Busted! Detective', boss: 'Boss recall' }[step.type]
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
  const footer = round.complete ? action('next', session.step === 8 ? 'Finish' : 'Next', 'primary')
    : step.type === 'detective' ? round.locating ? action('locate-hint', 'Tap the broken chunk above', '', 'disabled')
      : action('valid', 'VALID', 'primary') + action('busted', 'BUSTED', 'danger')
      : action('check', 'Check', 'primary')
  paint(`<section class="screen gameplay" data-step="${session.step}" data-type="${step.type}">
    <div class="round-top"><h2>${title}</h2><small>${session.players === 2 ? `P${session.turn} · ` : ''}${session.step + 1}/9</small></div>
    <div class="progress" aria-label="Step ${session.step + 1} of 9">${session.steps.map((_, index) => `<span class="${index < session.step ? 'done' : index === session.step ? 'current' : ''}"></span>`).join('')}</div>
    ${body}
    <p class="feedback ${round.complete ? 'success' : ''}" role="status">${escape(round.feedback || 'Accuracy first. Anchor peeks cost bonus stars.')}</p>
  </section>`, footer)
}
function check() {
  const step = session.steps[session.step]
  if (step.type === 'lock' || step.type === 'boss') {
    const wrongIndex = chapter.anchor_chunks.findIndex((_, index) => round.chosen[index] !== index)
    if (wrongIndex < 0) complete(ruleTagForSlot(0))
    else miss(ruleTagForSlot(wrongIndex), round.chosen.length < chapter.anchor_chunks.length ? 'Place all four chunks.' : 'Check this part of the sentence.')
  } else {
    const wrongIndex = step.mutation.answers.findIndex((answer, index) => step.mutation.options[index][round.values[index]] !== answer)
    if (wrongIndex < 0) complete(step.mutation.rule_tag)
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
  } else complete(card.rule_tag)
  renderPlay()
}
function reviewResult(result) {
  for (const [tag, correct] of Object.entries(result.tags)) {
    const key = `${chapter.id}:${tag}`
    const previous = progress.queue[key]
    const oldBox = Number.isInteger(previous?.box) ? previous.box : 0
    const box = correct ? Math.min(3, Math.max(1, oldBox + 1)) : 1
    const next = new Date(`${today()}T12:00:00`)
    next.setDate(next.getDate() + (correct ? [0, 1, 3, 7][box] : 0))
    progress.queue[key] = { chapter_id: chapter.id, rule_tag: tag, box,
      due: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}` }
  }
}
function finishTurn() {
  const result = {
    player: session.turn, correct: session.correct, accuracy: Math.round(session.correct / 9 * 100),
    peeks: session.peeks, stars: Math.max(0, 3 - Math.ceil((9 - session.correct) / 3) - session.peeks),
    tags: { ...session.tags },
  }
  session.results.push(result)
  if (session.players === 2 && session.turn === 1) {
    screen = 'handoff'
    focusAfterRender = true
    paint(`<section class="screen handoff"><p class="eyebrow">PASS THE PHONE</p><div class="result-mark" aria-hidden="true">⇄</div>
      <h1>Player 2, your turn</h1><div class="card"><p>Same chapter. Same seed. Fresh start.</p></div>
      <p class="subtitle">Player 1's score stays hidden. No peeking at each other's rounds.</p>
    </section>`, action('second-turn', 'Ready · Player 2', 'primary'))
    return
  }
  if (!progress.completed.includes(chapter.id)) progress.completed.push(chapter.id)
  progress.stars += session.results.reduce((sum, item) => sum + item.stars, 0)
  const combined = { tags: {} }
  for (const item of session.results) {
    for (const [tag, correct] of Object.entries(item.tags)) combined.tags[tag] = (combined.tags[tag] ?? true) && correct
  }
  reviewResult(combined)
  if (session.daily) {
    const history = Array.isArray(progress.daily[session.seed]) ? progress.daily[session.seed] : []
    progress.daily[session.seed] = [...history, { chapter_id: chapter.id, mode: session.mode,
      results: session.results.map(({ tags: _tags, ...item }) => item) }].slice(-20)
  }
  persist()
  screen = 'results'
  sound('victory')
  focusAfterRender = true
  renderResults()
}
function renderResults() {
  const results = session.results
  const first = results[0]
  let outcome = 'An anchor made stronger.'
  if (results.length === 2) {
    const second = results[1]
    const difference = first.correct - second.correct || second.peeks - first.peeks
    outcome = difference === 0 ? 'A shared victory — it is a tie!' : `Player ${difference > 0 ? 1 : 2} wins!`
  }
  paint(`<section class="screen results">
    <p class="eyebrow">NINE STEPS · COMPLETE</p><h1>${escape(outcome)}</h1>
    <div class="play-space"><div class="result-mark" aria-hidden="true">✳</div>
    ${results.map((item) => `<div class="card"><h2>${results.length === 2 ? `Player ${item.player}` : escape(chapter.title)}</h2>
      <div class="stats"><div><strong>${item.accuracy}%</strong><small>first-try accuracy</small></div><div><strong>${item.peeks}</strong><small>anchor peeks</small></div><div><strong>${item.stars}</strong><small>stars earned</small></div></div></div>`).join('')}
    <p class="subtitle">Patterns join your three-box review queue. Mistakes return today; successful patterns return in 1, 3, or 7 days.</p>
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
      <p>Anchor peeks last two seconds and cost one bonus star. Scores count first-try decisions, not speed.</p>
      <p>Choose Busted! for three shuffled passes of the same three messages. Toggle 2 players for equal-seed turns in either mode.</p>`)
    return
  }
  openDrawer(`<h2 id="drawer-title">${escape(chapter.title)} · Rule</h2>
    ${Object.entries(chapter.rule_clauses).map(([tag, text]) => `<p class="rule-clause ${lastRuleTag === tag ? 'highlight' : ''}">${escape(text)}</p>`).join('')}
    <h3>Francophone connection</h3><p lang="fr">${escape(chapter.culture_note)}</p><small>${escape(chapter.bc_strand)}</small>`)
}
function openProgress() {
  resetArmed = false
  const items = Object.entries(progress.queue).filter(([, item]) =>
    item && chapters.some((chapterItem) => chapterItem.id === item.chapter_id) && [1, 2, 3].includes(item.box))
  openDrawer(`<h2 id="drawer-title">Your pattern garden</h2>
    <p>${progress.completed.length}/8 chapters · ${progress.stars} stars · ${Object.keys(progress.daily).length} daily seeds</p>
    <p class="subtitle">Box 1: 1 day · Box 2: 3 days · Box 3: 7 days. A mistake returns to Box 1, due today.</p>
    <div class="review-list">${items.length ? items.map(([, item]) => action('review',
      `${escape(chapters.find((chapterItem) => chapterItem.id === item.chapter_id).title)} · ${escape(item.rule_tag)}<br><small>Box ${item.box} · ${item.due <= today() ? 'Due now' : `Due ${escape(item.due)}`}</small>`,
      '', `data-id="${item.chapter_id}"`)).join('') : '<p>No patterns yet. Finish a chapter to plant some.</p>'}</div>
    ${Object.entries(progress.daily).slice(-7).map(([date, history]) => `<small>Daily ${escape(date)} · ${Array.isArray(history) ? history.length : 0} session(s)</small>`).join('')}
    ${action('reset', 'Reset Progress', 'danger')}<p id="reset-note" class="subtitle"></p>`)
}
function peek() {
  if (screen !== 'play' || round.complete || !$('#peek').hidden) return
  session.peeks++
  $('#peek').textContent = chapter.anchor_chunks.map((chunk) => chunk.text).join(' ')
  $('#peek').setAttribute('lang', 'fr')
  $('#peek').hidden = false
  announce(`Anchor peek ${session.peeks}. One bonus star spent.`)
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
  if (name === 'players') { players = players === 1 ? 2 : 1; return renderHome() }
  if (name === 'chapter' || name === 'review') {
    $('#drawer').close()
    return entry(chapters.find((item) => item.id === button.dataset.id))
  }
  if (name === 'daily') return entry(chapters[hash(today()) % chapters.length], true)
  if (name === 'role') {
    $('#role-info').textContent = chapter.anchor_chunks[index].role
    return sound('tap')
  }
  if (name === 'start') {
    Object.assign(session, { turn: 1, results: [] })
    return beginTurn()
  }
  if (name === 'second-turn') { session.turn = 2; return beginTurn() }
  if (name === 'progress') return openProgress()
  if (name === 'reset') {
    if (!resetArmed) {
      resetArmed = true
      button.textContent = 'Confirm Reset Progress'
      $('#reset-note').textContent = 'This removes chapters, stars, daily history, and every review box. Close this drawer to cancel.'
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
    if (index === card.broken_index) { round.locating = false; complete(card.rule_tag) }
    else miss(card.rule_tag, 'That chunk is not sabotaged.')
    renderPlay()
  }
  if (name === 'next') {
    if (session.step === session.steps.length - 1) finishTurn()
    else { session.step++; setupRound() }
  }
})
async function boot() {
  try {
    const response = await fetch('./puzzles.json')
    if (!response.ok) throw new Error('Puzzles unavailable')
    chapters = await response.json()
    home()
  } catch {
    paint('<section class="loading"><h1>Let’s reconnect</h1><p>The first visit needs a connection to save your French chapters.</p></section>',
      action('reload', 'Try again', 'primary'))
    $('#thumb-zone').addEventListener('click', () => location.reload(), { once: true })
    return
  }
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
