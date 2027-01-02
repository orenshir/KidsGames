import { verbs, validateVerbs, sentence } from './content.js'
import { escape, explanationMarkup } from '../petit-ancrage/dom.js'
import { createSpeechSettings } from '../petit-ancrage/speech-settings.js'
import { shuffle } from '../petit-ancrage/puzzle.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
let phase = 'home'
let attempt = 0
let verbIndex = 0
let selected = []
let feedback = ''
let solved = false
let choiceRound = 0
let practiceOrder = [0, 1, 2, 3, 4, 5]
let choiceAnswers = []
let spellingRound = 0
let spellingStep = 0
let checkRound = 0
let assisted = false
let resetPending = false
const shuffled = (values) => shuffle(values, String(Math.random()))
function prepareChoice() {
  choiceAnswers = shuffled([...new Set(verbs[verbIndex].tenses[0].forms.map((form) => form.answer))])
}
function spellingPrefixes(form) {
  const length = form.segments?.[0].text.length || form.answer.length - 1
  return [...new Set([length, Math.floor(length / 2), 0])]
}
const progressKey = 'verb-patterns-recall-v1'
let recalled = {}
const notices = []
let utterance = null
let stopWaitingForVoice = null
const speechSettings = createSpeechSettings({ stopSpeech, announce: (message) => {
  document.querySelector('#speech-settings-announcement').textContent = message
} })
let storageAvailable = true
function readSavedProgress() {
  const saved = JSON.parse(localStorage.getItem(progressKey) || '{}')
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid verb recall save.')
  const next = {}
  for (const verb of verbs) {
    if (saved[verb.id] === undefined) continue
    if (!Array.isArray(saved[verb.id])) throw new Error('Invalid verb recall subjects.')
    next[verb.id] = [...new Set(saved[verb.id].filter((id) =>
      verb.tenses[0].forms.some((form) => form.subject_id === id)))]
  }
  return next
}
try {
  recalled = readSavedProgress()
} catch (error) {
  console.error('Verb Memory could not load progress', error)
  storageAvailable = false
  notices.push('Could not load saved recall progress.')
}
function saveProgress(mutator) {
  try {
    const latest = readSavedProgress()
    mutator(latest)
    localStorage.setItem(progressKey, JSON.stringify(latest))
    recalled = latest
    storageAvailable = true
  }
  catch (error) {
    console.error('Verb Memory could not save progress', error)
    mutator(recalled)
    storageAvailable = false
  }
  notice()
}
function setSubjectProgress(verbId, subjectId, shouldRecall) {
  saveProgress((latest) => {
    const subjects = new Set(latest[verbId] || [])
    if (shouldRecall) subjects.add(subjectId)
    else subjects.delete(subjectId)
    if (subjects.size) latest[verbId] = [...subjects]
    else delete latest[verbId]
  })
}
window.addEventListener('storage', (event) => {
  if (event.key !== progressKey && event.key !== null) return
  try {
    recalled = readSavedProgress()
    storageAvailable = true
  } catch (error) {
    console.error('Verb Memory could not synchronize progress', error)
  }
  render(false)
  notice()
})
function notice() {
  status.textContent = [...notices, storageAvailable ? 'Recall checks save on this device.' : 'Progress saving unavailable. You can still practise.'].join(' ')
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
    sentence.rate = speechSettings.getRate()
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
  const button = (action, label, disabled = false) => `<button data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
  if (phase === 'home') {
    view.innerHTML = `<h1 tabindex="-1">Choose a verb</h1><p>Talk about yourself, interests and everyday activities.</p>
      <div class="verb-grid">${verbs.map((verb, index) => {
        const count = recalled[verb.id]?.length || 0
        return `<button data-verb="${index}"><strong lang="fr">${escape(verb.infinitive)}</strong>
          <span>${escape(verb.meaning)}</span><small>${count ? `${count}/6 forms recalled` : 'Not checked yet'}</small></button>`
      }).join('')}</div><p class="hint">Recalled = answered without help in a check. It is a snapshot, not mastery.</p>`
    actions.innerHTML = button('reset', resetPending ? 'Confirm reset' : 'Reset recall') +
      (resetPending ? button('cancel-reset', 'Keep progress') : '')
    if (focus) view.querySelector('h1').focus()
    return
  }
  const verb = verbs[verbIndex]
  const tense = verb.tenses[0]
  const model = tense.forms[attempt % 6]
  const practice = tense.forms[practiceOrder[choiceRound % 6]]
  const spelling = tense.forms[practiceOrder[spellingRound % 6]]
  const prefixes = spellingPrefixes(spelling)
  const prefix = spelling.answer.slice(0, prefixes[spellingStep])
  const transfer = tense.forms[(attempt + checkRound + 3) % 6]
  const bank = [2, 0, 3, 1].map((slot) => (slot + attempt + verbIndex) % 4)
  const hear = (text) => `<button class="speaker" data-speak="${escape(text)}" aria-label="Hear ${escape(text)}">${speakerIcon}</button>`
  const example = (form) => `<p class="sentence" lang="fr">${escape(sentence(form.chunks))}</p><p>${escape(form.meaning)}</p>${hear(sentence(form.chunks))}`
  view.innerHTML = `<h1 tabindex="-1"><span lang="fr">${escape(verb.infinitive)}</span><span class="verb-meaning"> · ${escape(verb.meaning)}</span> <button class="speaker" data-speak="${escape(verb.infinitive)}" aria-label="Hear ${escape(verb.infinitive)}" title="Hear ${escape(verb.infinitive)}">${speakerIcon}</button></h1>
    <h2>${({ study: 'Study the model', choice: `Switch the subject · ${choiceRound + 1}/6`, 'spelling-model': `Spelling model · ${spellingRound + 1}/6`, spelling: `Spelling · ${spellingRound + 1}/6 · Step ${spellingStep + 1}/${prefixes.length}`, 'spelling-result': 'Spelling practice complete', build: 'Sentence builder', reveal: 'Compare with the model', transfer: `Memory check · ${checkRound + 1}/6`, result: 'Check complete', reference: 'Forms & word-family clues' })[phase]}</h2>
    ${phase === 'study' ? `${example(model)}${explanationMarkup(tense.construction_note)}
      ${explanationMarkup('Switch all six subjects, then spell with fewer letters shown each time. Finish with a no-help check.')}` : ''}
    ${phase === 'spelling-model' ? `${example(spelling)}
      ${explanationMarkup(spelling.segments ? `Keep ${spelling.segments[0].text}- and notice the ending -${spelling.segments.slice(1).map((part) => part.text).join('')}.` : 'This form is irregular. Notice every letter, including accents.')}
      ${explanationMarkup('Read, say or finger-trace the form. Hide it, then finish the spelling with gradually less support.')}` : ''}
    ${phase === 'spelling' ? (solved ? `${example(spelling)}${explanationMarkup('Correct spelling. Next, try with fewer letters shown.')}` :
      `<p>${escape(spelling.meaning)}</p><p class="sentence" lang="fr">${escape(sentence([spelling.chunks[0], `${prefix}____`, ...spelling.chunks.slice(2)]))}</p>
      <label for="spelling-answer">${prefix ? 'Type the missing letters' : 'Type the whole verb form'}</label>
      <p id="spelling-hint">${prefix ? `Letters shown: ${escape(prefix)}. Add the rest.` : 'No letters shown. Recall the complete spelling.'}</p>
      <input id="spelling-answer" data-prefix="${escape(prefix)}" aria-describedby="spelling-hint" autocomplete="off" autocapitalize="none" spellcheck="false" lang="fr">`) : ''}
    ${phase === 'spelling-result' ? `${explanationMarkup('You practised spelling all six subject forms. Now try a fresh check without letter support. Practice alone does not record recall.')}` : ''}
    ${phase === 'reference' ? `${explanationMarkup(verb.family_note)}
      ${verb.family.map((word) => `<p><span lang="fr">${escape(word.fr)}</span> · ${escape(word.en)}</p>`).join('')}
      <table><caption>${escape(tense.label)} · vous can mean plural or polite you. Recall snapshot:</caption><tbody>${tense.forms.map((form) => `<tr><th scope="row" lang="fr">${escape(form.subject)}</th><td lang="fr">${escape(form.answer)}</td><td class="hint">${recalled[verb.id]?.includes(form.subject_id) ? 'Recalled' : 'Not yet'}</td></tr>`).join('')}</tbody></table>
      ${model.segments ? `<p>${model.segments.map((part) => `${escape(part.text)} (${escape(part.label)})`).join(' + ')}</p>` : ''}` : ''}
    ${phase === 'choice' ? `<p>${escape(practice.meaning)}</p><p class="sentence" lang="fr">${escape(sentence([practice.chunks[0], '____', ...practice.chunks.slice(2)]))}</p>
      ${explanationMarkup('Choose the form for this subject.')}<div class="bank">${choiceAnswers.map((answer) => `<button data-choice="${escape(answer)}" lang="fr" ${solved ? 'disabled' : ''}>${escape(answer)}</button>`).join('')}</div>
      ${solved ? hear(sentence(practice.chunks)) : ''}` : ''}
    ${phase === 'build' ? `<p>${escape(model.meaning)}</p>${explanationMarkup('Order the chunks. Tap a placed chunk to undo.')}
      <div class="assembled" aria-label="Your sentence">${selected.length ? selected.map((slot, index) => `<button data-undo="${index}" lang="fr">${escape(model.chunks[slot])}</button>`).join('') : '<p>Your sentence goes here.</p>'}</div>
      <div class="bank">${bank.map((slot) => `<button data-part="${slot}" lang="fr" ${selected.includes(slot) ? 'disabled' : ''}>${escape(model.chunks[slot])}</button>`).join('')}</div>` : ''}
    ${phase === 'reveal' ? `${example(model)}${explanationMarkup(tense.construction_note)}` : ''}
    ${phase === 'transfer' ? (solved ? `${example(transfer)}${explanationMarkup(assisted ? 'Practised with help. Try a fresh check to recall this form independently.' : 'Recalled without help. Saved on this device when storage is available.')}` :
      `<p>${escape(transfer.meaning)}</p><p class="sentence" lang="fr">${escape(sentence([transfer.chunks[0], '____', ...transfer.chunks.slice(2)]))}</p>
        <label for="answer">Type the missing verb form</label><input id="answer" autocomplete="off" autocapitalize="none" spellcheck="false" lang="fr">${explanationMarkup('No word bank. Review is always available.')}`) : ''}
    ${phase === 'result' ? `<p>${recalled[verb.id]?.length || 0}/6 forms recalled without help.</p>
      ${explanationMarkup(`Review next: ${tense.forms.filter((form) => !recalled[verb.id]?.includes(form.subject_id)).map((form) => form.subject).join(', ') || 'none from this check'}.`)}
      ${explanationMarkup('This is a recall snapshot, not a mastery claim. Revisit the model or retry any forms that needed help.')}` : ''}
    <div id="feedback" role="status" tabindex="-1">${explanationMarkup(feedback)}</div><p id="speech-note" class="speech-note" role="status"></p>`
  if (['build', 'transfer', 'spelling'].includes(phase) || (phase === 'choice' && !solved)) view.querySelector('h1 [data-speak]').remove()
  actions.innerHTML = ({
    study: button('choice', 'Play memory games') + button('start-check', 'Check my memory'),
    reference: button('study', 'Back to model'),
    choice: button('next-choice', 'Next subject', !solved) + button('build', 'Sentence builder'),
    'spelling-model': button('hide-spelling', 'Hide & spell') + button('start-check', 'Check my memory'),
    spelling: solved ? button('next-spelling', spellingStep < prefixes.length - 1 ? 'Less support' : spellingRound === 5 ? 'Finish spelling' : 'Next subject') :
      button('check-spelling', 'Check spelling') + button('review-spelling', 'Review this form'),
    'spelling-result': button('start-check', 'Check my memory') + button('start-spelling', 'Spell again'),
    build: button('check', 'Check sentence', selected.length !== 4) + button('study', 'Review model'),
    reveal: button('start-check', 'Check my memory') + button('build', 'Build again'),
    transfer: solved ? button('next-check', checkRound === 5 ? 'See recall summary' : 'Next subject') :
      button('check-transfer', 'Check form') + button('help', 'Review this form'),
    result: button('start-check', 'Check again') + button('next', 'Practise again'),
  })[phase]
  if (phase === 'study') view.querySelector('#speech-note').insertAdjacentHTML('beforebegin', `<div class="bank">${button('start-spelling', 'Spelling steps')}${button('reference', 'Forms & clues')}</div>`)
  if (phase === 'reference') view.classList.add('reference')
  else view.classList.remove('reference')
  view.insertAdjacentHTML('afterbegin', `<button class="back" data-action="home">Verbs</button>`)
  if (focus) view.querySelector('h1').focus()
}
function act(action) {
  const verb = verbs[verbIndex]
  const forms = verb.tenses[0].forms
  const target = forms[(attempt + checkRound + 3) % 6]
  if (action === 'check-spelling') {
    const input = view.querySelector('#spelling-answer')
    if (!input || solved) return
    const form = forms[practiceOrder[spellingRound]]
    const prefix = form.answer.slice(0, spellingPrefixes(form)[spellingStep])
    if ((prefix + input.value.trim()).normalize('NFC').toLocaleLowerCase('fr') !== form.answer) {
      feedback = 'Not quite. Keep the shown letters and check the remaining spelling, including accents. Retry or review this form.'
      view.querySelector('#feedback').innerHTML = explanationMarkup(feedback)
      input.focus()
      return
    }
    solved = true
    feedback = 'The spelling fits this subject.'
  } else if (action === 'start-spelling') {
    practiceOrder = shuffled([0, 1, 2, 3, 4, 5])
    spellingRound = 0; spellingStep = 0
    phase = 'spelling-model'; feedback = ''; solved = false
  } else if (action === 'hide-spelling' || action === 'review-spelling') {
    phase = action === 'hide-spelling' ? 'spelling' : 'spelling-model'
    feedback = ''; solved = false
  } else if (action === 'next-spelling') {
    if (!solved) return
    if (++spellingStep === spellingPrefixes(forms[practiceOrder[spellingRound]]).length) {
      spellingRound++; spellingStep = 0
      phase = spellingRound === 6 ? 'spelling-result' : 'spelling-model'
    }
    feedback = ''; solved = false
  } else if (action === 'check') {
    if (selected.length !== 4) return
    if (!selected.every((slot, index) => slot === index)) {
      feedback = 'Not quite. Model: subject, verb, expression, full stop. Undo a chunk, compare, then retry.'
      render(false)
      view.querySelector('#feedback').focus()
      return
    }
    phase = 'reveal'; feedback = 'You rebuilt the exact model. Read it with its meaning.'
  } else if (action === 'check-transfer') {
    const input = view.querySelector('#answer')
    if (!input || solved) return
    if (input.value.trim().normalize('NFC').toLocaleLowerCase('fr') !== target.answer) {
      assisted = true
      setSubjectProgress(verb.id, target.subject_id, false)
      feedback = `Not quite. ${target.chunks[0]} needs its own verb form. Retry or review this form for the model.`
      view.querySelector('#feedback').innerHTML = explanationMarkup(feedback)
      input.focus()
      return
    }
    solved = true
    if (!assisted) {
      setSubjectProgress(verb.id, target.subject_id, true)
    }
    feedback = 'That form fits the new subject.'
  } else if (action === 'help') {
    assisted = true
    setSubjectProgress(verb.id, target.subject_id, false)
    feedback = `Model: ${sentence(target.chunks)} ${target.meaning} Read it, then try the form. This round is supported practice.`
  } else if (action === 'next-choice') {
    if (!solved) return
    choiceRound++
    if (choiceRound === 6) {
      phase = 'spelling-model'; spellingRound = 0; spellingStep = 0
    } else prepareChoice()
    selected = []; feedback = ''; solved = false
  } else if (action === 'next-check') {
    if (!solved) return
    checkRound++
    if (checkRound === 6) phase = 'result'
    feedback = ''; solved = false; assisted = false
  } else if (action === 'reset') {
    if (resetPending) { saveProgress((latest) => Object.keys(latest).forEach((id) => delete latest[id])); resetPending = false }
    else resetPending = true
  } else if (action === 'cancel-reset') {
    resetPending = false
  } else {
    if (action === 'next') { attempt++; phase = 'study' }
    else if (action === 'start-check') { checkRound = 0; assisted = false; phase = 'transfer' }
    else phase = action
    if (phase === 'choice') {
      choiceRound = 0
      practiceOrder = shuffled([0, 1, 2, 3, 4, 5])
      prepareChoice()
    }
    if (phase === 'home') { resetPending = false; view.classList.remove('reference') }
    selected = []; feedback = ''; solved = false
  }
  render()
}
actions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]')
  if (button && !button.disabled) act(button.dataset.action)
})
view.addEventListener('click', (event) => {
  const verbButton = event.target.closest('[data-verb]')
  const actionButton = event.target.closest('[data-action]')
  if (verbButton) {
    verbIndex = Number(verbButton.dataset.verb)
    phase = 'study'; attempt = 0; selected = []; feedback = ''; solved = false
    render()
    return
  }
  if (actionButton) { act(actionButton.dataset.action); return }
  const button = event.target.closest('[data-speak]')
  if (button) { listen(button.dataset.speak); return }
  const part = event.target.closest('[data-part]')
  const undo = event.target.closest('[data-undo]')
  const choice = event.target.closest('[data-choice]')
  if (part && !part.disabled) selected.push(Number(part.dataset.part))
  else if (undo) selected.splice(Number(undo.dataset.undo), 1)
  else if (choice && !choice.disabled) {
    const verb = verbs[verbIndex]
    const target = verb.tenses[0].forms[practiceOrder[choiceRound]]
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
  if (event.key !== 'Enter' || event.isComposing) return
  if (event.target.id === 'answer' || event.target.id === 'spelling-answer') {
    event.preventDefault()
    act(event.target.id === 'answer' ? 'check-transfer' : 'check-spelling')
  }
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
