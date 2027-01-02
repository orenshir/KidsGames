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
const speechSettings = createSpeechSettings({ stopSpeech: () => {
  if (screen === 'readout') pauseReadout()
  else stopSpeech()
}, announce: (message) => {
  document.querySelector('#announcement').textContent = message
} })
const MEMORY_KEY = 'french-paths-memory-v1'
const memory = { words: {}, units: {}, recalled: {} }
let memoryNote = ''
let englishOpen = false
let revealed = new Set()
let previousViews = {}
let screen = 'read'
let check = null
let resetPending = false
let readoutPaused = false
let readoutMuted = false
const allUnits = new Map(stories.flatMap((item) => item.sentences.flatMap(sentenceUnits))
  .map((unit) => [unitKey(unit), unit]))
const wordUnits = new Map(stories.flatMap((item) => item.sentences.flatMap((sentence) =>
  sentence.chunks.flatMap((part) => part.words))).map((unit) => [unitKey(unit), unit]))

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
  englishOpen = false
  revealed = new Set()
  previousViews = { ...memory.units }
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
function wordMarkup(part) {
  let result = ''
  let end = 0
  for (const [index, match] of [...part.fr.matchAll(wordPattern)].entries()) {
    result += escape(part.fr.slice(end, match.index))
    const word = part.words[index]
    result += `<button class="inline-word" data-meaning="${escape(unitKey(word))}" aria-label="Meaning of ${escape(word.fr)}" aria-expanded="${revealed.has(unitKey(word))}">${escape(match[0])}</button>`
    end = match.index + match[0].length
  }
  return result + escape(part.fr.slice(end))
}
function englishMarkup(sentence) {
  return sentence.chunks.map((part) => {
    const key = unitKey(part)
    const seen = previousViews[key] || part.words.some((word) => previousViews[unitKey(word)])
    return seen && !revealed.has(key)
      ? `<button class="english-chunk" lang="fr" data-meaning="${escape(key)}" aria-label="Show meaning of ${escape(part.fr)}">${escape(part.fr)}</button>`
      : `<span>${escape(part.en)}</span>`
  }).join(' ')
}
function memoryBank() {
  const words = Object.entries(memory.words).sort(([a], [b]) => a.localeCompare(b, 'fr'))
  return `<h1 tabindex="-1">Memory bank</h1>${explanationMarkup('Views count each sentence visit, with or without English. Seeing is not remembering. Check a word by recalling its meaning.')}
    <p>${Object.keys(memory.recalled).length} meanings recalled on independent checks; not a mastery measure.</p>
    <button data-action="check-memory" ${words.length ? '' : 'disabled'}>Check meanings</button>
    <dl class="memory-words">${words.map(([word, count]) => {
      const matches = [...wordUnits.values()].filter((entry) => normalize(entry.fr) === word)
      const unit = matches.find((entry) => memory.units[unitKey(entry)]) || matches[0]
      return `<div><dt><button data-check="${escape(unitKey(unit))}" lang="fr">${escape(word)}</button></dt><dd>${count} ${count === 1 ? 'view' : 'views'}</dd></div>`
    }).join('')}</dl>
    ${resetPending ? '<p>Clear only Stories views and recall checks?</p><button data-action="confirm-reset">Confirm reset</button><button data-action="keep-memory">Keep memory</button>'
    : '<button data-action="reset-memory">Reset memory</button>'}`
}
function startCheck(key) {
  const candidates = [...wordUnits.keys()].filter((entry) => memory.units[entry])
    .sort((a, b) => Number(Boolean(memory.recalled[a])) - Number(Boolean(memory.recalled[b])))
  if (!key) key = candidates[0]
  if (!key) return
  check = { key, candidates, helped: false, done: false }
  screen = 'check'
  render()
}
function checkMarkup() {
  const unit = allUnits.get(check.key)
  const context = stories.flatMap((item) => item.sentences).find((sentence) => sentenceUnits(sentence).some((part) => unitKey(part) === check.key))
  return `<h1 tabindex="-1">What does this mean?</h1><p class="recall-word" lang="fr">${escape(unit.fr)}</p>
    <p lang="fr">${escape(context.fr)}</p><form id="meaning-check"><label for="answer">Meaning in English, in this sentence</label>
    <input id="answer" autocomplete="off" autocapitalize="off" spellcheck="false" ${check.done ? 'disabled' : ''}>
    <button ${check.done ? 'disabled' : ''}>Check meaning</button></form>
    <div id="feedback" role="status"></div><button data-action="review-meaning">Show meaning</button>`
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
function listen(text, onDone = () => {}) {
  stopSpeech()
  const note = document.querySelector('#speech-note')
  const report = (message) => { note.textContent = message; note.hidden = !message }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    report('Text-to-speech is unavailable on this device. You can still read the French.')
    onDone(false)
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
            listen(text, onDone)
          } else if (finished) {
            stopWaitingForVoice()
            report('No on-device French voice is ready. Check your device speech settings and try again.')
            onDone(false)
          }
        } catch {
          stopSpeech()
          report('Text-to-speech is unavailable right now. Check your device speech settings and try again.')
          onDone(false)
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
    sentence.onend = () => {
      if (utterance !== sentence) return
      utterance = null
      onDone(true)
    }
    sentence.onerror = () => {
      if (utterance !== sentence) return
      utterance = null
      report('Could not play speech. Check your device speech settings and try again.')
      onDone(false)
    }
    report('')
    utterance = sentence
    synthesis.speak(sentence)
  } catch {
    stopSpeech()
    report('Text-to-speech is unavailable right now. Check your device speech settings and try again.')
    onDone(false)
  }
}
function pauseReadout() {
  if (screen !== 'readout' || readoutPaused) return
  readoutPaused = true
  stopSpeech()
  render(false)
}
function playReadout() {
  if (screen !== 'readout' || readoutPaused || readoutMuted) return
  listen(story.sentences[position].fr, (completed) => {
    if (completed) advanceReadout()
    else {
      const note = document.querySelector('#speech-note')
      const message = note.textContent
      pauseReadout()
      note.textContent = message
      note.hidden = false
    }
  })
}
function showReadoutSentence() {
  enterSentence()
  screen = 'readout'
  save(true)
  render(false)
  playReadout()
}
function advanceReadout(nextStory = false) {
  stopSpeech()
  if (nextStory || position === story.sentences.length - 1) {
    const index = stories.indexOf(story) + 1
    if (index === stories.length) {
      position = story.sentences.length
      screen = 'read'
      save(true)
      render()
      return
    }
    story = stories[index]
    position = 0
  } else position++
  showReadoutSentence()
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
    actions.innerHTML = '<button data-action="retry-check">Try again</button><button data-action="next-check">Another word</button>'
  } else if (position < 0) {
    view.innerHTML = `<h1 tabindex="-1">Choose a story</h1>${explanationMarkup('Read at your own pace. Show English whenever you like.')}
      ${stories.map((item, index) => `<section><h2 lang="fr">${escape(item.title)}</h2><p>${escape(item.summary)}</p><button data-story="${escape(item.id)}">${index === 0 ? 'Read story' : `Read <span lang="fr">${escape(item.title)}</span>`}</button></section>`).join('')}`
    actions.innerHTML = ''
  } else if (position === story.sentences.length) {
    view.innerHTML = `<h1 tabindex="-1">The end</h1><p>${escape(story.credit)}</p><button data-action="check-memory">Check meanings</button>`
    actions.innerHTML = '<button data-action="replay">Read again</button><button data-action="back">Review story</button>'
  } else {
    const sentence = story.sentences[position]
    const readout = screen === 'readout'
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${readout ? '' : speaker(story.title)}</div>
      ${position === 0 ? explanationMarkup(story.model) : ''}
      ${readout ? `<p id="readout-status">${readoutMuted ? 'Narration off. Use Next to continue.' : readoutPaused ? 'Readout paused' : 'Reading aloud…'}</p>
        <button data-action="toggle-narration">${readoutMuted ? 'Turn narration on' : 'Turn narration off'}</button>
        <button data-action="stop-readout">Stop readout</button>` : '<button data-action="start-readout">Readout from start</button>'}
      <section><div class="spoken-row"><p class="story-sentence" lang="fr">${sentence.chunks.map(wordMarkup).join(' ')}</p>${readout ? '' : speaker(sentence.fr)}</div>
        <button class="translation" data-toggle="english" aria-expanded="${englishOpen}" aria-controls="translation">${englishOpen ? 'Hide' : 'Show'} English</button>
        <div id="translation" ${englishOpen ? '' : 'hidden'}>${englishMarkup(sentence)}</div>
        <button class="translation" data-full-translation aria-controls="translation">Translate whole sentence</button>
        <details><summary>Phrase meanings</summary><div class="phrases">${sentence.chunks.map((part) =>
          `<button lang="fr" data-meaning="${escape(unitKey(part))}" aria-expanded="${revealed.has(unitKey(part))}">${escape(part.fr)}</button>`).join('')}</div></details>
        <div id="word-meaning" role="status"></div></section>`
    actions.innerHTML = readout
      ? `<button data-action="pause-readout">${readoutPaused ? 'Resume' : 'Pause'}</button><button data-action="next-readout" aria-label="Next sentence">Next</button><button data-action="next-story">${stories.indexOf(story) === stories.length - 1 ? 'Finish' : 'Next story'}</button>`
      : `${position > 0 ? '<button data-action="back">Previous sentence</button>' : ''}
        <button data-action="next">${position === story.sentences.length - 1 ? 'Finish story' : 'Next sentence'}</button>`
  }
  view.scrollTop = 0
  if (focus) view.querySelector('h1').focus()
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
  if (button.dataset.toggle) {
    englishOpen = !englishOpen
    button.setAttribute('aria-expanded', String(englishOpen))
    button.textContent = `${englishOpen ? 'Hide' : 'Show'} English`
    document.getElementById('translation').hidden = !englishOpen
  }
  if (button.dataset.meaning) {
    const unit = allUnits.get(button.dataset.meaning)
    revealed.add(button.dataset.meaning)
    button.setAttribute('aria-expanded', 'true')
    document.querySelector('#word-meaning').innerHTML = `<p><span lang="fr">${escape(unit.fr)}</span> — ${escape(unit.en)}</p>`
    if (button.classList.contains('english-chunk')) {
      const meaning = document.createElement('span')
      meaning.textContent = unit.en
      button.replaceWith(meaning)
      document.querySelector('[data-toggle]').focus()
    }
  }
  if (button.hasAttribute('data-full-translation')) {
    englishOpen = true
    const sentence = story.sentences[position]
    sentence.chunks.forEach((part) => revealed.add(unitKey(part)))
    document.querySelector('#translation').textContent = sentence.en
    document.querySelector('#translation').hidden = false
    const toggle = document.querySelector('[data-toggle]')
    toggle.textContent = 'Hide English'
    toggle.setAttribute('aria-expanded', 'true')
  }
  if (button.dataset.story) replay(stories.find((item) => item.id === button.dataset.story))
  if (button.dataset.check) startCheck(button.dataset.check)
  if (button.dataset.action === 'start-readout') {
    readoutPaused = false; readoutMuted = false; position = 0
    showReadoutSentence()
  }
  if (button.dataset.action === 'pause-readout') {
    if (readoutPaused) { readoutPaused = false; render(false); playReadout() }
    else pauseReadout()
  }
  if (button.dataset.action === 'toggle-narration') {
    readoutMuted = !readoutMuted
    stopSpeech(); render(false)
    if (!readoutPaused) playReadout()
  }
  if (button.dataset.action === 'next-readout') advanceReadout()
  if (button.dataset.action === 'next-story') {
    advanceReadout(true)
  }
  if (button.dataset.action === 'stop-readout') {
    stopSpeech(); screen = 'read'; render()
  }
  if (button.dataset.action === 'next') {
    position++
    enterSentence(); save(); render()
  }
  if (button.dataset.action === 'back') history.back()
  if (button.dataset.action === 'replay') replay()
  if (button.id === 'leave') { position = -1; screen = 'read'; save(); render() }
  if (button.id === 'memory-bank') { screen = 'bank'; resetPending = false; render() }
  if (button.dataset.action === 'return-reading') { screen = 'read'; render() }
  if (button.dataset.action === 'check-memory') startCheck()
  if (button.dataset.action === 'retry-check') {
    check.helped = true
    check.done = false
    render()
    document.querySelector('#answer').focus()
  }
  if (button.dataset.action === 'next-check') {
    const index = check.candidates.indexOf(check.key)
    startCheck(check.candidates[(index + 1) % check.candidates.length])
  }
  if (button.dataset.action === 'review-meaning') {
    check.helped = true
    delete memory.recalled[check.key]
    saveMemory()
    document.querySelector('#feedback').innerHTML = explanationMarkup(`Meaning here: ${allUnits.get(check.key).en}. Try again with this meaning in mind.`)
  }
  if (button.dataset.action === 'reset-memory') { resetPending = true; render() }
  if (button.dataset.action === 'keep-memory') { resetPending = false; render() }
  if (button.dataset.action === 'confirm-reset') {
    memory.words = {}; memory.units = {}; memory.recalled = {}
    previousViews = {}; revealed.clear(); englishOpen = false
    resetPending = false
    saveMemory(); render()
  }
})
document.addEventListener('submit', (event) => {
  if (event.target.id !== 'meaning-check') return
  event.preventDefault()
  if (check.done) return
  const unit = allUnits.get(check.key)
  const answer = normalize(document.querySelector('#answer').value)
  const correct = (unit.answers || [unit.en]).some((meaning) => normalize(meaning) === answer)
  if (correct) {
    if (!check.helped) memory.recalled[check.key] = true
    check.done = true
    document.querySelector('#answer').disabled = true
    event.target.querySelector('button').disabled = true
  } else {
    check.helped = true
    delete memory.recalled[check.key]
  }
  saveMemory()
  document.querySelector('#feedback').innerHTML = explanationMarkup(correct
    ? `${check.helped ? 'Practised with help' : 'Recalled this time'}. Meaning here: ${unit.en}.`
    : `Not quite. Meaning here: ${unit.en}. Try again; there is no limit.`)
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
window.addEventListener('pagehide', () => {
  if (screen === 'readout') pauseReadout()
  else stopSpeech()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseReadout()
})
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
}
boot()
