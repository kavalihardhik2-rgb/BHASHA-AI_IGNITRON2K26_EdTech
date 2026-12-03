// BHASHA AI service worker: caches the app shell and read-only reference data so that saved materials
// (stored in IndexedDB) and 3D models already viewed can be opened offline. AI calls (POST /api/...) are never cached and never work offline.
const VERSION = 'bhasha-v4'
const SHELL = ['/', '/index.html', '/icon.svg', '/manifest.webmanifest']
const CACHEABLE_API = ['/api/languages', '/api/catalogue', '/api/stem/catalogue', '/api/stem/village', '/api/stem/sims',
  '/api/stem/elements', '/api/stem/formulas']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Reference data: network first, fall back to cache when offline.
  // 3D model data is cached; Shapes-lab files are not, because every slider position is a different file.
  const models3d = (url.pathname.startsWith('/api/models3d') && !url.pathname.startsWith('/api/models3d/solids')) ||
    url.pathname.startsWith('/api/stem/topics/') // STEM topic text is public and read-only, so it can be read offline
  if (url.origin === location.origin && (CACHEABLE_API.includes(url.pathname) || models3d)) {
    event.respondWith(networkFirst(req))
    return
  }
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return

  // Page navigations: network first, fall back to the cached shell (single-page app).
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then((res) => { if (res.ok) putCache('/index.html', res.clone()); return res })
      .catch(() => caches.match('/index.html')))
    return
  }

  // Static assets (hashed JS/CSS) and fonts: cache first, then network.
  if (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') putCache(req, res.clone())
        return res
      })),
    )
  }
})

function networkFirst(req) {
  return fetch(req).then((res) => { if (res.ok) putCache(req, res.clone()); return res })
    .catch(() => caches.match(req))
}

function putCache(key, res) {
  caches.open(VERSION).then((c) => c.put(key, res)).catch(() => {})
}
