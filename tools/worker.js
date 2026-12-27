// The build inserts a fingerprint and only files from this web release.
const scope = self.registration.scope
const prefix = 'starhop-crew:' + scope + ':'
const version = prefix + '__VERSION__'
const files = new Set(__PRECACHE__.map((file) => new URL(file, scope).href))

self.addEventListener('install', (event) => {
  // addAll commits the whole release or nothing. Never activate a partial game.
  const list = [...files].map(
    (url) => new Request(url, { cache: url.startsWith(scope + 'app/') ? 'force-cache' : 'no-cache' }),
  )
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(list)))
})

self.addEventListener('message', (event) => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})

// Safari's media player can ask for just a few bytes of a cached track.
async function audioRange(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2])) return response
  const bytes = await response.arrayBuffer()
  const size = bytes.byteLength
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const last = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (start > last) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  const headers = new Headers(response.headers)
  headers.delete('Content-Encoding')
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Range', 'bytes ' + start + '-' + last + '/' + size)
  headers.set('Content-Length', String(last - start + 1))
  return new Response(bytes.slice(start, last + 1), { status: 206, headers })
}

async function serve(request, url) {
  const cache = await caches.open(version)
  const response = await cache.match(url)
  if (!response) {
    const fresh = await fetch(request)
    if (fresh.status === 200 && !fresh.redirected) await cache.put(url, fresh.clone()).catch(() => {})
    return fresh
  }
  const range = request.headers.get('range')
  return range && url.endsWith('.mp3') ? audioRange(response, range) : response
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') url.search = ''
  url.hash = ''
  const key = url.href === scope ? scope + 'index.html' : url.href
  if (files.has(key)) event.respondWith(serve(request, key))
})
