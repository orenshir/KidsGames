import { validateChapters } from '../petit-ancrage/content.js'
import { createAudio } from '../petit-ancrage/audio.js'
import { escape, explanationMarkup, explanationSpeech } from '../petit-ancrage/dom.js'
import { createCards, createTopicCards } from './content.js'
import { topics, validateTopics } from './topics.js'

const feed = document.querySelector('#feed')
const topic = document.querySelector('#topic')
const offline = document.querySelector('#offline')
const previous = document.querySelector('#previous')
const next = document.querySelector('#next')
const nextTopic = document.querySelector('#next-topic')
const announce = (message) => { document.querySelector('#announcement').textContent = message }
let speechNote = null
const audio = createAudio({
  announce: (message) => {
    announce(message)
    if (speechNote?.textContent === message && !speechNote.hidden) {
      speechNote.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  },
  isSoundEnabled: () => false,
})
let chapters = []
let groups = []
let cards = []
let active = 0
let renderedEnd = 0
const cardAt = (index) => cards[index % cards.length]
const articleAt = (index) => feed.querySelector(`article[data-index="${index}"]`)

const icons = {
  flip: '<path d="M4 8h13l-4-4M20 16H7l4 4"/>',
  listen: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  check: '<path d="M4 13l5 5L20 6"/>',
  reveal: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  retry: '<path d="M20 12a8 8 0 11-2.5-5.8M20 3v5h-5"/>',
}
const iconButton = (name, label, attributes) => `<button class="icon" aria-label="${label}" title="${label}" ${attributes}>
  <svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg></button>`
const textButton = (name, label, attributes, reservedLabel = '') => `<button class="text-action" type="button" ${attributes}>
  <svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg><span>${label}</span>${reservedLabel ? `<span class="label-reserve" aria-hidden="true">${reservedLabel}</span>` : ''}</button>`

function setActive(index) {
  if (index !== active) audio.stopSpeech()
  active = index
  updateWindow()
  const card = cardAt(index)
  topic.value = card.chapter.id
  document.querySelector('#position').textContent = `${card.step + 1} / ${card.steps}`
  previous.disabled = index === 0
  next.disabled = false
  nextTopic.disabled = false
}

function move(index) {
  if (index < 0) return
  setActive(index)
  const card = articleAt(index)
  card.scrollIntoView({ block: 'start', behavior: 'instant' })
  card.focus({ preventScroll: true })
}

function studyCard(card, index) {
  return `<h2 lang="fr">${escape(card.french)}</h2>
    ${card.context ? `<p class="context" lang="fr">${escape(card.context)}</p>` : ''}
    <div class="study-actions">
      ${textButton('listen', 'Listen to French', 'data-action="listen"')}
      ${textButton('flip', 'Flip for meaning', `data-action="flip" aria-expanded="false" aria-controls="back-${index}"`, 'Flip for meaning')}
    </div>
    <div id="back-${index}" class="back" hidden>
      <p>${escape(card.meaning)}</p>
    </div>
    ${card.rule ? `<div class="rule">${explanationMarkup(card.rule)}</div>
      ${textButton('listen', 'Read explanation', 'data-action="read-explanation"')}` : ''}`
}

function practiceCard(card, index) {
  const { before, after } = card.sentence
  return `<p class="prompt" lang="fr">${escape(before)}<strong class="answer-slot">___</strong>${escape(after)}</p>
    <form>
      <label class="sr-only" for="answer-${index}">Remember the missing French word or phrase</label>
      <input id="answer-${index}" name="answer" placeholder="Missing word" autocomplete="off" autocapitalize="none" spellcheck="false" />
      ${iconButton('check', 'Check word', 'type="submit"')}
    </form>
    <details ${card.kind === 'Try with support' ? 'open' : ''}>
      <summary>Word choices</summary>
      <div class="choices">${card.choices.map((word) => `<button type="button" data-action="choose" data-word="${escape(word)}" lang="fr">${escape(word)}</button>`).join('')}</div>
    </details>
    <div class="feedback" role="status"></div>
    <div class="model" hidden><div class="rule">${explanationMarkup(card.sentence.why)}</div></div>
    <div class="card-actions">
      ${iconButton('reveal', 'Show model', 'type="button" data-action="reveal"')}
      ${iconButton('retry', 'Try again', 'type="button" data-action="retry" hidden')}
      ${iconButton('listen', 'Listen', 'type="button" data-action="listen" hidden')}
    </div>`
}

function cardMarkup(card, index) {
  return `<article tabindex="-1" data-index="${index}" aria-label="${escape(card.kind)}: ${escape(card.chapter.title)}">
    <div class="card-body">
      <p class="eyebrow">${escape(card.kind)} · ${escape(card.chapter.title)}</p>
      ${card.step === 0 || card.kind === 'Sentence' ? `<div class="goal">${explanationMarkup(card.chapter.learning_goal)}</div>` : ''}
      ${card.sentence ? practiceCard(card, index) : studyCard(card, index)}
      <p class="speech-note" hidden></p>
      <a class="skip-toolbar" href="#menu-button">Skip to toolbar</a>
    </div>
  </article>`
}

function updateWindow() {
  const card = cardAt(active)
  const groupStart = active - card.step
  const start = groupStart > 0 ? groupStart - cardAt(groupStart - 1).steps : 0
  let end = groupStart + card.steps
  if (end - active < 5 || renderedEnd > end) end += cardAt(end).steps

  const anchor = articleAt(active)
  const top = anchor?.getBoundingClientRect().top
  const focused = document.activeElement
  const hadFocus = feed.contains(focused)
  while (feed.firstElementChild && Number(feed.firstElementChild.dataset.index) < start) feed.firstElementChild.remove()
  while (feed.lastElementChild && Number(feed.lastElementChild.dataset.index) >= end) feed.lastElementChild.remove()
  const markup = (from, to) => Array.from({ length: to - from }, (_, offset) =>
    cardMarkup(cardAt(from + offset), from + offset)).join('')
  const first = feed.firstElementChild ? Number(feed.firstElementChild.dataset.index) : end
  feed.insertAdjacentHTML('afterbegin', markup(start, first))
  const last = Number(feed.lastElementChild.dataset.index) + 1
  feed.insertAdjacentHTML('beforeend', markup(last, end))
  renderedEnd = end

  // Keep the visible content steady when offscreen topics are added or removed.
  if (anchor?.isConnected) feed.scrollTop += anchor.getBoundingClientRect().top - top
  if (hadFocus && !focused.isConnected) articleAt(active).focus({ preventScroll: true })
}

function render() {
  audio.stopSpeech()
  const start = groups.findIndex((group) => group[0].chapter.id === topic.value)
  cards = [...groups.slice(start), ...groups.slice(0, start)].flatMap((group) =>
    group.map((card, step) => ({ ...card, step, steps: group.length })))
  renderedEnd = 0
  active = 0
  feed.innerHTML = ''
  setActive(0)
  feed.scrollTop = 0
}

function skipTopic() {
  const card = cardAt(active)
  move(active + card.steps - card.step)
}

feed.addEventListener('scroll', () => {
  const card = Array.from(feed.children).findLast((entry) => entry.offsetTop <= feed.scrollTop + 1)
  if (card && Number(card.dataset.index) !== active) setActive(Number(card.dataset.index))
}, { passive: true })

function answers(card) {
  const value = card.sentence.valid_choice
  return Array.isArray(value) ? value : [value]
}

function showModel(article, word) {
  audio.stopSpeech()
  article.querySelector('.answer-slot').textContent = word
  article.querySelector('.model').hidden = false
  article.querySelector('[data-action="listen"]').hidden = false
  article.querySelector('[data-action="retry"]').hidden = false
  article.querySelector('[data-action="reveal"]').hidden = true
  article.querySelector('form').hidden = true
  article.querySelector('details').hidden = true
  article.querySelector('[data-action="retry"]').focus()
}

function check(article, word) {
  const card = cardAt(Number(article.dataset.index))
  const normalize = (value) => value.trim().normalize('NFC').replace(/’/g, "'").toLocaleLowerCase('fr')
  const correct = answers(card).find((answer) => normalize(answer) === normalize(word))
  const feedback = article.querySelector('.feedback')
  if (correct) {
    showModel(article, correct)
    feedback.innerHTML = explanationMarkup('Yes — that fits.')
  } else {
    audio.stopSpeech()
    feedback.innerHTML = explanationMarkup(`${word.trim() ? 'Not quite.' : 'Enter a word or use Word choices.'} ${card.sentence.why} Retry as often as you like.`)
  }
}

feed.addEventListener('submit', (event) => {
  event.preventDefault()
  check(event.target.closest('article'), new FormData(event.target).get('answer'))
})

feed.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]')
  if (!button) return
  const article = button.closest('article')
  const card = cardAt(Number(article.dataset.index))
  const action = button.dataset.action
  if (action === 'flip') {
    audio.stopSpeech()
    const back = article.querySelector('.back')
    back.hidden = !back.hidden
    button.setAttribute('aria-expanded', String(!back.hidden))
    button.querySelector('span').textContent = back.hidden ? 'Flip for meaning' : 'Flip to French'
  }
  if (action === 'choose') check(article, button.dataset.word)
  if (action === 'reveal') {
    showModel(article, answers(card)[0])
    article.querySelector('.feedback').innerHTML = explanationMarkup('Here is a model. Read it, then try again whenever you want.')
  }
  if (action === 'retry') {
    audio.stopSpeech()
    article.querySelector('.answer-slot').textContent = '___'
    article.querySelector('.model').hidden = true
    article.querySelector('.feedback').textContent = ''
    article.querySelector('input').value = ''
    article.querySelector('form').hidden = false
    article.querySelector('details').hidden = false
    article.querySelector('details').open = card.kind === 'Try with support'
    article.querySelector('[data-action="listen"]').hidden = true
    button.hidden = true
    article.querySelector('[data-action="reveal"]').hidden = false
    article.querySelector('input').focus()
  }
  if (action === 'listen' || action === 'read-explanation') {
    const note = article.querySelector('.speech-note')
    const controls = button.closest('.study-actions, .card-actions') || button
    controls.insertAdjacentElement('beforebegin', note)
    speechNote = note
  }
  if (action === 'listen') {
    const text = card.sentence
      ? card.sentence.before + article.querySelector('.answer-slot').textContent + card.sentence.after
      : card.context || card.french
    audio.listen(text, article.querySelector('.speech-note'))
  }
  if (action === 'read-explanation') audio.listen(explanationSpeech(card.rule, card.rule_french), article.querySelector('.speech-note'), 'en')
})

