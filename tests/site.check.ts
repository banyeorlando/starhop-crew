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
  const previous = new Map<string, Response>()
  const network: string[] = []
  const progress: { done: number; total: number }[] = []
  const blocked = new Set<string>()
  const corrupt = new Set<string>()
  const flags = { online: true, claimed: false, activate: false }
  const prefix = 'starhop-crew:' + root + ':'
  const get = async (req: RequestLike | string) => {
    if (!flags.online) throw Error('offline')
    const url = (typeof req === 'string' ? req : req.url).split('?')[0]
    network.push(url)
    if (blocked.has(url)) return new Response('unavailable', { status: 503 })
    if (corrupt.has(url)) return new Response('old version')
    return new Response(readFileSync('dist/' + decodeURIComponent(url.slice(root.length))))
  }
  let cacheName = ''
  const cache = {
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
        matchAll: async () => [
          { url: root, postMessage: (msg: { done: number; total: number }) => progress.push(msg) },
        ],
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
        if (name === prefix + 'old') return { match: async (url: string) => previous.get(url)?.clone() }
        assert.ok(name.startsWith(prefix))
        cacheName = name
        return cache
      },
      keys: async () => [cacheName, prefix + 'old', 'starhop-crew:https://example.com/other/:old', 'other-app'],
      delete: async (name: string) => deleted.push(name),
    },
    URL,
    crypto: globalThis.crypto,
    setTimeout,
    clearTimeout,
    AbortController,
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
  return { emit, request, saved, deleted, flags, prefix, previous, network, blocked, corrupt, progress }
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
    assert.equal(await (await s.request(page))?.text(), read(expected))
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
  s.saved.set(root + mp3, new Response('123456789'))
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

test('更新只下载变更文件，逐个校验内容且通知当前游戏页面进度', async () => {
  const old = simulate()
  await old.emit('install')
  const next = simulate()
  for (const [key, resp] of old.saved) next.previous.set(key, resp)
  next.previous.set(root + 'index.html', new Response('旧首页'))
  next.previous.delete(root + 'workshop.html')
  await next.emit('install')
  assert.deepEqual(next.network.sort(), [root + 'index.html', root + 'workshop.html'])
  assert.equal(next.saved.size, old.saved.size)
  assert.equal(await next.previous.get(root + 'index.html')?.text(), '旧首页')
  assert.equal(await next.saved.get(root + 'index.html')?.text(), read('index.html'))
  assert.equal(next.progress.at(-1)?.done, old.saved.size)
  assert.equal(next.progress.at(-1)?.total, old.saved.size)
})

test('下载中断不会接管旧游戏，再次安装只补齐缺失文件，旧内容即便返回 200 也不能混入', async () => {
  const s = simulate()
  const url = root + 'workshop.html'
  s.blocked.add(url)
  await assert.rejects(s.emit('install')!)
  assert.equal(s.flags.claimed, false)
  assert.equal(s.deleted.length, 0)
  assert.ok(!s.saved.has(url))
  assert.ok(s.saved.size > 0)
  s.blocked.clear()
  s.corrupt.add(url)
  await assert.rejects(s.emit('install')!)
  s.corrupt.clear()
  s.network.length = 0
  await s.emit('install')
  assert.deepEqual(s.network, [url])
  assert.equal(await s.saved.get(url)?.text(), read('workshop.html'))
})

test('独立的联网入口可为旧缓存加载当前版本，断网仍回到同一个游戏', async () => {
  assert.equal(read('play.html'), read('index.html'))
  const s = simulate()
  await s.emit('install')
  s.network.length = 0
  const online = await s.request('play.html')
  assert.equal(await online?.text(), read('index.html'))
  assert.deepEqual(s.network, [root + 'play.html'])
  s.flags.online = false
  assert.equal(await (await s.request('play.html'))?.text(), read('index.html'))
})
