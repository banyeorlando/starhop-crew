import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as timing from '../src/game/timing.ts'
import { AudioBus } from '../src/game/audio.ts'

test('智能档对持续掉帧分级降负载，短暂抖动不降档，稳定一段时间才尝试恢复', () => {
  assert.equal(typeof timing.FrameBudget, 'function')
  const b = new timing.FrameBudget()
  for (let i = 0; i < 20; i++) b.observe(120, 0)
  assert.equal(b.cap, 0)
  b.observe(28, 3)
  assert.equal(b.cap, 0)
  b.observe(120, 0)
  assert.equal(b.reduced, false)
  for (let i = 0; i < 4; i++) b.observe(76, 0)
  assert.equal(b.cap, 60)
  assert.equal(b.reduced, true)
  for (let i = 0; i < 5; i++) b.observe(38, 3)
  assert.equal(b.cap, 30)
  for (let i = 0; i < 5; i++) b.observe(30, 0)
  assert.equal(b.cap, 30)
  for (let i = 0; i < 24; i++) b.observe(30, 0)
  assert.equal(b.cap, 60)
  for (let i = 0; i < 38; i++) b.observe(60, 0)
  assert.equal(b.cap, 0)
  b.reset()
  assert.equal(b.reduced, false)
  for (let i = 0; i < 60; i++) b.observe(60, 0)
  assert.equal(b.cap, 0)
})
test('持续流畅的 90Hz 和 120Hz 不因应用曾暂停被当成卡顿', () => {
  const b = new timing.FrameBudget()
  for (const h of [90, 120]) {
    b.reset()
    for (let i = 0; i < 90; i++) b.observe(h, 0)
    assert.equal(b.reduced, false)
    assert.equal(b.cap, 0)
  }
})
test('暂停、后台和退出释放常亮，延迟返回的旧锁和拒绝都能收尾', async () => {
  const { KeepAwake } = await import('../src/ui/awake.ts')
  const lock = new KeepAwake()
  let starts = 0,
    released = 0
  let release!: () => void
  const request = () =>
    new Promise<{ release: () => Promise<void> }>((resolve) => {
      starts++
      release = () =>
        resolve({
          release: async () => {
            released++
          },
        })
    })
  const old = lock.sync(true, request)
  await lock.sync(true, request)
  assert.equal(starts, 1)
  await lock.sync(false, request)
  release()
  await old
  assert.equal(released, 1)
  const next = lock.sync(true, request)
  release()
  await next
  await lock.sync(false, request)
  assert.equal(released, 2)
  await lock.sync(true, async () => {
    throw new Error('denied')
  })
  await lock.sync(false)
  assert.equal(starts, 2)
})
test('后加载的音乐只跟随最新场景，静音、后台和切换不会同时播放旧曲', async () => {
  const ready = new Set<string>()
  const calls: string[] = []
  const wait = new Map<string, () => void>()
  const tracks: string[] = []
  const api = {
    sound: {
      mute: false,
      add: (key: string) => ({
        key,
        isPaused: false,
        isPlaying: false,
        play() {
          tracks.push(key)
          this.isPlaying = true
        },
        pause() {
          this.isPaused = true
          this.isPlaying = false
        },
        destroy() {},
      }),
    },
    cache: { audio: { exists: (k: string) => ready.has(k) } },
  }
  const bus = new AudioBus(
    api as never,
    false,
    (key) =>
      new Promise<boolean>((resolve) => {
        calls.push(key)
        wait.set(key, () => {
          ready.add(key)
          resolve(true)
        })
      }),
  )
  bus.musicFor(true, 'trail')
  bus.musicFor(true, 'whale')
  assert.deepEqual(calls, ['theme', 'abyss'])
  wait.get('theme')!()
  await Promise.resolve()
  assert.deepEqual(tracks, [])
  bus.musicFor(false)
  wait.get('abyss')!()
  await Promise.resolve()
  assert.deepEqual(tracks, [])
  bus.musicFor(true, 'whale')
  assert.deepEqual(tracks, ['abyss'])
  bus.mute(true)
  bus.musicFor(true, 'duo')
  assert.deepEqual(calls, ['theme', 'abyss'])
  bus.mute(false)
  assert.equal(calls.at(-1), 'duet')
  wait.get('duet')!()
  await Promise.resolve()
  await Promise.resolve()
  assert.deepEqual(tracks, ['abyss', 'duet'])
})

test('背景音乐设为零只保留动作音效，不下载静音曲目，重新调高时只载入当前曲目', async () => {
  const loaded: string[] = []
  const scene = { sound: { mute: false }, cache: { audio: { exists: () => false } } }
  const bus = new AudioBus(scene as never, false, async (k) => {
    loaded.push(k)
    return false
  })
  bus.mix(0, 70)
  bus.warm()
  bus.musicFor(true, 'whale')
  bus.musicFor(true, 'duo')
  await Promise.resolve()
  assert.deepEqual(loaded, ['cues'])
  bus.mix(65, 70)
  assert.deepEqual(loaded, ['cues', 'duet'])
  bus.mix(0, 70)
  await Promise.resolve()
  assert.deepEqual(loaded, ['cues', 'duet'])
})

test('停在首页与出发点时降到 30 帧，移动、录像或试跳立即恢复，计时关不会自动降帧', () => {
  assert.equal(typeof timing.idleRendering, 'function')
  assert.equal(timing.idleRendering('home', 16000), true)
  assert.equal(timing.idleRendering('home', 120), false)
  assert.equal(timing.idleRendering('waiting', 16000), true)
  assert.equal(timing.idleRendering('playing', 240000), false)
  assert.equal(timing.idleRendering('menu', 60), true)
  assert.equal(timing.idleRendering('preview', 260000), false)
})
