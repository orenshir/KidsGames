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
const speechSettings = createSpeechSettings({ stopSpeech, announce: (message) => {
  document.querySelector('#announcement').textContent = message
} })
const translations = new Set()
const knownWords = new Set()
const wordKinds = {
  renard: 'thing', raisins: 'thing', parc: 'thing', chien: 'thing', arbre: 'thing',
  'l’arbre': 'thing', oiseau: 'thing', 'l’oiseau': 'thing', balle: 'thing',
  'pique-nique': 'thing', pomme: 'thing', fromage: 'thing',
  voit: 'action', saute: 'action', manger: 'action', attraper: 'action',
  repart: 'action', arrive: 'action', regarde: 'action', joue: 'action',
  lance: 'action', chante: 'action', écoute: 'action', prépare: 'action',
  choisit: 'action', partage: 'action',
}
const wordPattern = /\p{L}+(?:[’'-]\p{L}+)*/gu
function highlightWords(text) {
  let result = ''
  let end = 0
  for (const match of text.matchAll(wordPattern)) {
    result += escape(text.slice(end, match.index))
    const kind = wordKinds[match[0].toLocaleLowerCase('fr')]
    result += kind ? `<span class="word-${kind}">${escape(match[0])}</span>` : escape(match[0])
    end = match.index + match[0].length
  }
  return result + escape(text.slice(end))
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
  document.querySelector('#leave').hidden = position < 0
  if (position < 0) {
    view.innerHTML = `<h1 tabindex="-1">Choose a story</h1>${explanationMarkup('Read at your own pace. Show English whenever you like.')}
      ${stories.map((item, index) => `<section><h2 lang="fr">${escape(item.title)}</h2><p>${escape(item.summary)}</p><button data-story="${escape(item.id)}">${index === 0 ? 'Read story' : `Read <span lang="fr">${escape(item.title)}</span>`}</button></section>`).join('')}`
    actions.innerHTML = ''
  } else if (position === story.sentences.length) {
    view.innerHTML = `<h1 tabindex="-1">The end</h1><p>${escape(story.credit)}</p><p>Words you marked as known this session: ${knownWords.size}</p>`
    actions.innerHTML = '<button data-action="replay">Read again</button><button data-action="back">Review story</button>'
  } else {
    const sentence = story.sentences[position]
    const key = `${story.id}:${sentence.id}`
    const open = translations.has(key)
    const words = [...new Set((sentence.fr.match(wordPattern) || []).map((word) => word.toLocaleLowerCase('fr')))]
    view.innerHTML = `<div class="spoken-row"><h1 tabindex="-1" lang="fr">${escape(story.title)}</h1>${speaker(story.title)}</div>
      ${position === 0 ? explanationMarkup(story.model) : ''}
      <section><div class="spoken-row"><p lang="fr">${highlightWords(sentence.fr)}</p>${speaker(sentence.fr)}</div>
        <p class="word-legend"><span class="word-thing">Thing or animal</span> · <span class="word-action">Action</span> · Other words have no label.</p>
        <button class="translation" data-toggle="${escape(key)}" aria-expanded="${open}" aria-controls="translation">${open ? 'Hide' : 'Show'} English</button>
        <div id="translation" ${open ? '' : 'hidden'}><p>${escape(sentence.en)}</p>${sentence.choices ? sentence.choices.map((choice) => `<p><span lang="fr">${escape(choice.fr)}</span> — ${escape(choice.en)}</p>`).join('') : ''}</div></section>
      ${sentence.choices ? `<section><h2>Choose what happens next</h2><div class="answers">${sentence.choices.map((choice, index) => `<button data-choice="${index}" lang="fr">${escape(choice.fr)}</button>`).join('')}</div></section>` : ''}
      <section><h2>Words I know: ${knownWords.size}</h2>${explanationMarkup('Tap words you know. Your choices last only until you reload.')}
        <div class="words">${words.map((word) => `<button data-word="${escape(word)}" aria-pressed="${knownWords.has(word)}"><span lang="fr" class="${wordKinds[word] ? `word-${wordKinds[word]}` : ''}">${escape(word)}</span>${wordKinds[word] ? ` <small>${wordKinds[word] === 'thing' ? 'thing or animal' : 'action'}</small>` : ''}</button>`).join('')}</div></section>`
    actions.innerHTML = `${position > 0 ? '<button data-action="back">Previous sentence</button>' : ''}
      ${sentence.choices ? '' : `<button data-action="next">${sentence.next === null || position === story.sentences.length - 1 ? 'Finish story' : 'Next sentence'}</button>`}`
  }
  view.scrollTop = 0
  if (focus) view.querySelector('h1').focus()
}
function replay(selected = story) {
  session = crypto.randomUUID()
  story = selected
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
  if (button.dataset.word) {
    const word = button.dataset.word
    if (knownWords.has(word)) knownWords.delete(word)
    else knownWords.add(word)
    button.setAttribute('aria-pressed', String(knownWords.has(word)))
    view.querySelector('section:last-child h2').textContent = `Words I know: ${knownWords.size}`
    document.querySelector('#announcement').textContent = `${word} ${knownWords.has(word) ? 'marked known' : 'removed'}; ${knownWords.size} words marked known.`
  }
  if (button.dataset.story) replay(stories.find((item) => item.id === button.dataset.story))
  if (button.dataset.choice !== undefined) {
    const choice = story.sentences[position].choices[Number(button.dataset.choice)]
    position = story.sentences.findIndex((sentence) => sentence.id === choice.next)
    save(); render()
  }
  if (button.dataset.action === 'next') {
    const sentence = story.sentences[position]
    position = sentence.next === null ? story.sentences.length
      : sentence.next ? story.sentences.findIndex((entry) => entry.id === sentence.next) : position + 1
    save(); render()
  }
  if (button.dataset.action === 'back') history.back()
  if (button.dataset.action === 'replay') replay()
  if (button.id === 'leave') { position = -1; save(); render() }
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
  render()
})
window.addEventListener('pagehide', stopSpeech)
async function boot() {
  try { stories.forEach(validateStory); save(true); render() }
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
