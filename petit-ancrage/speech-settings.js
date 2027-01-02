const STORAGE_KEY = 'kids-games-speech-rate-v1'
const rates = [0.5, 0.75, 1, 1.25]

export function createSpeechSettings({ stopSpeech, announce }) {
  let rate = 0.75
  let notice = ''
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
  dialog.className = 'speech-settings'
  dialog.setAttribute('aria-labelledby', 'speech-settings-title')
  dialog.innerHTML = `<h2 id="speech-settings-title">Speech settings</h2>
    <label for="speech-rate">Speech speed</label>
    <select id="speech-rate">
      <option value="0.5">0.5× · Very slow</option>
      <option value="0.75">0.75× · Slow (default)</option>
      <option value="1">1× · Normal</option>
      <option value="1.25">1.25× · Faster</option>
    </select>
    <p>Applies to French and English speech in all French apps. The exact pace depends on your device's voice.</p>
    <p class="speech-settings-notice" role="status"></p>
    <button type="button" class="speech-settings-close">Back to practice</button>`
  document.body.append(dialog)
  const select = dialog.querySelector('select')
  const status = dialog.querySelector('[role="status"]')
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-speech-settings]')) return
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
  dialog.querySelector('button').addEventListener('click', () => dialog.close())
  dialog.addEventListener('cancel', stopSpeech)
  dialog.addEventListener('close', stopSpeech)
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    load()
    select.value = String(rate)
    status.textContent = notice
  })
  return { getRate: () => rate }
}
