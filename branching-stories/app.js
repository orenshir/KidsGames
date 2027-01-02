import { stories, validateStory, wordPattern, normalize, unitKey, sentenceUnits } from './content.js'
import { escape, explanationMarkup } from '../petit-ancrage/dom.js'
import { createSpeechSettings } from '../petit-ancrage/speech-settings.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
let session = crypto.randomUUID()
let position = 0
let story = stories[0]
let utterance = null
let stopWaitingForVoice = null
const speechSettings = createSpeechSettings({ stopSpeech, announce: (message) => {
  document.querySelector('#announcement').textContent = message
} })
const MEMORY_KEY = 'french-paths-memory-v1'
const memory = { words: {}, units: {}, recalled: {} }
let memoryNote = ''
let revealed = new Set()
let screen = 'read'
let check = null
let resetPending = false
const ROUND_SIZE = 6
const FILLERS = new Set(['un', 'une', 'le', 'la', 'les', 'des', 'du', 'et', 'il', 'elle', 'léa', 'sam'])
const allSentences = stories.flatMap((item) => item.sentences)
const allUnits = new Map(allSentences.flatMap(sentenceUnits).map((unit) => [unitKey(unit), unit]))
const wordsIn = (sentences) => sentences.flatMap((sentence) => sentence.chunks.flatMap((part) => part.words))
const wordUnits = new Map(wordsIn(allSentences).map((unit) => [unitKey(unit), unit]))

