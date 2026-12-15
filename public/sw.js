// From ai-human-scanner. The app shell is cached per build; the face model and WASM are cached on first use
// and kept until those files change, so face analysis works offline after the first time. Web only.
// vite.config.js replaces both ids at build time.
const APP_CACHE = 'modu-facegunghap-app-__BUILD_ID__'
const RUNTIME_CACHE = 'modu-facegunghap-runtime-__RUNTIME_ID__'
const root = new URL(self.registration.scope)
const isAppShell = url => url.pathname === root.pathname || url.pathname === root.pathname + 'index.html'
const isRuntimeFile = url => ['models/', 'wasm/'].some(dir => url.pathname.startsWith(root.pathname + dir))
self.addEventListener('install', event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll([root.href, new URL('art/app-mark.svg', root).href])))
  self.skipWaiting()
})
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key !== APP_CACHE && key !== RUNTIME_CACHE).map(key => caches.delete(key)))), self.clients.claim()]))
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return
  // The version file must describe the page that is actually being served, so it is never cached.
  if (url.pathname === root.pathname + 'ota-version.json') return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok && isAppShell(url)) { const copy = response.clone(); event.waitUntil(caches.open(APP_CACHE).then(cache => cache.put(root.href, copy))) }
      return response
    }).catch(() => caches.match(root.href)))
    return
  }
  const cacheName = isRuntimeFile(url) ? RUNTIME_CACHE : APP_CACHE
  event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(cacheName).then(cache => cache.put(request, copy))) }
    return response
  })))
})
