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
  phase = nextPhase
  placed = []
  feedback = ''
  built = false
  render()
}
function partLabel(part) {
  return `<span lang="fr">${escape(part.text.trim())}</span><small>${escape(part.kind)}</small>`
}
function render(focus = true) {
  const item = items[index]
  view.innerHTML = `<h1 tabindex="-1">${phase === 'build' ? 'Build the French' : phase === 'recall' ? 'Say the French' : phase === 'reveal' ? 'Compare your answer' : 'Notice the word parts'}</h1>
    <label for="item">Choose a word</label><select id="item">${items.map((entry, slot) =>
      `<option value="${slot}" ${slot === index ? 'selected' : ''}>${escape(entry.meaning)}</option>`).join('')}</select>
    <p class="prompt">${escape(item.meaning)}</p>
    ${phase === 'build' ? `
      <p>Tap the parts in order. Tap a placed part to undo.</p>
      <div class="parts assembled" aria-label="Your word">${placed.length ? placed.map((slot) =>
        `<button data-undo="${slot}" ${built ? 'disabled' : ''}>${partLabel(item.morphemes[slot])}</button>`).join('') : '<span>Your word goes here</span>'}</div>
      <div class="parts bank" aria-label="Word parts">${item.morphemes.map((part, slot) => ({ part, slot })).reverse().map(({ part, slot }) =>
        `<button data-part="${slot}" ${placed.includes(slot) || built ? 'disabled' : ''}>${partLabel(part)}</button>`).join('')}</div>
      <p id="feedback" role="status">${escape(feedback)}</p>` :
      phase === 'recall' ? '<p>Think or say the French. Then reveal and compare.</p>' : `
      <h2 lang="fr">${escape(item.surface)}</h2>
      ${item.morphemes ? `<div class="parts model" aria-label="Word parts">${item.morphemes.map((part) =>
        `<span><strong lang="fr">${escape(part.text.trim())}</strong><small>${escape(part.kind)}</small></span>`).join('')}</div>
        <p class="instruction">Keep the stem; change the ending. Say the word while tracing it with your finger.</p>` : ''}
      <details><summary>Meaning, pattern &amp; family</summary>
        <p lang="fr">${escape(item.example.fr)}</p><p>${escape(item.example.en)}</p>
        ${item.morphemes ? `<p>These are meaning and grammar parts, not syllables.</p>${item.morphemes.map((part) =>
          `<p><strong lang="fr">${escape(part.text.trim())}</strong>: ${escape(part.explanation)}</p>`).join('')}` : ''}
        ${['word_family_ids', 'contrast_pair_ids'].map((field) => item[field]?.length ? `<p>${field === 'word_family_ids' ? 'Same stem, different forms' : 'Useful contrast'}: ${item[field].map((id) => {
          const related = items.find((entry) => entry.id === id)
          return `<span lang="fr">${escape(related.surface)}</span> (${escape(related.meaning)})`
        }).join(', ')}</p>` : '').join('')}
      </details>`}`
  actions.innerHTML = phase === 'study' ? `${item.morphemes ? '<button data-action="build">Build French</button>' : ''}<button data-action="hide">Hide French</button>` :
    phase === 'build' ? `${built ? '' : `<button data-action="check" ${placed.length !== item.morphemes.length ? 'disabled' : ''}>Check word</button>`}<button data-action="hide">Hide French</button>` :
    phase === 'recall' ? '<button data-action="reveal">Reveal French</button>' :
      '<button data-action="again">Practise again</button><button data-action="next">Next word</button>'
  document.querySelector('#item').addEventListener('change', (event) => {
    index = Number(event.target.value); start('study')
  })
  if (focus) view.querySelector('h1').focus()
}
view.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button || button.disabled || phase !== 'build' || built) return
  if (button.dataset.part !== undefined) placed.push(Number(button.dataset.part))
  else if (button.dataset.undo !== undefined) placed = placed.filter((slot) => slot !== Number(button.dataset.undo))
  else return
  feedback = ''
  render(false)
  const nextButton = view.querySelector('.bank button:not(:disabled)') || actions.querySelector('[data-action="check"]')
  nextButton.focus()
})
actions.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button || button.disabled) return
  const action = button.dataset.action
  if (action === 'build') start('build')
  if (action === 'hide' || action === 'again') start('recall')
  if (action === 'reveal') start('reveal')
  if (action === 'next') { index = (index + 1) % items.length; start('study') }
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
