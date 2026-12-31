import { story, validateStory } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let session = crypto.randomUUID()
let position = 0
let utterance = null
let stopWaitingForVoice = null
const translations = new Set()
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
  history[replace ? 'replaceState' : 'pushState']({ storySession: session, position }, '')
}
function render(focus = true) {
  stopSpeech()
  document.querySelector('#speech-note').hidden = true
  document.querySelector('#leave').hidden = position < 0
  if (position < 0) {
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${speaker(story.title)}</div><p>${escape(story.summary)}</p><p>Read at your own pace. Show English whenever you like.</p>`
    actions.innerHTML = '<button data-action="replay">Read story</button>'
  } else if (position === story.sentences.length) {
    view.innerHTML = `<h1 tabindex="-1">The end</h1><p>${escape(story.credit)}</p>
      <h2>${escape(story.question.prompt)}</h2>
      <div class="answers">${story.question.choices.map((choice) => `<div class="spoken-row"><button data-answer="${escape(choice.id)}" lang="fr">${escape(choice.fr)}</button>${speaker(choice.fr)}</div>`).join('')}</div>
      <p id="feedback" role="status"></p>`
    actions.innerHTML = '<button data-action="replay">Read again</button><button data-action="back">Review story</button>'
  } else {
    const sentence = story.sentences[position]
    const open = translations.has(sentence.id)
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${speaker(story.title)}</div>
      <p>Sentence ${position + 1} of ${story.sentences.length}</p>
      ${position === 0 ? `<p>${escape(story.model)}</p>` : ''}
      <section><div class="spoken-row"><p lang="fr">${escape(sentence.fr)}</p>${speaker(sentence.fr)}</div>
        <button class="translation" data-toggle="${escape(sentence.id)}" aria-expanded="${open}" aria-controls="translation">${open ? 'Hide' : 'Show'} English</button>
        <p id="translation" ${open ? '' : 'hidden'}>${escape(sentence.en)}</p></section>`
    actions.innerHTML = `${position > 0 ? '<button data-action="back">Previous sentence</button>' : ''}
      <button data-action="next">${position === story.sentences.length - 1 ? 'Finish story' : 'Next sentence'}</button>`
  }
  view.scrollTop = 0
  if (focus) view.querySelector('h1').focus()
}
function replay() {
  session = crypto.randomUUID()
  position = 0
  translations.clear()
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
    const key = button.dataset.toggle
    const open = !translations.has(key)
    if (open) translations.add(key)
    else translations.delete(key)
    button.setAttribute('aria-expanded', String(open))
    button.textContent = `${open ? 'Hide' : 'Show'} English`
    document.getElementById('translation').hidden = !open
    document.querySelector('#announcement').textContent = `English translation ${open ? 'shown' : 'hidden'}.`
  }
  if (button.dataset.answer) {
    const choice = story.question.choices.find((entry) => entry.id === button.dataset.answer)
    document.querySelector('#feedback').textContent = choice.feedback
  }
  if (button.dataset.action === 'next') { position++; save(); render() }
  if (button.dataset.action === 'back') history.back()
  if (button.dataset.action === 'replay') replay()
  if (button.id === 'leave') { position = -1; save(); render() }
})
window.addEventListener('popstate', (event) => {
  // Entries from before a replay or reload are rewritten in place, so newer entries stay valid.
  if (event.state?.storySession !== session) {
    position = 0
    save(true)
  } else position = event.state.position
  render()
})
window.addEventListener('pagehide', stopSpeech)
async function boot() {
  try { validateStory(story); save(true); render() }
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
