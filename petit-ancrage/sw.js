const CACHE_NAME = 'petit-ancrage-v48'
const CACHE_PREFIX = 'petit-ancrage-'
const CORE = [
  './', './index.html', './styles.css', './explanations.css', './app.js', './puzzles.json',
  './dom.js', './content.js', './puzzle.js', './progress.js', './audio.js', './views.js',
  './speech-settings.js', './speech-settings.css', './speech.js',
  './manifest.json', './icon-192.png', './icon-512.png', './tools/make-icons.html',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return
  event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
    const cached = await cache.match(request)
    if (cached) return cached
    try {
      const response = await fetch(request)
      if (response.ok && response.type === 'basic') await cache.put(request, response.clone())
      return response
    } catch {
      if (request.mode === 'navigate') {
        const shell = await cache.match(new URL('./index.html', self.registration.scope))
        if (shell) return shell
      }
      return Response.error()
    }
  }))
})