previous.addEventListener('click', () => move(active - 1))
next.addEventListener('click', () => move(active + 1))
nextTopic.addEventListener('click', skipTopic)
const menu = document.querySelector('#menu')
document.querySelector('#menu-button').addEventListener('click', () => {
  audio.stopSpeech()
  menu.showModal()
})
topic.addEventListener('change', () => {
  render()
  menu.close()
})
feed.addEventListener('keydown', (event) => {
  if (event.target !== feed && event.target.tagName !== 'ARTICLE') return
  if (['ArrowRight', 'ArrowLeft'].includes(event.key)) {
    event.preventDefault()
    move(active + (event.key === 'ArrowRight' ? 1 : -1))
  }
})
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.stopSpeech() })
window.addEventListener('pagehide', audio.stopSpeech)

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
  offline.textContent = 'Saved for offline · Listening needs an on-device French voice.'
}

async function start() {
  try {
    const response = await fetch('../petit-ancrage/puzzles.json')
    if (!response.ok) throw new Error(`Chapter request failed (${response.status}).`)
    chapters = await response.json()
    validateChapters(chapters)
    validateTopics(topics)
    topic.insertAdjacentHTML('beforeend',
      `<optgroup label="Original grammar chapters">${chapters.map((chapter) => `<option value="${escape(chapter.id)}">${escape(chapter.title)}</option>`).join('')}</optgroup>
      <optgroup label="More B.C. Grades 6–8 topics">${topics.map((entry) => `<option value="${escape(entry.id)}">${escape(entry.title)}</option>`).join('')}</optgroup>`)
    groups = [
      ...chapters.map((chapter) => createCards([chapter])),
      ...topics.map((entry) => createTopicCards([entry])),
    ]
    topic.value = chapters[0].id
    topic.disabled = false
    render()
  } catch (error) {
    offline.textContent = `Could not load the French feed: ${error.message} Reconnect and reload to retry.`
    feed.innerHTML = `<p class="notice">${escape(offline.textContent)}</p>`
    announce(offline.textContent)
    previous.disabled = true
    next.disabled = true
    return
  }
  try { await saveOffline() } catch (error) {
    offline.textContent = `Offline saving unavailable: ${error.message} You can still read online.`
    const warning = document.querySelector('#offline-error')
    warning.textContent = offline.textContent
    warning.hidden = false
  }
}
void start()
