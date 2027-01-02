import { families, validateFamilies, shuffle } from './content.js'
import { escape, explanationMarkup } from '../petit-ancrage/dom.js'
import { createAudio } from '../petit-ancrage/audio.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const menu = document.querySelector('#menu')
const announce = (text) => { document.querySelector('#announcement').textContent = text }
const audio = createAudio({ announce, isSoundEnabled: () => false })
const modes = ['meaning', 'pairs', 'recall', 'context']
const names = { meaning: 'Meaning hunt', pairs: 'Pair garden', recall: 'Word recall', context: 'Use it in a sentence' }
let phase = 'home'
let group = families[0]
let round = 0
let studyIndex = 0
let order = []
let options = []
let left = []
let right = []
let picked = []
let matched = new Set()
let feedback = ''
let solved = false
let returning = false
let queue = []
let missed = new Set()
let shown = false

const button = (action, label, attrs = '') => `<button data-action="${action}" ${attrs}>${label}</button>`
const sentence = (context) => context.before + group.words[context.index].fr + context.after
const wordAt = () => group.words[order[round]]
const explanation = (text) => explanationMarkup(text)
const speak = (text) => button('speak', '♪', `data-text="${escape(text)}" aria-label="Hear ${escape(text)}"`)

function prepareRound() {
  feedback = ''
  solved = false
  shown = false
  picked = []
  matched = new Set()
  if (phase === 'meaning') {
    const target = order[round]
    options = shuffle([target, ...shuffle(order.filter((index) => index !== target)).slice(0, 2)])
  }
  if (phase === 'context') {
    const target = group.contexts[round].index
    options = shuffle([target, ...shuffle(order.filter((index) => index !== target)).slice(0, 2)])
  }
  if (phase === 'pairs') {
    const batch = order.slice(round * 3, round * 3 + 3)
    left = shuffle(batch)
    right = shuffle(batch)
  }
}

function start(mode) {
  phase = mode
  returning = false
  round = 0
  order = shuffle(group.words.map((_, index) => index))
  queue = [...order]
  missed = new Set()
  prepareRound()
  render()
}

