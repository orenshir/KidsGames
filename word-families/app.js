import { items, validateItems } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let index = 0
let phase = 'study'
let placed = []
let feedback = ''
let built = false
let challengeRound = 0
let challengeCorrect = false
let utterance = null
let storageAvailable = true
try {
  const key = 'word-families-storage-check'
  localStorage.setItem(key, '1')
  localStorage.removeItem(key)
} catch { storageAvailable = false }
const notices = []
function notice() {
  status.textContent = [...notices, storageAvailable ? 'Practice stays in this session.' : 'Storage unavailable. Practice is session-only.'].join(' ')
}
function start(nextPhase) {
  stopSpeech()
  phase = nextPhase
  placed = []
  feedback = ''
  built = false
  challengeCorrect = false
  render()
}
function partLabel(part) {
  return `<span lang="fr">${escape(part.text.trim())}</span><small>${escape(part.kind)}</small>`
}
function stopSpeech() {
  if (!utterance) return
  utterance = null
  window.speechSynthesis.cancel()
}
function speaker(text, label) {
  return `<button class="speaker" data-speak="${escape(text)}" aria-label="${escape(label)}" title="${escape(label)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`
}
function speak(text) {
  stopSpeech()
  const note = view.querySelector('#speech-note')
  const report = (message) => { note.textContent = message; note.hidden = false }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    report('Speech is unavailable. You can still read the French aloud.')
    return
  }
  try {
    const voices = window.speechSynthesis.getVoices().filter((voice) =>
      voice.localService && /^fr(?:[-_]|$)/i.test(voice.lang))
    const voice = voices.find((entry) => /^fr[-_]CA$/i.test(entry.lang)) || voices[0]
    if (!voice) {
      report('No on-device French voice is ready. Check your device speech settings and try again.')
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
    note.hidden = true
    utterance = sentence
    window.speechSynthesis.speak(sentence)
  } catch {
    stopSpeech()
    report('Speech is unavailable right now. Check your device speech settings and try again.')
  }
}
function render(focus = true) {
  const item = items[index]
  const family = [item, ...item.word_family_ids.map((id) => items.find((entry) => entry.id === id))]
  const target = family[1 + challengeRound % (family.length - 1)]
  const shift = (index + challengeRound) % family.length
  const choices = [...family.slice(shift), ...family.slice(0, shift)]
  view.innerHTML = `<h1 tabindex="-1">${phase === 'build' ? 'Build the French' : phase === 'recall' ? 'Say the French' : phase === 'reveal' ? 'Compare your answer' : phase === 'challenge' ? 'Family detective' : 'Notice the word parts'}</h1>
    <label for="item">Choose a word</label><select id="item">${items.map((entry, slot) =>
      `<option value="${slot}" ${slot === index ? 'selected' : ''}>${escape(entry.meaning)}</option>`).join('')}</select>
    ${phase === 'challenge' ? `
      <p>Clue: <strong lang="fr">${escape(item.surface)}</strong> means ${escape(item.meaning)}.</p>
      <p class="prompt">Which means “${escape(target.meaning)}”?</p>
      <div class="choices" aria-label="Family choices">${choices.map((choice) =>
        `<button data-choice="${escape(choice.id)}" ${challengeCorrect ? 'disabled' : ''} lang="fr">${escape(choice.surface)}</button>`).join('')}</div>
      <div class="feedback-row"><p id="feedback" role="status">${feedback}</p>${challengeCorrect ? speaker(`${target.surface}. ${target.example.fr}`, 'Hear the correct form and example') : ''}</div>` : `
    <p class="prompt">${escape(item.meaning)}</p>
    ${phase === 'build' ? `
      <p>Tap the parts in order. Tap a placed part to undo.</p>
      <div class="parts assembled" aria-label="Your word">${placed.length ? placed.map((slot) =>
        `<button data-undo="${slot}" ${built ? 'disabled' : ''}>${partLabel(item.morphemes[slot])}</button>`).join('') : '<span>Your word goes here</span>'}</div>
      <div class="parts bank" aria-label="Word parts">${item.morphemes.map((part, slot) => ({ part, slot })).reverse().map(({ part, slot }) =>
        `<button data-part="${slot}" ${placed.includes(slot) || built ? 'disabled' : ''}>${partLabel(part)}</button>`).join('')}</div>
      <p id="feedback" role="status">${escape(feedback)}</p>` :
      phase === 'recall' ? '<p>Think or say the French. Then reveal and compare.</p>' : `
      <div class="spoken-row"><h2 lang="fr">${escape(item.surface)}</h2>${speaker(item.surface, 'Hear the French form')}</div>
      ${item.morphemes ? `<div class="parts model" aria-label="Word parts">${item.morphemes.map((part) =>
        `<span><strong lang="fr">${escape(part.text.trim())}</strong><small>${escape(part.kind)}</small></span>`).join('')}</div>
        <p class="instruction">Same stem, changing endings. ${escape(item.morphemes.at(-1).explanation)} Say it and trace it with your finger.</p>` : ''}
      <details><summary>Meaning, pattern &amp; family</summary>
        <div class="spoken-row"><p lang="fr">${escape(item.example.fr)}</p>${speaker(item.example.fr, 'Hear the example sentence')}</div><p>${escape(item.example.en)}</p>
        ${item.morphemes ? `<p>These are meaning and grammar parts, not syllables.</p>${item.morphemes.map((part) =>
          `<p><strong lang="fr">${escape(part.text.trim())}</strong>: ${escape(part.explanation)}</p>`).join('')}` : ''}
        ${['word_family_ids', 'contrast_pair_ids'].map((field) => item[field]?.length ? `<p>${field === 'word_family_ids' ? 'Same stem, different forms' : 'Useful contrast'}: ${item[field].map((id) => {
          const related = items.find((entry) => entry.id === id)
          return `<span lang="fr">${escape(related.surface)}</span> (${escape(related.meaning)})`
        }).join(', ')}</p>` : '').join('')}
      </details>`}`}
    <p id="speech-note" role="status" hidden></p>`
  actions.innerHTML = phase === 'study' ? `${item.morphemes ? '<button data-action="build">Build French</button>' : ''}<button data-action="hide">Hide French</button>` :
    phase === 'build' ? `${built ? '' : `<button data-action="check" ${placed.length !== item.morphemes.length ? 'disabled' : ''}>Check word</button>`}<button data-action="hide">Hide French</button>` :
    phase === 'recall' ? '<button data-action="reveal">Reveal French</button>' :
    phase === 'challenge' ? `${challengeCorrect ? '<button data-action="another">Another clue</button>' : ''}<button data-action="back">Back to word</button>` :
      '<button data-action="again">Practise again</button><button data-action="challenge">Family detective</button><button data-action="next">Next word</button>'
  document.querySelector('#item').addEventListener('change', (event) => {
    index = Number(event.target.value); challengeRound = 0; start('study')
  })
  if (focus) view.querySelector('h1').focus()
}
view.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (button && button.dataset.speak !== undefined) {
    speak(button.dataset.speak)
    return
  }
  if (button && !button.disabled && phase === 'challenge' && button.dataset.choice !== undefined) {
    stopSpeech()
    const item = items[index]
    const target = items.find((entry) => entry.id === item.word_family_ids[challengeRound % item.word_family_ids.length])
    const choice = items.find((entry) => entry.id === button.dataset.choice)
    challengeCorrect = choice.id === target.id
    feedback = challengeCorrect
      ? `Yes! <span lang="fr">${escape(target.surface)}</span> means ${escape(target.meaning)}. ${escape(target.morphemes.at(-1).explanation)} <span lang="fr">${escape(target.example.fr)}</span> (${escape(target.example.en)})`
      : `<span lang="fr">${escape(choice.surface)}</span> means ${escape(choice.meaning)}. Look for “${escape(target.meaning)}” and try again.`
    render(false)
    view.querySelector('#feedback').setAttribute('tabindex', '-1')
    view.querySelector('#feedback').focus()
    return
  }
  if (!button || button.disabled || phase !== 'build' || built) return
  if (button.dataset.part !== undefined) placed.push(Number(button.dataset.part))
  else if (button.dataset.undo !== undefined) placed = placed.filter((slot) => slot !== Number(button.dataset.undo))
  else return
  feedback = ''
  render(false)
  const nextButton = view.querySelector('.bank button:not(:disabled)') || actions.querySelector('[data-action="check"]')
  nextButton.focus()
})
view.addEventListener('toggle', (event) => {
  if (event.target.matches('details') && !event.target.open) stopSpeech()
}, true)
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech() })
window.addEventListener('pagehide', stopSpeech)
actions.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button || button.disabled) return
  const action = button.dataset.action
  if (action === 'build') start('build')
  if (action === 'hide' || action === 'again') start('recall')
  if (action === 'reveal') start('reveal')
  if (action === 'challenge') { challengeRound = 0; start('challenge') }
  if (action === 'another') { challengeRound++; start('challenge') }
  if (action === 'back') start('reveal')
  if (action === 'next') { index = (index + 1) % items.length; challengeRound = 0; start('study') }
  if (action === 'check') {
    const item = items[index]
    built = placed.map((slot) => item.morphemes[slot].text).join('') === item.surface
    feedback = built ? 'The parts fit. Say the word, then try it from memory.' : 'Not quite. Put the subject first (if there is one), then the stem and ending. Tap a part to try again.'
    render(false)
    view.querySelector('#feedback').setAttribute('tabindex', '-1')
    view.querySelector('#feedback').focus()
  }
})
async function boot() {
  try { validateItems(items); render(false); notice() }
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