function loadMemory() {
  try {
    const saved = JSON.parse(localStorage.getItem(MEMORY_KEY) || 'null')
    if (saved) {
      if (!['words', 'units', 'recalled'].every((key) =>
        saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key]))) throw new Error('Invalid memory bank')
      for (const kind of ['words', 'units']) {
        for (const [key, count] of Object.entries(saved[kind])) {
          if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid view count')
          if (kind === 'units' ? allUnits.has(key) : [...wordUnits.values()].some((unit) => normalize(unit.fr) === key)) {
            memory[kind][key] = count
          }
        }
      }
      for (const [key, value] of Object.entries(saved.recalled)) {
        if (value !== true) throw new Error('Invalid recall flag')
        if (allUnits.has(key)) memory.recalled[key] = true
      }
    }
  } catch {
    memoryNote = 'Memory saving unavailable or unreadable. Counts work for this session.'
  }
}
function saveMemory() {
  try { localStorage.setItem(MEMORY_KEY, JSON.stringify(memory)) }
  catch { memoryNote = 'Memory saving unavailable. Counts work for this session.' }
  document.querySelector('#memory-note').textContent = memoryNote
  document.querySelector('#memory-note').hidden = !memoryNote
}
function enterSentence() {
  screen = 'read'
  revealed = new Set()
  if (position >= 0 && position < story.sentences.length) {
    const sentence = story.sentences[position]
    for (const word of new Set((sentence.fr.match(wordPattern) || []).map(normalize))) {
      memory.words[word] = (memory.words[word] || 0) + 1
    }
    for (const key of new Set(sentenceUnits(sentence).map(unitKey))) {
      memory.units[key] = (memory.units[key] || 0) + 1
    }
    saveMemory()
  }
}
// English is rendered in place but invisible, so revealing it never moves the text.
function phraseMarkup(part, index) {
  const words = part.words.length > 1
    ? `<span class="phrase-words">${part.words.map((word) =>
      `<span><span lang="fr">${escape(word.fr)}</span> ${escape(word.en)}</span>`).join(' ')}</span>` : ''
  return `<button class="phrase" data-phrase="${index}" aria-expanded="${revealed.has(index)}">
    <span class="phrase-fr" lang="fr">${escape(part.fr)}</span>
    <span class="phrase-en">${escape(part.en)}</span>${words}</button>`
}
function updateReveals() {
  const sentence = story.sentences[position]
  for (const button of view.querySelectorAll('[data-phrase]')) {
    button.setAttribute('aria-expanded', String(revealed.has(Number(button.dataset.phrase))))
  }
  const all = revealed.size === sentence.chunks.length
  const toggle = actions.querySelector('[data-action="english"]')
  toggle.setAttribute('aria-pressed', String(all))
  toggle.setAttribute('aria-label', all ? 'Hide English' : 'Show English')
}
function memoryBank() {
  const words = Object.entries(memory.words).sort(([a], [b]) => a.localeCompare(b, 'fr'))
  return `<h1 tabindex="-1">Memory bank</h1>${explanationMarkup('Tap a word to test yourself. ✓ means you knew it first time, by your own check.')}
    <dl class="memory-words">${words.map(([word, count]) => {
      const matches = [...wordUnits.values()].filter((entry) => normalize(entry.fr) === word)
      const unit = matches.find((entry) => memory.units[unitKey(entry)]) || matches[0]
      const known = matches.some((entry) => memory.recalled[unitKey(entry)])
      return `<div><dt><button data-check="${escape(unitKey(unit))}" lang="fr">${escape(word)}</button></dt><dd>${known ? '<span aria-label="knew it">✓</span> · ' : ''}${count} ${count === 1 ? 'view' : 'views'}</dd></div>`
    }).join('')}</dl>
    ${resetPending ? '<p>Clear only Stories views and recall checks?</p><button data-action="confirm-reset">Confirm reset</button><button data-action="keep-memory">Keep memory</button>'
    : '<button data-action="reset-memory">Reset memory</button>'}`
}
function roundWords(sentences) {
  const keys = [...new Set(wordsIn(sentences).map(unitKey))].filter((key) =>
    memory.units[key] && !FILLERS.has(normalize(allUnits.get(key).fr)))
  return keys.sort((a, b) => Number(Boolean(memory.recalled[a])) - Number(Boolean(memory.recalled[b])))
    .slice(0, ROUND_SIZE)
}
function startCheck(keys) {
  if (!keys.length) return
  check = { keys, queue: [...keys], missed: new Set(), shown: false }
  screen = 'check'
  render()
}
function answerCheck(known) {
  const key = check.queue.shift()
  if (!known) {
    check.missed.add(key)
    check.queue.push(key)
    delete memory.recalled[key]
  } else if (!check.missed.has(key)) memory.recalled[key] = true
  check.shown = false
  saveMemory()
  render()
}
function checkMarkup() {
  if (!check.queue.length) {
    const first = check.keys.length - check.missed.size
    return `<h1 tabindex="-1">Round complete</h1><p>You knew ${first} of ${check.keys.length} first time.</p>
      ${explanationMarkup('This is your own check today, not a mastery score.')}`
  }
  const key = check.queue[0]
  const unit = allUnits.get(key)
  const context = allSentences.find((sentence) => sentenceUnits(sentence).some((part) => unitKey(part) === key))
  const words = [...context.fr.matchAll(wordPattern)]
  const match = words.find((entry) => normalize(entry[0]) === normalize(unit.fr))
  const marked = match ? `${escape(context.fr.slice(0, match.index))}<mark>${escape(match[0])}</mark>${escape(context.fr.slice(match.index + match[0].length))}` : escape(context.fr)
  return `<h1 tabindex="-1">What does it mean?</h1><p>${check.queue.length} to go</p>
    <p class="recall-word" lang="fr">${escape(unit.fr)}</p><p class="recall-context" lang="fr">${marked}</p>
    <div id="feedback" role="status">${check.shown
    ? `<p class="recall-meaning">${escape(unit.en)}</p><p>${escape(context.en)}</p>`
    : '<p class="hint">Say it in your head, then check.</p>'}</div>`
}
function checkActions() {
  if (!check.queue.length) {
    return `<button data-action="repeat-check">Again</button><button class="primary" data-action="return-reading">Done</button>`
  }
  return check.shown
    ? '<button data-action="missed">Not yet</button><button class="primary" data-action="knew">Got it</button>'
    : '<button class="primary" data-action="show-meaning">Show meaning</button>'
}
const speakerIcon = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
function speaker(text) {
  return `<button class="speaker" data-speak="${escape(text)}" aria-label="Hear ${escape(text)}" title="Hear ${escape(text)}">${speakerIcon}</button>`
}
function stopSpeech() {
  stopWaitingForVoice?.()
  if (!utterance) return
  utterance = null
  window.speechSynthesis.cancel()
}
function listen(text) {
  stopSpeech()
  const note = document.querySelector('#speech-note')
  const report = (message) => { note.textContent = message; note.hidden = !message }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    report('Text-to-speech is unavailable on this device. You can still read the French.')
    return
  }
  try {
    const synthesis = window.speechSynthesis
    const voices = synthesis.getVoices().filter((voice) =>
      voice.localService && /^fr(?:[-_]|$)/i.test(voice.lang))
    const voice = voices.find((entry) => /^fr[-_]CA$/i.test(entry.lang)) || voices[0]
    if (!voice) {
      report('Loading on-device French voices…')
      const checkVoice = (finished = false) => {
        try {
          if (synthesis.getVoices().some((entry) => entry.localService && /^fr(?:[-_]|$)/i.test(entry.lang))) {
            stopWaitingForVoice()
            listen(text)
          } else if (finished) {
            stopWaitingForVoice()
            report('No on-device French voice is ready. Check your device speech settings and try again.')
          }
        } catch {
          stopSpeech()
          report('Text-to-speech is unavailable right now. Check your device speech settings and try again.')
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
    sentence.rate = speechSettings.getRate()
    sentence.onend = () => { if (utterance === sentence) utterance = null }
    sentence.onerror = () => {
      if (utterance !== sentence) return
      utterance = null
      report('Could not play speech. Check your device speech settings and try again.')
    }
    report('')
    utterance = sentence
    synthesis.speak(sentence)
  } catch {
    stopSpeech()
    report('Text-to-speech is unavailable right now. Check your device speech settings and try again.')
  }
}
function save(replace = false) {
  history[replace ? 'replaceState' : 'pushState']({ storySession: session, storyId: story.id, position }, '')
}
function render(focus = true) {
  stopSpeech()
  document.querySelector('#speech-note').hidden = true
  document.querySelector('#leave').hidden = position < 0 && screen === 'read'
  if (screen === 'bank') {
    view.innerHTML = memoryBank()
    actions.innerHTML = '<button data-action="return-reading">Back to reading</button>'
  } else if (screen === 'check') {
    view.innerHTML = checkMarkup()
    if (check.queue.length) view.querySelector('.recall-word').insertAdjacentHTML('beforeend', ` ${speaker(allUnits.get(check.queue[0]).fr)}`)
    actions.innerHTML = checkActions()
  } else if (position < 0) {
    view.innerHTML = `<h1 tabindex="-1">Choose a story</h1>${explanationMarkup('Read a line. Guess the meaning, then tap to check.')}
      ${stories.map((item, index) => `<section><h2 lang="fr">${escape(item.title)}</h2><p>${escape(item.summary)}</p><button data-story="${escape(item.id)}">${index === 0 ? 'Read story' : `Read <span lang="fr">${escape(item.title)}</span>`}</button></section>`).join('')}`
    actions.innerHTML = ''
  } else if (position === story.sentences.length) {
    view.innerHTML = `<h1 tabindex="-1">The end</h1>${explanationMarkup('Now see which words stuck.')}<p>${escape(story.credit)}</p>`
    actions.innerHTML = '<button data-action="back">Review story</button><button data-action="replay">Read again</button><button class="primary" data-action="check-memory">Practise words</button>'
  } else {
    const sentence = story.sentences[position]
    const last = position === story.sentences.length - 1
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${speaker(story.title)}</div>
      <p class="progress">${position + 1} of ${story.sentences.length} · Tap a line for English</p>
      <div class="story-sentence">${sentence.chunks.map(phraseMarkup).join('')}</div>
      ${position === 0 ? explanationMarkup(story.model) : ''}`
    actions.innerHTML = `<button class="icon" data-action="back" aria-label="Previous sentence" ${position === 0 ? 'disabled' : ''}>‹</button>
      <span class="icon">${speaker(sentence.fr)}</span>
      <button data-action="english" aria-label="Show English" aria-pressed="false">English</button>
      <button class="primary" data-action="next" aria-label="${last ? 'Finish story' : 'Next sentence'}">${last ? 'Finish' : 'Next'} ›</button>`
  }
  updateStatus()
  view.scrollTop = 0
  if (focus) view.querySelector('h1').focus()
}
// Reading hides routine status, but offline failures must stay visible.
function updateStatus() {
  status.hidden = (position >= 0 || screen !== 'read') && !status.textContent.startsWith('Offline')
}
function replay(selected = story) {
  session = crypto.randomUUID()
  story = selected
  position = 0
  enterSentence()
  save(true)
  render()
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  if (button.dataset.speak !== undefined) {
    listen(button.dataset.speak)
    return
  }
  if (button.dataset.phrase !== undefined) {
    const index = Number(button.dataset.phrase)
    if (!revealed.delete(index)) revealed.add(index)
    updateReveals()
  }
  if (button.dataset.action === 'english') {
    const count = story.sentences[position].chunks.length
    revealed = new Set(revealed.size === count ? [] : Array.from({ length: count }, (_, index) => index))
    updateReveals()
  }
  if (button.dataset.story) replay(stories.find((item) => item.id === button.dataset.story))
  if (button.dataset.check) startCheck([button.dataset.check])
  if (button.dataset.action === 'next') {
    position++
    enterSentence(); save(); render()
  }
  if (button.dataset.action === 'back') history.back()
  if (button.dataset.action === 'replay') replay()
  if (button.id === 'leave') { position = -1; screen = 'read'; save(); render() }
  if (button.id === 'memory-bank') { screen = 'bank'; resetPending = false; render() }
  if (button.dataset.action === 'return-reading') { screen = 'read'; render() }
  if (button.dataset.action === 'check-memory') startCheck(roundWords(story.sentences))
  if (button.dataset.action === 'repeat-check') startCheck(check.keys)
  if (button.dataset.action === 'show-meaning') {
    check.shown = true
    render(false)
    actions.querySelector('[data-action="knew"]').focus()
  }
  if (button.dataset.action === 'knew') answerCheck(true)
  if (button.dataset.action === 'missed') answerCheck(false)
  if (button.dataset.action === 'reset-memory') { resetPending = true; render() }
  if (button.dataset.action === 'keep-memory') { resetPending = false; render() }
  if (button.dataset.action === 'confirm-reset') {
    memory.words = {}; memory.units = {}; memory.recalled = {}
    revealed.clear()
    resetPending = false
    saveMemory(); render()
  }
})
window.addEventListener('popstate', (event) => {
  // Entries from before a replay or reload are rewritten in place, so newer entries stay valid.
  if (event.state?.storySession !== session) {
    position = 0
    save(true)
  } else {
    story = stories.find((item) => item.id === event.state.storyId) || stories[0]
    position = event.state.position
  }
  enterSentence()
  render()
})
window.addEventListener('pagehide', stopSpeech)
async function boot() {
  try { stories.forEach(validateStory); loadMemory(); enterSentence(); save(true); render() }
  catch (error) { view.textContent = error.message; return }
  status.textContent = 'Reading stays in this session; reload starts fresh.'
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' })
      if (!registration.active) await new Promise((resolve, reject) => {
        const worker = registration.installing || registration.waiting
        const check = () => {
          if (worker.state === 'activated') resolve()
          if (worker.state === 'redundant') reject(new Error('Offline installation failed.'))
        }
        worker.addEventListener('statechange', check)
        check()
      })
      status.textContent = 'Saved for offline. Reading stays in this session.'
    } catch { status.textContent = 'Offline saving unavailable. Stay online for reloads.' }
  } else status.textContent = 'Offline saving unavailable in this browser.'
  updateStatus()
}
boot()