function render(focus = true) {
  audio.stopSpeech()
  actions.innerHTML = ''
  let html = ''
  if (phase === 'home') {
    html = `<h1>Grow your French words</h1><p>Choose a family. Study, play and recall at your own pace.</p>
      <div class="families">${families.map((item, index) => button('family',
        `<strong>${escape(item.title)}</strong><small>${item.words.length} words</small>`, `data-index="${index}"`)).join('')}</div>`
  } else if (phase === 'study') {
    const word = group.words[studyIndex]
    const context = group.contexts.find((item) => item.index === studyIndex)
    html = `<h1>${escape(group.title)}</h1><p>${escape(group.goal)}</p>
      <article class="card"><p>Word ${studyIndex + 1} of ${group.words.length}</p>
      <p class="word" lang="fr">${escape(word.fr)} ${speak(word.fr)}</p><p>${escape(word.en)}</p></article>
      ${context ? `<div class="model"><p lang="fr">${escape(sentence(context))} ${speak(sentence(context))}</p>
        <p>${escape(context.meaning)}</p></div>` : ''}
      ${explanation(group.note)}
      <details><summary>Family model & curriculum</summary>
        <p lang="fr">${escape(sentence(group.contexts[0]))} ${speak(sentence(group.contexts[0]))}</p>
        <p>${escape(group.contexts[0].meaning)}</p><p>${escape(group.standards)}</p></details>`
    actions.innerHTML = button('previous-word', '←', `aria-label="Previous word" ${studyIndex === 0 ? 'disabled' : ''}`) +
      button('next-word', '→', `aria-label="Next word" ${studyIndex === group.words.length - 1 ? 'disabled' : ''}`) +
      button(returning ? 'return' : 'games', returning ? 'Try again' : 'Play', 'class="primary"')
  } else if (phase === 'games') {
    html = `<h1>Choose your practice</h1><p>${escape(group.title)} · Start with meanings, or choose any game.</p>
      <div class="choices">${modes.map((mode) => button('mode', names[mode], `data-mode="${mode}"`)).join('')}</div>`
    actions.innerHTML = button('study', 'Study words')
  } else if (phase === 'result') {
    html = `<h1>Practice explored</h1><p>You connected words to meanings and used them in sentences. Revisit any game or try a different family.</p>
      ${explanation('This is practice, not a measure of lasting memory. Nothing about your answers is saved.')}`
    actions.innerHTML = button('games', 'Play again', 'class="primary"') + button('home', 'New family')
  } else {
    const total = phase === 'context' ? group.contexts.length : phase === 'pairs' ? Math.ceil(order.length / 3) : order.length
    html = `<h1>${names[phase]}</h1><p>${escape(group.title)} · ${phase === 'recall' ? `${queue.length} to go` : `${round + 1} of ${total}`}</p>`
    if (phase === 'recall') {
      const target = group.words[queue[0]]
      html += explanation('Say the French word, then check. Include the article if you studied one.') +
        `<p class="word">${escape(target.en)}</p>
        <div id="feedback" role="status">${shown ? `<p class="word answer"><span lang="fr">${escape(target.fr)}</span> ${speak(target.fr)}</p>` : ''}</div>`
      actions.innerHTML = button('games', 'Games') + (shown
        ? button('missed', 'Not yet') + button('knew', 'Got it', 'class="primary"')
        : button('show', 'Show French', 'class="primary"'))
    } else if (phase === 'meaning') {
      html += `${explanation('Connect the French word to its English meaning. Choose a meaning; you can retry or review.') }
        <p class="word" lang="fr">${escape(wordAt().fr)}</p>
        <div class="choices">${options.map((index) => button('meaning', escape(group.words[index].en),
          `data-index="${index}" ${solved ? 'disabled' : ''}`)).join('')}</div>`
    } else if (phase === 'pairs') {
      html += `${explanation('Choose one French word and its English meaning. Match every pair; wrong pairs stay available to retry.')}
        <div class="pairs">${['fr', 'en'].map((language, side) => `<section aria-label="${side ? 'English meanings' : 'French words'}">
        ${(side ? right : left).map((index) => button('pair', `${escape(group.words[index][language])}${matched.has(index) ? ' ✓' : ''}`,
          `data-index="${index}" data-side="${side}" ${side ? '' : 'lang="fr"'}
          aria-pressed="${picked.some((pick) => pick.side === side && pick.index === index)}"
          ${matched.has(index) ? 'disabled' : ''}`)).join('')}</section>`).join('')}</div>`
    } else {
      const context = group.contexts[round]
      html += `${explanation('Choose the French that completes the sentence.')}
        <p class="word">${escape(context.meaning)}</p>
        <p lang="fr">${escape(context.before)}<strong>___</strong>${escape(context.after)}</p>
        <div class="choices">${options.map((index) => button('complete', escape(group.words[index].fr),
          `data-index="${index}" lang="fr" ${solved ? 'disabled' : ''}`)).join('')}</div>`
    }
    if (phase !== 'recall') {
      html += `<div id="feedback" ${feedback ? 'class="feedback"' : ''} role="status">${explanation(feedback)}</div>`
      if (solved && phase !== 'pairs') {
        const text = phase === 'context' ? sentence(group.contexts[round]) : wordAt().fr
        html += `<p lang="fr">${escape(text)} ${speak(text)}</p>`
      }
      if (phase === 'pairs' && feedback && !solved) actions.innerHTML += button('clear-pair', 'Try another pair')
      actions.innerHTML += solved ? button('next', 'Continue', 'class="primary"') : button('review', 'Review model')
      actions.innerHTML += button('games', 'Games')
    }
  }
  view.innerHTML = html + '<p id="speech-note" role="status" hidden></p>'
  if (focus) { view.scrollTop = 0; view.focus() }
  if (feedback) view.querySelector('#feedback')?.scrollIntoView({ block: 'nearest' })
}

function advance() {
  const next = modes[modes.indexOf(phase) + 1]
  if (next) start(next)
  else { phase = 'result'; render() }
}

function answerRecall(known) {
  const index = queue.shift()
  if (!known) { missed.add(index); queue.push(index) }
  if (!queue.length) { advance(); return }
  shown = false
  render()
}

function checkContext(index) {
  if (solved) return
  const context = group.contexts[round]
  const target = group.words[context.index]
  solved = index === context.index
  feedback = solved ? `That fits: ${target.fr} (${target.en}). ${context.why}`
    : `Try again: ${group.words[index].fr} means ${group.words[index].en}. ${context.why}`
  render()
}

function checkMeaning(index) {
  if (solved) return
  const chosen = group.words[index]
  const target = wordAt()
  solved = index === order[round]
  feedback = solved ? `Connected: ${target.fr} (${target.en}).`
    : `Try again: ${chosen.fr} means ${chosen.en}; ${target.fr} means ${target.en}.`
  render()
}

