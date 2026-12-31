if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => {
    console.error('App directory offline saving failed', error)
    document.querySelector('#status').textContent = 'Directory offline saving unavailable. You can still open each app online.'
  })
}
