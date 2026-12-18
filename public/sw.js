const CACHE = 'contrilab-shell-v2'

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const response = await fetch('/index.html', { cache: 'reload' })
    if (!response.ok) throw new Error('The ContriLab application shell could not be cached.')
    const html = await response.clone().text()
    await cache.put('/index.html', response.clone())
    await cache.put('/', response.clone())

    const assetUrls = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
      .map(([, asset]) => new URL(asset, self.location.origin))
      .filter((asset) => asset.origin === self.location.origin)
    await Promise.all(assetUrls.map(async (asset) => {
      const assetResponse = await fetch(asset.href, { cache: 'reload' })
      if (!assetResponse.ok) throw new Error(`Could not cache application asset: ${asset.pathname}`)
      await cache.put(asset.href, assetResponse)
    }))
  })())
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter((key) => key.startsWith('contrilab-shell-') && key !== CACHE)
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const requestUrl = new URL(event.request.url)
  if (requestUrl.origin !== self.location.origin || requestUrl.pathname.startsWith('/api/')) return

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request)
        if (response.ok) {
          const cache = await caches.open(CACHE)
          await cache.put('/index.html', response.clone())
        }
        return response
      } catch {
        return (await caches.match('/index.html')) || Response.error()
      }
    })())
    return
  }

  event.respondWith((async () => {
    const cached = await caches.match(event.request)
    if (cached) return cached
    try {
      const response = await fetch(event.request)
      if (response.ok) {
        const cache = await caches.open(CACHE)
        await cache.put(event.request, response.clone())
      }
      return response
    } catch {
      return Response.error()
    }
  })())
})
