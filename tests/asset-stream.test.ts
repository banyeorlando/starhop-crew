import { strict as assert } from 'node:assert'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import type { Scene } from 'phaser'
import * as files from '../src/art/assets.ts'
import { AssetStream } from '../src/art/stream.ts'
import { preloadBay } from '../src/art/bay/index.ts'
import { preloadFleet } from '../src/art/fleet.ts'

function fakeScene() {
  const textures = new Set<string>()
  const animations = new Set<string>()
  const audio = new Set<string>()
  const tracks: string[] = []
  const queued = new Map<string, string>()
  const frames = new Set<string>()
  const add = (key: string) => {
    assert.ok(!textures.has(key), key)
    textures.add(key)
  }
  const queue = (key: string, url: string) => queued.set(key, url)
  const load = Object.assign(new EventEmitter(), {
    image: queue,
    spritesheet: queue,
    audio: (key: string) => tracks.push(key),
    isLoading: (): boolean => false,
    start() {
      queueMicrotask(() => {
        for (const key of tracks) audio.add(key)
        load.emit('complete')
      })
    },
  })
  const scene = {
    load,
    textures: {
      get: (key: string) => ({
        frameTotal: 4,
        has: (f: string) => frames.has(key + '/' + f),
        add: (frame: string) => {
          assert.ok(textures.has(key))
          frames.add(key + '/' + frame)
        },
      }),
      exists: (key: string) => textures.has(key),
      addImage: add,
      addSpriteSheet: add,
    },
    anims: {
      exists: (key: string) => animations.has(key),
      generateFrameNumbers: (key: string) => {
        assert.ok(textures.has(key))
        return []
      },
      create: ({ key }: { key: string }) => {
        assert.ok(!animations.has(key))
        animations.add(key)
      },
    },
    cache: { audio: { exists: (key: string) => audio.has(key) } },
  } as unknown as Scene
  function start() {
    const missing = files.preloadHome(scene)
    for (const key of queued.keys()) textures.add(key)
    load.emit('complete')
    assert.equal(missing.size, 0)
    files.prepareHome(scene)
  }
  return { scene, start, load, queued, textures, frames, animations, tracks, audio }
}

test('首页只加载平台、两张景图、四人待机和徽记，图片重试监听器在该批结束后释放', () => {
  const g = fakeScene()
  g.start()
  assert.deepEqual(
    new Set(g.queued.keys()),
    new Set([
      'terrain',
      'grove-8',
      'valley-8',
      'emblem',
      'hero/frog/idle',
      'hero/mask/idle',
      'hero/pink/idle',
      'hero/virtual/idle',
    ]),
  )
  assert.equal(g.tracks.length, 0)
  assert.equal(g.animations.size, 4)
  assert.ok(g.frames.has('grove-8/tree'))
  assert.equal(g.load.listenerCount('loaderror'), 0)
})

test('首页图片下载成功但解码失败时也要进入重试路径', () => {
  const g = fakeScene()
  const missing = files.preloadHome(g.scene)
  for (const k of g.queued.keys()) if (k !== 'terrain') g.textures.add(k)
  g.load.emit('complete')
  assert.deepEqual([...missing], ['terrain'])
})

test('工坊仍一次加载全套经典素材和音频，保留分帧和动画', () => {
  const g = fakeScene()
  files.preloadAssets(g.scene)
  for (const key of g.queued.keys()) g.textures.add(key)
  g.load.emit('complete')
  files.prepareAssets(g.scene)
  for (const key of ['hero/frog/run', 'enemy/bee/attack', 'hero/virtual/idle', 'fruit/kiwi'])
    assert.ok(g.animations.has(key))
  for (const key of ['grove-0/tree', 'ruins/torch', 'grove-8/hedge']) assert.ok(g.frames.has(key))
  assert.deepEqual(g.tracks, ['theme', 'prism', 'cues'])
})

function imageServer(
  t: import('node:test').TestContext,
  receive: (url: string, done: (ok: boolean) => void) => void,
) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Image')
  class Picture {
    onload?: () => void
    onerror?: () => void
    set src(url: string) {
      receive(url, (ok) => queueMicrotask(() => (ok ? this.onload?.() : this.onerror?.())))
    }
    removeAttribute() {}
  }
  Object.defineProperty(globalThis, 'Image', { value: Picture, configurable: true })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Image', original)
    else Reflect.deleteProperty(globalThis, 'Image')
  })
}

test('进入经典无需远征图或声音，多个入口共享相同任务，进度单调且只注册一次', async (t) => {
  const g = fakeScene()
  g.start()
  const calls: string[] = []
  imageServer(t, (url, done) => {
    calls.push(url)
    done(true)
  })
  const art = new AssetStream(g.scene)
  const progress: number[] = []
  const classic = art.request('classic', (ratio: number) => progress.push(ratio))
  assert.deepEqual(await Promise.all([classic, art.request('classic')]), [true, true])
  assert.equal(progress.at(-1), 1)
  assert.ok(progress.length > 2)
  assert.deepEqual(
    progress,
    progress.slice().sort((a, b) => a - b),
  )
  assert.ok(art.ready('classic'))
  assert.ok(!art.ready('voyage'))
  assert.ok(!calls.some((url) => url.includes('/bay/')))
  assert.ok(g.frames.has('grove-1/tree'))
  assert.ok(g.animations.has('enemy/bee/attack'))
  assert.equal(calls.length, g.textures.size - 8)
  assert.equal(g.tracks.length, 0)
  const count = calls.length
  assert.ok(await art.request('classic'))
  assert.equal(calls.length, count)
  assert.ok(await art.request('fight'))
  assert.ok(g.textures.has('fleet/sites'))
  art.dispose()
})

