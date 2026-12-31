const directoryLaunch = new URLSearchParams(window.location.search).get('directory') === '1'
if (!directoryLaunch && (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)) {
  window.location.replace('./petit-ancrage/')
} else if ('serviceWorker' in navigator) {
  const reportFailure = (error) => {
    console.error('App directory offline saving failed', error)
    document.querySelector('#status').textContent = 'Directory offline saving unavailable. You can still open each app online.'
  }
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((registration) => {
    const observeInstallation = () => {
      const worker = registration.installing
      if (!worker) return
      const check = () => {
        if (worker.state === 'redundant') reportFailure(new Error('Offline installation failed.'))
        if (worker.state === 'redundant' || worker.state === 'activated') {
          worker.removeEventListener('statechange', check)
        }
      }
      worker.addEventListener('statechange', check)
      check()
    }
    registration.addEventListener('updatefound', observeInstallation)
    observeInstallation()
  }).catch(reportFailure)
}
