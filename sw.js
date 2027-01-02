const CACHE_NAME = 'kidsgames-directory-v11'
const CORE = ['./', './?directory=1', './index.html', './directory.css', './directory.js',
  './manifest.json', './directory.webmanifest', './icon-192.png', './icon-512.png']
const coreURLs = new Set(CORE.map((path) => new URL(path, self.registration.scope).href))

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !coreURLs.has(event.request.url)) return
  event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
    const cached = await cache.match(event.request)
    return cached || fetch(event.request)
  }))
})