function checkPair(index, side) {
  if (matched.has(index) || picked.length === 2) return
  picked = picked.filter((pick) => pick.side !== side)
  picked.push({ index, side })
  feedback = ''
  if (picked.length === 2) {
    const french = picked.find((pick) => pick.side === 0).index
    const english = picked.find((pick) => pick.side === 1).index
    if (french === english) {
      matched.add(french)
      feedback = `Matched: ${group.words[french].fr} (${group.words[french].en}).`
      picked = []
      solved = matched.size === left.length
      if (solved) feedback += ' All pairs in this group are connected.'
    } else {
      feedback = `Try again: ${group.words[french].fr} means ${group.words[french].en}, not ${group.words[english].en}.`
    }
  }
  render()
}

document.addEventListener('click', (event) => {
  const control = event.target.closest('[data-action]')
  if (!control || control.disabled) return
  const action = control.dataset.action
  if (action === 'speak') { audio.listen(control.dataset.text); return }
  if (action === 'menu') { audio.stopSpeech(); menu.showModal(); return }
  if (action === 'close-menu') { menu.close(); return }
  if (action === 'family') {
    group = families[Number(control.dataset.index)]
    phase = 'study'
    studyIndex = 0
    returning = false
  } else if (action === 'home') { phase = 'home'; returning = false }
  else if (action === 'games') { phase = 'games'; returning = false }
  else if (action === 'study') { phase = 'study'; studyIndex = 0; returning = false }
  else if (action === 'next-word') studyIndex++
  else if (action === 'previous-word') studyIndex--
  else if (action === 'mode') { start(control.dataset.mode); return }
  else if (action === 'meaning') { checkMeaning(Number(control.dataset.index)); return }
  else if (action === 'pair') { checkPair(Number(control.dataset.index), Number(control.dataset.side)); return }
  else if (action === 'complete') { checkContext(Number(control.dataset.index)); return }
  else if (action === 'knew' || action === 'missed') { answerRecall(action === 'knew'); return }
  else if (action === 'show') {
    shown = true
    render(false)
    actions.querySelector('[data-action="knew"]').focus()
    return
  }
  else if (action === 'clear-pair') { picked = []; feedback = '' }
  else if (action === 'review') {
    view.dataset.returnPhase = phase
    studyIndex = phase === 'context' ? group.contexts[round].index : phase === 'pairs' ? left.find((index) => !matched.has(index)) : order[round]
    phase = 'study'
    returning = true
  } else if (action === 'return') {
    phase = view.dataset.returnPhase
    returning = false
    feedback = ''
    picked = []
  } else if (action === 'next' && solved) {
    round++
    const total = phase === 'context' ? group.contexts.length : phase === 'pairs' ? Math.ceil(order.length / 3) : order.length
    if (round === total) { advance(); return }
    prepareRound()
  }
  render()
})

menu.addEventListener('close', () => audio.stopSpeech())
menu.addEventListener('cancel', () => audio.stopSpeech())
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.stopSpeech() })
window.addEventListener('pagehide', () => audio.stopSpeech())

async function saveOffline() {
  if (!('serviceWorker' in navigator)) throw new Error('Service workers are unavailable.')
  const registration = await navigator.serviceWorker.register('./sw.js')
  const worker = registration.installing || registration.waiting || registration.active
  if (!worker) throw new Error('No offline worker was provided.')
  if (worker.state !== 'activated') {
    await new Promise((resolve, reject) => {
      const finish = (error) => {
        clearTimeout(timer)
        worker.removeEventListener('statechange', changed)
        if (error) reject(error)
        else resolve()
      }
      const changed = () => {
        if (worker.state === 'activated') finish()
        if (worker.state === 'redundant') finish(new Error('Offline saving failed.'))
      }
      const timer = setTimeout(() => finish(new Error('Offline saving timed out. Reload online to retry.')), 15000)
      worker.addEventListener('statechange', changed)
      changed()
    })
  }
  document.querySelector('#offline-status').textContent = 'Saved for offline · Listening needs an on-device French voice.'
}

try {
  validateFamilies(families)
  render(false)
  saveOffline().catch((error) => {
    console.error('Word Garden offline saving failed', error)
    document.querySelector('#offline-status').textContent = `Offline saving unavailable: ${error.message} You can still practise online.`
    announce(document.querySelector('#offline-status').textContent)
  })
} catch (error) {
  console.error('Word Garden content failed', error)
  view.textContent = `Could not load Word Garden: ${error.message}`
  announce(view.textContent)
}
