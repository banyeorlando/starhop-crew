// The build inserts a fingerprint and only files from this web release.
const scope = self.registration.scope
const prefix = 'starhop-crew:' + scope + ':'
const version = prefix + '__VERSION__'
const files = new Map(Object.entries(__PRECACHE__).map(([file, digest]) => [new URL(file, scope).href, digest]))

// A file with a stable URL (including the two HTML entries) may have changed.
// Check bytes before carrying an asset across from any earlier release.
async function matches(response, expected) {
  if (!response || response.status !== 200 || response.redirected) return false
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return hex === expected
}

async function prepare(url, expected, current, previous) {
  for (const source of [current, ...previous]) {
    const hit = await source.match(url)
    if (!(await matches(hit, expected))) continue
    if (source !== current) await current.put(url, hit)
    return
  }
  // Reuse the browser cache on first install. A retry has a version-specific
  // URL so a stale response at a CDN edge cannot mix two builds.
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 25000)
    try {
      const request = new Request(attempt ? url + '?v=' + expected : url, {
        cache: attempt ? 'reload' : 'force-cache',
        signal: controller.signal,
      })
      const response = await fetch(request)
      if (!(await matches(response, expected))) continue
      await current.put(url, response)
      return
    } catch (error) {
      if (attempt) throw error
    } finally {
      clearTimeout(timeout)
    }
  }
  throw Error('Offline asset unavailable: ' + url)
}

async function install() {
  const current = await caches.open(version)
  const older = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== version)
  const previous = await Promise.all(older.map((key) => caches.open(key)))
  const clients = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) =>
    c.url.startsWith(scope),
  )
  const queue = [...files]
  let done = 0
  const errors = []
  const notify = () => {
    for (const client of clients) client.postMessage({ type: 'starhop-cache', done, total: files.size })
  }
  notify()
  async function download() {
    while (queue.length) {
      const [url, digest] = queue.shift()
      try {
        await prepare(url, digest, current, previous)
        done++
        if (done % 8 === 0 || done === files.size) notify()
      } catch (error) {
        errors.push(error)
      }
    }
  }
  // A failed install never takes over the active worker. Verified files in
  // this staging cache are available to resume on the next attempt.
  await Promise.all(Array.from({ length: 6 }, download))
  if (errors.length) throw errors[0]
}

self.addEventListener('install', (event) => event.waitUntil(install()))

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
    if (await matches(fresh, files.get(url))) await cache.put(url, fresh.clone()).catch(() => {})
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
  if (key === scope + 'play.html' && request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'reload' })
        .then((response) => {
          if (!response.ok) throw Error('Website unavailable')
          return response
        })
        .catch(() => serve(request, scope + 'index.html')),
    )
  } else if (files.has(key)) event.respondWith(serve(request, key))
})
