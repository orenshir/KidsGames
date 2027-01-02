const CACHE_NAME = 'french-scroll-v27'
const CACHE_PREFIX = 'french-scroll-'
const CORE = ['./', './index.html', './app.js', './content.js', './topics.js', './styles.css', './manifest.json', './icon-192.png', './icon-512.png',
  '../petit-ancrage/puzzles.json', '../petit-ancrage/content.js', '../petit-ancrage/speech.js', '../petit-ancrage/dom.js',
  '../petit-ancrage/explanations.css', '../petit-ancrage/speech-settings.js', '../petit-ancrage/speech-settings.css']
const coreURLs = new Set(CORE.map((path) => new URL(path, self.registration.scope).href))
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) =>
    key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !coreURLs.has(event.request.url)) return
  event.respondWith(caches.open(CACHE_NAME).then(async (cache) => (await cache.match(event.request)) || fetch(event.request)))
})
