const CACHE_NAME = 'namib-shell-v1'
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './namib-icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    const htmlResponse = await fetch('./index.html')
    const html = await htmlResponse.clone().text()
    await cache.put('./index.html', htmlResponse)
    const assets = Array.from(html.matchAll(/(?:src|href)="([^\"]+\.(?:js|css)(?:\?[^\"]*)?)"/g), (match) => match[1])
    await cache.addAll([...APP_SHELL, ...assets])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy))
      return response
    }).catch(async () => (await caches.match('./index.html')) || (await caches.match('./'))))
    return
  }

  event.respondWith((async () => {
    const cached = await caches.match(request)
    if (cached) {
      event.waitUntil(fetch(request).then((response) => response.ok ? caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone())) : undefined).catch(() => {}))
      return cached
    }
    try {
      const response = await fetch(request)
      if (response.ok) await caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
      return response
    } catch {
      return new Response('Resource unavailable offline', { status: 504, statusText: 'Gateway Timeout' })
    }
  })())
})
