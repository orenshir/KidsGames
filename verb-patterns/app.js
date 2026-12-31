import { verbs, validateVerbs } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let phase = 'study'
let attempt = 0
const notices = []
let storageAvailable = true
try {
  localStorage.setItem('verb-patterns-storage-check', '1')
  localStorage.removeItem('verb-patterns-storage-check')
} catch { storageAvailable = false }
function notice() {
  status.textContent = [...notices, storageAvailable ? 'Practice stays in this session.' : 'Storage unavailable. Practice is session-only.'].join(' ')
}
function render(focus = true) {
  const verb = verbs[0]
  const tense = verb.tenses[0]
  const masked = new Set([attempt % 6, (attempt + 3) % 6])
  view.innerHTML = `<h1 tabindex="-1"><span lang="fr">${escape(verb.infinitive)}</span> · ${escape(verb.meaning)}</h1>
    <h2>${escape(tense.label)}</h2><p>${escape(tense.construction_note)}</p>
    <p>${phase === 'recall' ? 'Think or say both missing forms. Reveal when ready.' : phase === 'reveal' ? 'Compare both answers with the complete table.' : 'Study the six complete forms, then hide two.'}</p>
    <table><caption>One verb, one tense</caption><thead><tr><th scope="col">Subject</th><th scope="col">Form</th></tr></thead><tbody>
      ${tense.forms.map((form, index) => `<tr><th scope="row" lang="fr">${escape(form.subject)}</th><td ${phase === 'recall' && masked.has(index) ? '' : 'lang="fr"'}>${phase === 'recall' && masked.has(index) ? '<span class="missing">Missing form</span>' : escape(form.answer)}</td></tr>`).join('')}
    </tbody></table>
    ${phase === 'recall' ? '' : `<details><summary>Stem and endings</summary>${tense.forms.map((form) =>
      `<p><span lang="fr">${escape(form.subject)} ${escape(form.answer)}</span>: ${form.segments ? form.segments.map((part) =>
        `<span lang="fr">${escape(part.text)}</span> (${escape(part.label)})`).join(' + ') : 'Complete authored form'}</p>`).join('')}</details>`}`
  actions.innerHTML = `<button>${phase === 'recall' ? 'Reveal complete table' : phase === 'reveal' ? 'Try two more cells' : 'Hide two forms'}</button>`
  if (focus) view.querySelector('h1').focus()
}
actions.addEventListener('click', () => {
  if (phase === 'recall') phase = 'reveal'
  else { if (phase === 'reveal') attempt++; phase = 'recall' }
  render()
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
