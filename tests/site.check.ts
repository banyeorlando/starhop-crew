import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const root = 'https://example.com/starhop-crew/'
const read = (path: string) => readFileSync('dist/' + path, 'utf8')
type Handler = (e: unknown) => void
type RequestLike = { url: string; method: string; headers: Headers; mode: string }

function simulate() {
  const handlers = new Map<string, Handler>()
  const saved = new Map<string, Response>()
  const deleted: string[] = []
  const flags = { online: true, claimed: false, activate: false }
  const prefix = 'starhop-crew:' + root + ':'
  const get = async (req: RequestLike | string) => {
    if (!flags.online) throw Error('offline')
    const url = typeof req === 'string' ? req : req.url
    return new Response(url.endsWith('.mp3') ? '123456789' : url)
  }
  let cacheName = ''
  const cache = {
    async addAll(requests: (RequestLike | string)[]) {
      const contents = await Promise.all(requests.map(get))
      contents.forEach((res, i) => {
        const r = requests[i]
        saved.set(typeof r === 'string' ? r : r.url, res)
      })
    },
    async match(url: string) {
      return saved.get(url)?.clone()
    },
    async put(url: string, res: Response) {
      saved.set(url, res)
    },
  }
  const source = read('sw.js')
  runInNewContext(source, {
    self: {
      registration: { scope: root },
      addEventListener: (name: string, fn: Handler) => handlers.set(name, fn),
      clients: {
        claim: async () => {
          flags.claimed = true
        },
      },
      skipWaiting: async () => {
        flags.activate = true
      },
    },
    caches: {
      open: async (name: string) => {
        cacheName = name
        return cache
      },
      keys: async () => [cacheName, prefix + 'old', 'starhop-crew:https://example.com/other/:old', 'other-app'],
      delete: async (name: string) => deleted.push(name),
    },
    URL,
    Response,
    Headers,
    Request,
    fetch: get,
  })
  const emit = (type: string, data = '') => {
    let done: Promise<unknown> | undefined
    handlers.get(type)!({ waitUntil: (p: Promise<unknown>) => (done = p), data })
    return done
  }
  const request = (url: string, method = 'GET', range?: string) => {
    let result: Promise<Response> | undefined
    const request: RequestLike = {
      url: new URL(url, root).href,
      method,
      mode: 'navigate',
      headers: new Headers(range ? { range } : undefined),
    }
    handlers.get('fetch')!({ request, respondWith: (p: Promise<Response>) => (result = p) })
    return result
  }
  return { emit, request, saved, deleted, flags, prefix }
}

test('网页使用相对路径，首屏、工坊、授权、图标及资源都可在项目子路径下离线打开', async () => {
  const s = simulate()
  await s.emit('install')
  for (const file of [
    'index.html',
    'workshop.html',
    'manifest.webmanifest',
    'credits.txt',
    'OFL.txt',
    'PHASER-LICENSE.md',
  ]) {
    assert.ok(s.saved.has(root + file), file)
  }
  for (const file of ['index.html', 'workshop.html']) {
    const html = read(file)
    for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.ok(url.startsWith('./'), url)
      assert.ok(s.saved.has(new URL(url, root).href), url)
    }
  }
  for (const file of readdirSync('dist', { recursive: true, encoding: 'utf8' })) {
    const key = file.replaceAll('\\', '/')
    if (/^(assets|app)\//.test(key) && /\.\w+$/.test(key)) assert.ok(s.saved.has(new URL(key, root).href), key)
  }
  assert.ok(s.saved.size < 100, '小图应合并，避免几百个网络请求')
  assert.ok([...s.saved.keys()].every((k) => k.startsWith(root) && !/\.zip|STARHOP-|\.work|\.DS_Store/.test(k)))
  s.flags.online = false
  for (const [page, expected] of [
    ['./', 'index.html'],
    ['?source=phone', 'index.html'],
    ['workshop.html?x=2', 'workshop.html'],
  ]) {
    assert.equal(await (await s.request(page))?.text(), root + expected)
  }
  for (const url of [
    '/another-site/',
    '/starhop-crew-again/',
    'https://other.invalid/starhop-crew/',
    'private.json',
  ]) {
    assert.equal(s.request(url), undefined)
  }
  assert.equal(s.request('./', 'POST'), undefined)
})

test('新版缓存完整后才接管，只清理本游戏当前目录下的旧版本', async () => {
  const s = simulate()
  s.flags.online = false
  await assert.rejects(s.emit('install')!)
  assert.equal(s.deleted.length, 0)
  assert.equal(s.saved.size, 0)
  s.flags.online = true
  await s.emit('install')
  assert.equal(s.flags.activate, false)
  await s.emit('message', 'activate')
  assert.equal(s.flags.activate, true)
  await s.emit('activate')
  assert.equal(s.flags.claimed, true)
  assert.deepEqual(s.deleted, [s.prefix + 'old'])
})

test('手机浏览器离线播放音频时仍能分段读取和拖动', async () => {
  const s = simulate()
  await s.emit('install')
  s.flags.online = false
  const mp3 = 'assets/original/audio/cues.mp3'
  for (const [range, content] of [
    ['bytes=2-4', '345'],
    ['bytes=6-', '789'],
    ['bytes=-4', '6789'],
    ['bytes=7-30', '89'],
  ]) {
    const res = await s.request(mp3, 'GET', range)
    assert.equal(res?.status, 206)
    assert.equal(await res.text(), content)
    assert.equal(res.headers.get('content-length'), String(content.length))
    assert.ok(res.headers.get('content-range')?.endsWith('/9'))
  }
  assert.equal((await s.request(mp3, 'GET', 'bytes=75-81'))?.status, 416)
  assert.equal(await (await s.request(mp3))?.text(), '123456789')
})
