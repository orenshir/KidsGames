import { createSpeaker } from './speech.js'

const STORAGE_KEY = 'kids-games-speech-rate-v1'
const rates = [0.5, 0.75, 1, 1.25]

// Navigation, the settings menu and speech shared by every app.
export function createAppShell({ announce = () => {}, onMenuOpen = () => {} } = {}) {
  let rate = 0.75
  let notice = ''
  const { stopSpeech, listen } = createSpeaker({ announce, getRate: () => rate })

  function load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved !== null && !rates.includes(Number(saved))) throw new Error('Invalid speech rate.')
      rate = saved === null ? 0.75 : Number(saved)
      notice = ''
    } catch (error) {
      console.error('Could not load speech speed', error)
      notice = 'Could not load saved speech speed. You can still change it for this session.'
      announce(notice)
    }
  }
  load()
  const dialog = document.createElement('dialog')
  dialog.id = 'menu'
  dialog.className = 'app-menu'
  dialog.setAttribute('aria-labelledby', 'app-menu-title')
  // The marker keeps installed (standalone) launches on the directory.
  dialog.innerHTML = `<h2 id="app-menu-title">Menu</h2>
    <a class="app-menu-link" href="../?directory=1">All French apps</a>
    <p class="directory-offline-notice" role="status"></p>
    <label for="speech-rate">Speech speed</label>
    <select id="speech-rate">
      <option value="0.5">0.5× · Very slow</option>
      <option value="0.75">0.75× · Slow (default)</option>
      <option value="1">1× · Normal</option>
      <option value="1.25">1.25× · Faster</option>
    </select>
    <p>Applies to speech in all French apps. The exact pace depends on your device's voice.</p>
    <p class="app-menu-notice" role="status"></p>
    <div class="app-menu-extras"></div>
    <button type="button" class="app-menu-close">Back to practice</button>`
  document.body.append(dialog)
  const select = dialog.querySelector('select')
  const status = dialog.querySelector('.app-menu-notice')
  const directoryStatus = dialog.querySelector('.directory-offline-notice')
  const extras = document.querySelector('[data-menu-extras]')
  if (extras) {
    dialog.querySelector('.app-menu-extras').append(...extras.children)
    extras.remove()
  }
  const closeMenu = () => { if (dialog.open) dialog.close() }
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-app-menu]')) return
    onMenuOpen()
    stopSpeech()
    select.value = String(rate)
    status.textContent = notice
    if (!dialog.open) dialog.showModal()
  })
  select.addEventListener('change', () => {
    const next = Number(select.value)
    if (!rates.includes(next)) {
      select.value = String(rate)
      status.textContent = 'Choose one of the available speech speeds.'
      announce(status.textContent)
      return
    }
    stopSpeech()
    rate = next
    try {
      localStorage.setItem(STORAGE_KEY, String(rate))
      notice = 'Speech speed saved on this device.'
    } catch (error) {
      console.error('Could not save speech speed', error)
      notice = 'Could not save speech speed. It applies for this session only.'
    }
    status.textContent = notice
    announce(notice)
  })
  dialog.querySelector('.app-menu-close').addEventListener('click', closeMenu)
  dialog.addEventListener('cancel', stopSpeech)
  dialog.addEventListener('close', stopSpeech)
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    load()
    select.value = String(rate)
    status.textContent = notice
  })
  window.addEventListener('popstate', closeMenu)
  window.addEventListener('pagehide', stopSpeech)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeech() })

  // A directly installed app has never visited the directory, so save it for offline "All French apps".
  // Waiting for the app's own worker keeps `ready` and page control with the app.
  const reportDirectoryFailure = (error) => {
    console.warn('App directory offline saving failed', error)
    directoryStatus.textContent = 'Directory offline saving unavailable. Open All French apps online.'
    announce(directoryStatus.textContent)
  }
  if (!navigator.serviceWorker) reportDirectoryFailure(new Error('Service workers unavailable.'))
  else navigator.serviceWorker.ready.then(async () => {
    const registration = await navigator.serviceWorker.register('../sw.js', { scope: '../' })
    const worker = registration.installing || registration.waiting
    if (!worker) {
      if (!registration.active) throw new Error('Directory worker unavailable.')
      return
    }
    await new Promise((resolve, reject) => {
      const check = () => {
        if (worker.state === 'installed' || worker.state === 'activated') {
          worker.removeEventListener('statechange', check)
          resolve()
        } else if (worker.state === 'redundant') {
          worker.removeEventListener('statechange', check)
          reject(new Error('Directory worker installation failed.'))
        }
      }
      worker.addEventListener('statechange', check)
      check()
    })
  }).catch(reportDirectoryFailure)

  // The top-left control goes up one level: to the app directory from an app's first screen.
  function setAtHome(atHome) {
    document.querySelector('[data-apps]').hidden = !atHome
    document.querySelector('[data-app-home]').hidden = atHome
  }

  return { listen, stopSpeech, closeMenu, setAtHome }
}
