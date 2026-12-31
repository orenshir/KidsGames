import { verbs, validateVerbs, sentence } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let phase = 'study'
let attempt = 0
let verbIndex = 0
let selected = []
let feedback = ''
let solved = false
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
    sentence.onerror = () => {
      if (utterance !== sentence) return
      utterance = null
      if (note) note.textContent = 'Could not play speech. You can still use the written model.'
    }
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
  const model = tense.forms[attempt % 6]
  const practice = tense.forms[(attempt + 1) % 6]
  const transfer = tense.forms[(attempt + 3) % 6]
  const choices = [practice.answer, tense.forms.find((form) => form.answer !== practice.answer).answer]
  if ((attempt + verbIndex) % 2) choices.reverse()
  const bank = [2, 0, 3, 1].map((slot) => (slot + attempt + verbIndex) % 4)
  const hear = (text) => `<button class="speaker" data-speak="${escape(text)}" aria-label="Hear ${escape(text)}">${speakerIcon}</button>`
  const example = (form) => `<p class="sentence" lang="fr">${escape(sentence(form.chunks))}</p><p>${escape(form.meaning)}</p>${hear(sentence(form.chunks))}`
  view.innerHTML = `<h1 tabindex="-1"><span lang="fr">${escape(verb.infinitive)}</span> · ${escape(verb.meaning)} <button class="speaker" data-speak="${escape(verb.infinitive)}" aria-label="Hear ${escape(verb.infinitive)}" title="Hear ${escape(verb.infinitive)}">${speakerIcon}</button></h1>
    <label for="verb">Choose a verb</label><select id="verb">${verbs.map((entry, index) =>
      `<option value="${index}" ${index === verbIndex ? 'selected' : ''}>${escape(entry.infinitive)} · ${escape(entry.meaning)}</option>`).join('')}</select>
    <h2>${({ study: 'Study the model', choice: 'Switch the subject', build: 'Rebuild from memory', reveal: 'Compare with the model', transfer: 'Try a new subject', result: 'Review your variation' })[phase]}</h2>
    ${phase === 'study' ? `${example(model)}<p>${escape(tense.construction_note)}</p>
      <details><summary>Forms &amp; word-family clues</summary><p>${escape(verb.family_note)}</p>
      ${verb.family.map((word) => `<p><span lang="fr">${escape(word.fr)}</span> · ${escape(word.en)}</p>`).join('')}
      <table><caption>${escape(tense.label)} · vous can mean plural or polite you</caption><tbody>${tense.forms.map((form) => `<tr><th scope="row" lang="fr">${escape(form.subject)}</th><td lang="fr">${escape(form.answer)}</td></tr>`).join('')}</tbody></table>
      ${model.segments ? `<p>${model.segments.map((part) => `${escape(part.text)} (${escape(part.label)})`).join(' + ')}</p>` : ''}</details>` : ''}
    ${phase === 'choice' ? `<p>${escape(practice.meaning)}</p><p class="sentence" lang="fr">${escape(sentence([practice.chunks[0], '____', ...practice.chunks.slice(2)]))}</p>
      <p>Choose the form for this subject.</p><div class="bank">${choices.map((answer) => `<button data-choice="${escape(answer)}" lang="fr" ${solved ? 'disabled' : ''}>${escape(answer)}</button>`).join('')}</div>
      ${solved ? example(practice) : ''}` : ''}
    ${phase === 'build' ? `<p>${escape(model.meaning)}</p><p>Tap the four chunks in order. Tap a placed chunk to undo.</p>
      <div class="assembled" aria-label="Your sentence">${selected.length ? selected.map((slot, index) => `<button data-undo="${index}" lang="fr">${escape(model.chunks[slot])}</button>`).join('') : '<p>Your sentence goes here.</p>'}</div>
      <div class="bank">${bank.map((slot) => `<button data-part="${slot}" lang="fr" ${selected.includes(slot) ? 'disabled' : ''}>${escape(model.chunks[slot])}</button>`).join('')}</div>` : ''}
    ${phase === 'reveal' ? `${example(model)}<p>${escape(tense.construction_note)}</p>` : ''}
    ${phase === 'transfer' ? `<p>${escape(transfer.meaning)}</p><p class="sentence" lang="fr">${escape(sentence([transfer.chunks[0], '____', ...transfer.chunks.slice(2)]))}</p>
      <label for="answer">Type the missing verb form</label><input id="answer" autocomplete="off" autocapitalize="none" spellcheck="false" lang="fr"><p>No word bank this time. Think or say it first.</p>` : ''}
    ${phase === 'result' ? `${example(transfer)}<p>${escape(tense.construction_note)}</p><p>Compare the subject and verb. You can revisit the model or try another variation.</p>` : ''}
    <p id="feedback" role="status" tabindex="-1">${escape(feedback)}</p><p id="speech-note" class="speech-note" role="status"></p>`
  if (['build', 'transfer'].includes(phase) || (phase === 'choice' && !solved)) view.querySelector('h1 [data-speak]').remove()
  const button = (action, label, disabled = false) => `<button data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
  actions.innerHTML = ({
    study: button('choice', 'Practise a variation') + button('build', 'Hide & rebuild'),
    choice: button('build', solved ? 'Hide & rebuild' : 'Skip to rebuild'),
    build: button('check', 'Check sentence', selected.length !== 4) + button('study', 'Review model'),
    reveal: button('transfer', 'Try a new subject') + button('build', 'Rebuild again'),
    transfer: button('check-transfer', 'Check form') + button('study', 'Review model'),
    result: button('next', 'Another variation') + button('study', 'Review model'),
  })[phase]
  view.querySelector('#verb').addEventListener('change', (event) => {
    const hadFocus = document.activeElement === event.target
    verbIndex = Number(event.target.value)
    phase = 'study'
    attempt = 0
    selected = []; feedback = ''; solved = false
    render(false)
    if (hadFocus) view.querySelector('#verb').focus()
  })
  view.querySelector('details')?.addEventListener('toggle', stopSpeech)
  if (focus) view.querySelector('h1').focus()
}
function act(action) {
  const forms = verbs[verbIndex].tenses[0].forms
  if (action === 'check') {
    if (selected.length !== 4) return
    if (!selected.every((slot, index) => slot === index)) {
      feedback = 'Not quite. Think about who acts, the verb, then the place or expression. Undo a chunk or review the model.'
      render(false)
      view.querySelector('#feedback').focus()
      return
    }
    phase = 'reveal'; feedback = 'You rebuilt the exact model. Read it with its meaning.'
  } else if (action === 'check-transfer') {
    const input = view.querySelector('#answer')
    if (input.value.trim().normalize('NFC') !== forms[(attempt + 3) % 6].answer) {
      view.querySelector('#feedback').textContent = `Not quite. ${verbs[verbIndex].tenses[0].construction_note} Try again or review the model.`
      input.focus()
      return
    }
    phase = 'result'; feedback = 'That form fits the new subject.'
  } else {
    if (action === 'next') { attempt++; phase = 'study' } else phase = action
    selected = []; feedback = ''; solved = false
  }
  render()
}
actions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]')
  if (button && !button.disabled) act(button.dataset.action)
})
view.addEventListener('click', (event) => {
  const button = event.target.closest('[data-speak]')
  if (button) { listen(button.dataset.speak); return }
  const part = event.target.closest('[data-part]')
  const undo = event.target.closest('[data-undo]')
  const choice = event.target.closest('[data-choice]')
  if (part && !part.disabled) selected.push(Number(part.dataset.part))
  else if (undo) selected.splice(Number(undo.dataset.undo), 1)
  else if (choice && !choice.disabled) {
    const verb = verbs[verbIndex]
    const target = verb.tenses[0].forms[(attempt + 1) % 6]
    solved = choice.dataset.choice === target.answer
    feedback = solved ? `That fits: ${sentence(target.chunks)} ${target.meaning}` :
      `Not quite. Match ${target.chunks[0]} with its verb form. ${verb.tenses[0].construction_note} Try again.`
  } else return
  render(false)
  if (choice) {
    view.querySelector('#feedback').focus()
  } else if (part) {
    const next = view.querySelector('[data-part]:not(:disabled)')
    if (next) next.focus()
    else actions.querySelector('[data-action="check"]').focus()
  } else if (undo) {
    const placed = view.querySelector('[data-undo]')
    if (placed) placed.focus()
    else view.querySelector('[data-part]:not(:disabled)').focus()
  }
})
view.addEventListener('keydown', (event) => {
  if (event.target.id === 'answer' && event.key === 'Enter') act('check-transfer')
})
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech() })
window.addEventListener('pagehide', stopSpeech)
async function boot() {
  try { validateVerbs(verbs); render(false); notice() }
  catch (error) { console.error(error); view.textContent = error.message; return }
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
    } catch (error) { console.error('Verb Memory offline installation failed', error); notices.push('Offline saving unavailable. Stay online for reloads.'); notice() }
  } else { notices.push('Offline saving unavailable in this browser.'); notice() }
}
boot()
