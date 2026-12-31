import { verbs, validateVerbs } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let phase = 'study'
let attempt = 0
let verbIndex = 0
const notices = []
let utterance = null
let stopWaitingForVoice = null
let storageAvailable = true
try {
  localStorage.setItem('verb-patterns-storage-check', '1')
  localStorage.removeItem('verb-patterns-storage-check')
} catch { storageAvailable = false }
function notice() {
  status.textContent = [...notices, storageAvailable ? 'Practice stays in this session.' : 'Storage unavailable. Practice is session-only.'].join(' ')
}
const speakerIcon = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
function stopSpeech() {
  stopWaitingForVoice?.()
  if (!utterance) return
  utterance = null
  window.speechSynthesis.cancel()
}
function frenchVoice() {
  if (!window.speechSynthesis) return null
  const voices = window.speechSynthesis.getVoices().filter((voice) =>
    voice.localService && /^fr(?:[-_]|$)/i.test(voice.lang))
  return voices.find((voice) => /^fr[-_]CA$/i.test(voice.lang)) || voices[0]
}
function listen(text) {
  stopSpeech()
  const note = view.querySelector('#speech-note')
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    if (note) note.textContent = 'Text-to-speech is unavailable on this device.'
    return
  }
  let voice = frenchVoice()
  if (!voice) {
    if (note) note.textContent = 'Loading on-device French voices…'
    const synthesis = window.speechSynthesis
    const checkVoice = (finished = false) => {
      voice = frenchVoice()
      if (voice) {
        stopWaitingForVoice()
        listen(text)
      } else if (finished) {
        stopWaitingForVoice()
        if (note) note.textContent = synthesis.getVoices().length
          ? 'No on-device French voice is ready. Enable or download a French voice in your phone’s speech settings.'
          : 'Your browser has no speech voices. Check your phone’s French voice settings.'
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
  try {
    const sentence = new SpeechSynthesisUtterance(text)
    sentence.voice = voice
    sentence.lang = voice.lang
    sentence.onend = () => { if (utterance === sentence) utterance = null }
    sentence.onerror = () => { if (utterance === sentence) utterance = null }
    if (note) note.textContent = ''
    utterance = sentence
    window.speechSynthesis.speak(sentence)
  } catch {
    if (note) note.textContent = 'Text-to-speech is unavailable right now.'
  }
}
function render(focus = true) {
  stopSpeech()
  const verb = verbs[verbIndex]
  const tense = verb.tenses[0]
  const masked = new Set([attempt % 6, (attempt + 3) % 6])
  view.innerHTML = `<h1 tabindex="-1"><span lang="fr">${escape(verb.infinitive)}</span> · ${escape(verb.meaning)} <button class="speaker" data-speak="${escape(verb.infinitive)}" aria-label="Hear ${escape(verb.infinitive)}" title="Hear ${escape(verb.infinitive)}">${speakerIcon}</button></h1>
    <label for="verb">Choose a verb</label><select id="verb">${verbs.map((entry, index) =>
      `<option value="${index}" ${index === verbIndex ? 'selected' : ''}>${escape(entry.infinitive)} · ${escape(entry.meaning)}</option>`).join('')}</select>
    <h2>${escape(tense.label)}</h2><p>${escape(tense.construction_note)}</p>
    <p>${phase === 'recall' ? 'Think or say both missing forms. Reveal when ready.' : phase === 'reveal' ? 'Compare both answers with the complete table.' : 'Study the six complete forms, then hide two.'}</p>
    <table><caption>One verb, one tense</caption><thead><tr><th scope="col">Subject</th><th scope="col">Form</th></tr></thead><tbody>
      ${tense.forms.map((form, index) => `<tr><th scope="row" lang="fr">${escape(form.subject)}</th><td ${phase === 'recall' && masked.has(index) ? '' : 'lang="fr"'}>${phase === 'recall' && masked.has(index) ? '<span class="missing">Missing form</span>' : `<span>${escape(form.answer)}</span>${phase !== 'recall' ? `<button class="speaker" data-speak="${escape(form.subject.replace(/\s*\/\s*/g, ' '))} ${escape(form.answer)}" aria-label="Hear ${escape(form.subject)} ${escape(form.answer)}" title="Hear ${escape(form.subject)} ${escape(form.answer)}">${speakerIcon}</button>` : ''}`}</td></tr>`).join('')}
    </tbody></table>
    <p id="speech-note" class="speech-note" role="status"></p>
    ${phase === 'recall' || !tense.forms.some((form) => form.segments) ? '' : `<details><summary>Form details</summary>${tense.forms.map((form) =>
      `<p><span lang="fr">${escape(form.subject)} ${escape(form.answer)}</span>: ${form.segments ? form.segments.map((part) =>
        `<span lang="fr">${escape(part.text)}</span> (${escape(part.label)})`).join(' + ') : 'Complete authored form'}</p>`).join('')}</details>`}`
  actions.innerHTML = `<button>${phase === 'recall' ? 'Reveal complete table' : phase === 'reveal' ? 'Try two more cells' : 'Hide two forms'}</button>`
  view.querySelector('#verb').addEventListener('change', (event) => {
    const hadFocus = document.activeElement === event.target
    verbIndex = Number(event.target.value)
    phase = 'study'
    attempt = 0
    render(false)
    if (hadFocus) view.querySelector('#verb').focus()
  })
  if (focus) view.querySelector('h1').focus()
}
actions.addEventListener('click', () => {
  if (phase === 'recall') phase = 'reveal'
  else { if (phase === 'reveal') attempt++; phase = 'recall' }
  render()
})
view.addEventListener('click', (event) => {
  const button = event.target.closest('[data-speak]')
  if (!button) return
  listen(button.dataset.speak)
})
async function boot() {
  try { validateVerbs(verbs); render(false); notice() }
  catch (error) { view.textContent = error.message; return }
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
      notices.push('Saved for offline.'); notice()
    } catch { notices.push('Offline saving unavailable. Stay online for reloads.'); notice() }
  } else { notices.push('Offline saving unavailable in this browser.'); notice() }
}
boot()
