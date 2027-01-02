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
const announce = (message) => { document.querySelector('#announcement').textContent = message }
const audio = createAudio({ announce, isSoundEnabled: () => false })
let chapters = []
let cards = []
let active = 0
let observer

function setActive(index) {
  if (index !== active) audio.stopSpeech()
  active = index
  document.querySelector('#position').textContent = `${index + 1} / ${cards.length + 1}`
  previous.disabled = index === 0
  next.disabled = index === cards.length
}

function move(index) {
  const card = feed.children[index]
  if (!card) return
  setActive(index)
  card.scrollIntoView({ block: 'start', behavior: 'instant' })
  card.focus({ preventScroll: true })
}

function studyCard(card, index) {
  return `<h2 lang="fr">${escape(card.french)}</h2>
    ${card.context ? `<p class="context" lang="fr">${escape(card.context)}</p>` : ''}
    ${card.rule ? `<div class="rule">${explanationMarkup(card.rule)}
      <button type="button" data-action="read-explanation">Read explanation</button></div>` : ''}
    <div id="back-${index}" class="back" hidden>
      <p>${escape(card.meaning)}</p>
    </div>
    <div class="card-actions">
      <button type="button" data-action="flip" aria-expanded="false" aria-controls="back-${index}">Flip for meaning</button>
      <button type="button" data-action="listen">Listen</button>
    </div>`
}

function practiceCard(card, index) {
  const { before, after } = card.sentence
  return `<h2>One tiny try. Or just read.</h2>
    <p class="prompt" lang="fr">${escape(before)}<strong class="answer-slot">___</strong>${escape(after)}</p>
    <form>
      <label for="answer-${index}">Remember the missing French word or phrase</label>
      <input id="answer-${index}" name="answer" autocomplete="off" autocapitalize="none" spellcheck="false" />
      <button type="submit">Check word</button>
    </form>
    <details ${card.kind === 'Try with support' ? 'open' : ''}>
      <summary>Word choices</summary>
      <div class="choices">${card.choices.map((word) => `<button type="button" data-action="choose" data-word="${escape(word)}" lang="fr">${escape(word)}</button>`).join('')}</div>
    </details>
    <div class="feedback" role="status"></div>
    <div class="model" hidden><div class="rule">${explanationMarkup(card.sentence.why)}</div></div>
    <div class="card-actions">
      <button type="button" data-action="reveal">Show model</button>
      <button type="button" data-action="retry" hidden>Try again</button>
      <button type="button" data-action="listen" hidden>Listen</button>
    </div>`
}

function render() {
  audio.stopSpeech()
  observer?.disconnect()
  cards = [
    ...createCards(topic.value ? chapters.filter((chapter) => chapter.id === topic.value) : chapters),
    ...createTopicCards(topic.value ? topics.filter((entry) => entry.id === topic.value) : topics),
  ]
  feed.innerHTML = cards.map((card, index) => `<article tabindex="-1" data-index="${index}" aria-label="${escape(card.kind)}: ${escape(card.chapter.title)}">
    <div class="card-body">
      <p class="eyebrow">${escape(card.kind)} · ${escape(card.chapter.title)}</p>
      ${index === 0 || card.kind === 'Sentence' ? `<div class="goal">${explanationMarkup(card.chapter.learning_goal)}</div>` : ''}
      ${card.sentence ? practiceCard(card, index) : studyCard(card, index)}
      <p class="speech-note" hidden></p>
    </div>
  </article>`).join('') + `<article tabindex="-1" data-index="${cards.length}" aria-label="A good place to pause">
    <div class="card-body end"><p class="eyebrow">A good place to pause</p><h2>That’s enough for now.</h2>
    <p>Scrolling is a way to meet the French, not a test of learning. Come back to a sentence whenever you like.</p>
    <button type="button" data-action="restart">Read again</button><a href="../petit-ancrage/">Want to rebuild a sentence?</a></div>
  </article>`
  feed.scrollTop = 0
  setActive(0)
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < .6) continue
      const card = entry.target.getBoundingClientRect()
      const viewport = feed.getBoundingClientRect()
      const visible = Math.min(card.bottom, viewport.bottom) - Math.max(card.top, viewport.top)
      if (visible >= card.height * .6) setActive(Number(entry.target.dataset.index))
    }
  }, { root: feed, threshold: .6 })
  for (const card of feed.children) observer.observe(card)
}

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
  const card = cards[Number(article.dataset.index)]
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
  const card = cards[Number(article.dataset.index)]
  const action = button.dataset.action
  if (action === 'restart') { render(); feed.children[0].focus(); return }
  if (action === 'flip') {
    audio.stopSpeech()
    const back = article.querySelector('.back')
    back.hidden = !back.hidden
    button.setAttribute('aria-expanded', String(!back.hidden))
    button.textContent = back.hidden ? 'Flip for meaning' : 'Flip to French'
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
topic.addEventListener('change', render)
feed.addEventListener('keydown', (event) => {
  if (event.target !== feed && event.target.tagName !== 'ARTICLE') return
  if (['ArrowDown', 'ArrowRight', 'PageDown', 'ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) {
    event.preventDefault()
    move(active + (['ArrowDown', 'ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1))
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
    topic.value = chapters[0].id
    topic.disabled = false
    render()
  } catch (error) {
    offline.textContent = `Could not load the French feed: ${error.message} Reconnect and reload to retry.`
    previous.disabled = true
    next.disabled = true
    return
  }
  try { await saveOffline() } catch (error) {
    offline.textContent = `Offline saving unavailable: ${error.message} You can still read online.`
  }
}
void start()
