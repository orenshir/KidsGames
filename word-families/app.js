import { items, validateItems } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let index = 0
let phase = 'study'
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
function render(focus = true) {
  const item = items[index]
  view.innerHTML = `<h1 tabindex="-1">${phase === 'recall' ? 'Say the French' : phase === 'reveal' ? 'Compare your answer' : 'Study a word or expression'}</h1>
    <label for="item">Choose any item</label><select id="item">${items.map((entry, slot) =>
      `<option value="${slot}" ${slot === index ? 'selected' : ''}>${escape(entry.meaning)}</option>`).join('')}</select>
    <p class="prompt">${escape(item.meaning)}</p>
    ${phase === 'recall' ? '<p>Think or say the answer. Reveal whenever you are ready.</p>' : `
      <h2 lang="fr">${escape(item.surface)}</h2>
      <p lang="fr">${escape(item.example.fr)}</p><p>${escape(item.example.en)}</p>
      ${item.morphemes ? `<details><summary>Word parts · morphemes</summary><p>These are meaning and grammar parts, not syllable divisions.</p>${item.morphemes.map((part) =>
        `<p><strong lang="fr">${escape(part.text)}</strong> · ${escape(part.kind)}: ${escape(part.explanation)}</p>`).join('')}</details>` : ''}
      ${['word_family_ids', 'contrast_pair_ids'].map((field) => item[field]?.length ? `<p>${field === 'word_family_ids' ? 'Word family' : 'Useful contrast'}: ${item[field].map((id) =>
        `<span lang="fr">${escape(items.find((entry) => entry.id === id).surface)}</span>`).join(', ')}</p>` : '').join('')}`}
    <p>No timer. Self-assessment is a suggestion, not a mastery score.</p>`
  actions.innerHTML = phase === 'study' ? '<button data-action="hide">Hide French</button>' :
    phase === 'recall' ? '<button data-action="reveal">Reveal French</button>' :
      '<button data-action="again">Practise again</button><button data-action="remembered">Remembered</button>'
  document.querySelector('#item').addEventListener('change', (event) => {
    index = Number(event.target.value); phase = 'study'; render()
  })
  if (focus) view.querySelector('h1').focus()
}
actions.addEventListener('click', (event) => {
  const action = event.target.closest('button')?.dataset.action
  if (!action) return
  if (action === 'hide' || action === 'again') phase = 'recall'
  if (action === 'reveal') phase = 'reveal'
  if (action === 'remembered') { index = (index + 1) % items.length; phase = 'study' }
  render()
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
