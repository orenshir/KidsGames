const CACHE_NAME = 'verb-patterns-v21'
const CACHE_PREFIX = 'verb-patterns-'
const CORE = ['./', './index.html', './app.js', './content.js', './styles.css', './manifest.json', './icon-192.png', './icon-512.png',
  '../petit-ancrage/dom.js', '../petit-ancrage/puzzle.js', '../petit-ancrage/explanations.css', '../petit-ancrage/speech-settings.js', '../petit-ancrage/speech-settings.css', '../petit-ancrage/speech.js']
const coreURLs = new Set(CORE.map((path) => new URL(path, self.registration.scope).href))
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) =>
    key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      (!url.href.startsWith(self.registration.scope) && !coreURLs.has(url.href))) return
  event.respondWith(caches.open(CACHE_NAME).then(async (cache) => (await cache.match(event.request)) || fetch(event.request)))
})
