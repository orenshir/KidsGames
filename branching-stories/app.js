import { story, validateStory } from './content.js'

const view = document.querySelector('#view')
const actions = document.querySelector('#actions')
const status = document.querySelector('#status')
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
let session = crypto.randomUUID()
let path = [story.start_scene_id]
const translations = new Set()
function save(replace = false) {
  history[replace ? 'replaceState' : 'pushState']({ storySession: session, path: [...path] }, '')
}
function translated(entry, kind, scene) {
  const key = `${scene.id}-${kind}-${entry.id}`
  const open = translations.has(key)
  return `<button class="translation" data-toggle="${key}" aria-expanded="${open}" aria-controls="en-${key}">${open ? 'Hide' : 'Show'} English</button>
    <p id="en-${key}" ${open ? '' : 'hidden'}>${escape(entry.en)}</p>`
}
function render(focus = true) {
  const scene = story.scenes.find((entry) => entry.id === path.at(-1))
  document.querySelector('#leave').hidden = !scene
  if (!scene) {
    view.innerHTML = `<h1 tabindex="-1" lang="fr">${escape(story.title)}</h1><p>${escape(story.summary)}</p><p>Read at your own pace. Show English whenever you like.</p>`
    actions.innerHTML = '<button data-action="replay">Read story</button>'
  } else {
    view.innerHTML = `<h1 tabindex="-1">${scene.ending_label ? escape(scene.ending_label) : `<span lang="fr">${escape(story.title)}</span>`}</h1>
      ${scene.sentences.map((sentence) => `<section><p lang="fr">${escape(sentence.fr)}</p>${translated(sentence, 'sentence', scene)}</section>`).join('')}
      <div class="choices">${scene.choices.map((choice) => `<section>
        <button data-choice="${escape(choice.id)}" lang="fr">${escape(choice.fr)}</button>
        ${translated(choice, 'choice', scene)}</section>`).join('')}</div>`
    actions.innerHTML = scene.ending_label ?
      '<button data-action="replay">Read again</button><button data-action="another">Choose another path</button>' :
      path.length > 1 ? '<button data-action="back">Back to previous scene</button>' : ''
  }
  view.scrollTop = 0
  if (focus) view.querySelector('h1').focus()
}
function replay() {
  session = crypto.randomUUID()
  path = [story.start_scene_id]
  translations.clear()
  save(true)
  render()
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  if (button.dataset.toggle) {
    const key = button.dataset.toggle
    const open = !translations.has(key)
    if (open) translations.add(key)
    else translations.delete(key)
    button.setAttribute('aria-expanded', String(open))
    button.textContent = `${open ? 'Hide' : 'Show'} English`
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open
    document.querySelector('#announcement').textContent = `English translation ${open ? 'shown' : 'hidden'}.`
  }
  if (button.dataset.choice) {
    const scene = story.scenes.find((entry) => entry.id === path.at(-1))
    const choice = scene.choices.find((entry) => entry.id === button.dataset.choice)
    path.push(choice.next_scene_id); save(); render()
  }
  if (button.dataset.action === 'back' || button.dataset.action === 'another') history.back()
  if (button.dataset.action === 'replay') replay()
  if (button.id === 'leave') { path = []; save(); render() }
})
window.addEventListener('popstate', (event) => {
  // Entries from before a replay or reload are rewritten in place, so newer entries stay valid.
  if (event.state?.storySession !== session) {
    path = [story.start_scene_id]
    save(true)
  } else path = [...event.state.path]
  render()
})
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