test('远征可跳过经典专用背景，缺图只影响相关玩法，手动重试只补缺图', async (t) => {
  const g = fakeScene()
  g.start()
  let offline = true
  const calls: string[] = []
  imageServer(t, (url, done) => {
    calls.push(url)
    done(!offline || !url.endsWith('/bay/horizons.png'))
  })
  const art = new AssetStream(g.scene)
  assert.equal(await art.request('voyage'), false)
  assert.ok(!g.textures.has('valley-1'))
  assert.ok(g.textures.has('runes'))
  assert.ok(g.textures.has('fleet/boat'))
  assert.ok(calls.filter((p) => p.endsWith('/bay/horizons.png')).length > 1)
  assert.ok(!art.ready('voyage'))
  assert.ok(await art.request('classic'))
  offline = false
  calls.length = 0
  assert.ok(await art.request('voyage'))
  assert.equal(calls.length, 1)
  assert.match(calls[0], /bay\/horizons\.png$/)
  assert.ok([...g.frames].some((k) => k.startsWith('bay/objects/')))
  art.dispose()
})

test('航行和试炼只等待此地图可能出现的敌人，无需经典奖杯或首领子弹', async (t) => {
  const g = fakeScene()
  g.start()
  imageServer(t, (_, done) => done(true))
  const art = new AssetStream(g.scene)
  assert.ok(await art.request('voyage'))
  for (const key of [
    'enemy/bat/idle',
    'enemy/bunny/jump',
    'enemy/duck/hit',
    'tokens',
    'confetti',
    'runes',
    'bay/terrain',
    'fleet/sites',
  ])
    assert.ok(g.textures.has(key), key)
  for (const key of [
    'enemy/bee/attack',
    'enemy/skull/idle',
    'shot-ember',
    'sign',
    'trophy',
    'flag-up',
    'fan',
    'gate',
    'ruins',
  ])
    assert.ok(!g.textures.has(key), key)
  assert.ok(await art.request('classic'))
  const catalog = fakeScene()
  files.preloadAssets(catalog.scene)
  preloadFleet(catalog.scene)
  preloadBay(catalog.scene)
  assert.deepEqual(g.textures, new Set(catalog.queued.keys()))
  assert.ok(g.animations.has('enemy/bee/attack'))
  assert.ok(g.animations.has('flag-up'))
  art.dispose()
})

test('后台远征慢图不占满下载通道，玩家可取消等待，已成功的素材保留', async (t) => {
  const g = fakeScene()
  g.start()
  const late: ((ok: boolean) => void)[] = []
  let entered!: () => void
  const reachedBay = new Promise<void>((r) => (entered = r))
  imageServer(t, (url, done) => {
    if (url.includes('/bay/')) {
      late.push(done)
      entered()
    } else done(true)
  })
  const art = new AssetStream(g.scene)
  const warm = art.warmup('voyage')
  t.after(() => art.dispose())
  await reachedBay
  const controller = new AbortController()
  const progress: number[] = []
  const waiting = art.request('voyage', (r: number) => progress.push(r), controller.signal)
  controller.abort()
  assert.equal(await waiting, false)
  const atCancel = progress.length
  assert.ok(await art.request('classic'))
  assert.ok(!art.ready('voyage'))
  assert.equal(progress.length, atCancel)
  const pending = art.request('voyage')
  art.dispose()
  assert.equal(await pending, false)
  await warm
  for (const finish of late) finish(true)
  assert.ok(!art.ready('voyage'))
  assert.equal(await art.request('classic'), false)
})

test('分组共享音频请求，正在等待图片时仍可开始播放且完成后不遗留监听', async (t) => {
  const g = fakeScene()
  g.start()
  imageServer(t, () => {})
  const art = new AssetStream(g.scene)
  const waiting = art.request('fight')
  assert.deepEqual(await Promise.all([art.audio('theme'), art.audio('theme'), art.audio('cues')]), [
    true,
    true,
    true,
  ])
  assert.deepEqual(g.tracks, ['theme', 'cues'])
  assert.equal(g.load.listenerCount('complete'), 0)
  assert.equal(g.load.listenerCount('loaderror'), 0)
  assert.ok(await art.audio('cues'))
  assert.equal(g.tracks.length, 2)
  art.dispose()
  assert.equal(await waiting, false)
})

test('一条音轨连续失败时单独结束，不随其他音轨完成或卡住', async () => {
  const g = fakeScene()
  g.start()
  const art = new AssetStream(g.scene)
  g.load.isLoading = () => true
  const track = art.audio('duet')
  let result: boolean | undefined
  void art.audio('cues').then((ok) => {
    result = ok
  })
  const failure = { type: 'audio', key: 'cues', retries: 0 }
  g.load.emit('loaderror', failure)
  assert.deepEqual(g.tracks, ['duet', 'cues', 'cues'])
  g.load.emit('loaderror', failure)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(result, false)
  assert.equal(g.load.listenerCount('filecomplete'), 1)
  g.audio.add('duet')
  g.load.emit('filecomplete', 'duet', 'audio')
  assert.ok(await track)
  assert.equal(g.load.listenerCount('complete'), 0)
  assert.equal(g.load.listenerCount('loaderror'), 0)
  const pending = art.audio('theme')
  art.dispose()
  assert.equal(await pending, false)
  assert.equal(g.load.listenerCount('filecomplete'), 0)
})
