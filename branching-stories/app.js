import { stories, validateStory } from './content.js'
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
let englishOpen = false
let screen = 'read'
let readoutPaused = false
let readoutMuted = false
function enterSentence() {
  screen = 'read'
  englishOpen = false
}
function englishMarkup(sentence) {
  return `<div class="translation-pairs" role="list" aria-label="French and English phrase matches">
    <div class="translation-labels" aria-hidden="true"><span>French</span><span>English</span></div>
    ${sentence.chunks.map((part) =>
    `<div class="translation-pair" role="listitem"><span lang="fr">${escape(part.fr)}</span><span lang="en">${escape(part.en)}</span></div>`).join('')}</div>`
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
  if (position < 0) {
    view.innerHTML = `<h1 tabindex="-1">Choose a story</h1>${explanationMarkup('Read at your own pace. Show English whenever you like.')}
      ${stories.map((item, index) => `<section><h2 lang="fr">${escape(item.title)}</h2><p>${escape(item.summary)}</p><button data-story="${escape(item.id)}">${index === 0 ? 'Read story' : `Read <span lang="fr">${escape(item.title)}</span>`}</button></section>`).join('')}`
    actions.innerHTML = ''
  } else if (position === story.sentences.length) {
    view.innerHTML = `<h1 tabindex="-1">The end</h1><p>${escape(story.credit)}</p>`
    actions.innerHTML = '<button data-action="replay">Read again</button><button data-action="back">Review story</button>'
  } else {
    const sentence = story.sentences[position]
    const readout = screen === 'readout'
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${readout ? '' : speaker(story.title)}</div>
      ${readout ? `<p id="readout-status">${readoutMuted ? 'Narration off. Use Next to continue.' : readoutPaused ? 'Readout paused' : 'Reading aloud…'}</p>
        <button data-action="toggle-narration">${readoutMuted ? 'Turn narration on' : 'Turn narration off'}</button>
        <button data-action="stop-readout">Stop readout</button>` : '<button data-action="start-readout">Readout from start</button>'}
      <section><div class="spoken-row"><p class="story-sentence" lang="fr">${escape(sentence.fr)}</p>${readout ? '' : speaker(sentence.fr)}</div>
        <button class="translation" data-toggle="english" aria-expanded="${englishOpen}" aria-controls="translation">${englishOpen ? 'Hide' : 'Show'} English</button>
        <div id="translation" ${englishOpen ? '' : 'hidden'}>${englishMarkup(sentence)}</div></section>`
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
  if (button.dataset.story) replay(stories.find((item) => item.id === button.dataset.story))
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
  try { stories.forEach(validateStory); enterSentence(); save(true); render() }
  catch (error) { view.textContent = error.message; return }
  status.textContent = 'Stories are not tracked; reload starts fresh.'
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
