import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings } from '../src/game/devices.ts'
import { Run } from '../src/game/run.ts'
import { levels, routes } from '../src/game/levels.ts'
import { playRoute } from '../src/game/replay.ts'
import { optionsView } from '../src/ui/options.ts'

test('默认高刷不设上限，旧设备可以改为 60 或 30 帧并记住实测帧率开关', async () => {
  const prefs = readSettings(null)
  assert.equal(prefs.fps, 0)
  assert.equal(prefs.showFps, false)
  assert.equal(readSettings('{"fps":-1, "showFps":"yes"}').fps, 0)
  for (const fps of [0, 60, 30]) {
    const settings = readSettings(JSON.stringify({ fps, showFps: true }))
    assert.equal(settings.showFps, true)
    assert.equal(settings.fps, fps)
    assert.ok(optionsView(settings, 'camera').includes('data-action="fps-' + fps + '" aria-pressed="true"'))
  }
  const { gameFps } = await import('../src/game/timing.ts')
  assert.deepEqual(gameFps, { target: 120, limit: 0, forceSetTimeOut: false, smoothStep: false })
})

test('30 至 240 Hz 和可变刷新率下使用同样的操作，通关帧数与成绩完全一致', async () => {
  const { FixedClock, frameSeconds } = await import('../src/game/timing.ts')
  const results = []
  for (const rates of [[30], [60], [90], [120], [144], [165], [240], [60, 90, 120, 144, 120, 30]]) {
    const timer = new FixedClock()
    const run = new Run(levels[0])
    let frame = 0,
      tick = 0
    while (run.status === 'playing' && tick < 15000 && frame < 50000) {
      const count = timer.advance(frameSeconds(1000 / rates[frame++ % rates.length]))
      for (let n = 0; n < count && run.status === 'playing'; n++) {
        timer.capture(run)
        run.tick(playRoute(routes[0], tick++))
        run.events.length = 0
      }
    }
    assert.equal(run.stars, 3)
    results.push([tick, run.elapsed, run.x, run.y])
    for (const hz of rates) {
      timer.clear()
      let total = 0
      for (let n = 0; n < hz * 10; n++) total += timer.advance(frameSeconds(1000 / hz))
      assert.equal(total, 1200, hz + ' Hz')
    }
  }
  for (const result of results) assert.deepEqual(result, results[0])
  assert.equal(frameSeconds(-1), 0)
  assert.ok(frameSeconds(60000) <= 1 / 15)
})

test('高刷新屏幕能在物理步之间显示中间位置，传送和切房不产生横穿动画', async () => {
  const { FixedClock } = await import('../src/game/timing.ts')
  const timer = new FixedClock()
  const p = { x: 40, y: 100 }
  timer.advance(1 / 120)
  timer.capture(p)
  p.x = 42
  timer.advance(1 / 240)
  assert.equal(timer.position(p).x, 41)
  assert.equal(p.x, 42)
  p.x = 300
  assert.equal(timer.position(p).x, 300)
  assert.deepEqual(timer.position({ x: 42, y: 100 }), { x: 42, y: 100 })
  timer.clear()
  assert.equal(timer.position(p).x, 300)
})
test('计数器按实际渲染回调统计，切到后台的时间不计入', async () => {
  const { FrameRate } = await import('../src/game/timing.ts')
  const counter = new FrameRate()
  for (const hz of [30, 60, 90, 120, 144, 240]) {
    counter.reset()
    let measured = 0
    for (let i = 0; i <= hz + 1; i++) measured = counter.sample((1000 * i) / hz) ?? measured
    assert.equal(measured, hz)
    assert.equal(counter.sample(60000), undefined)
  }
})

test('静止菜单限制为 30 帧，回到关卡自动恢复高刷或玩家选定的上限', async () => {
  const { renderLimit } = await import('../src/game/timing.ts')
  for (const n of [0, 30, 60] as const) {
    assert.equal(renderLimit(n, true), 30)
    assert.equal(renderLimit(n, false), n)
  }
})

test('从低帧率暂停菜单恢复时不显示旧读数，下一次采样反映实际帧数', async (t) => {
  const { PerformanceDisplay } = await import('../src/ui/performance.ts')
  const before = Object.getOwnPropertyDescriptor(globalThis, 'document')
  let displayed = ''
  const root = {
    toggleAttribute() {},
    style: {
      setProperty(_name: string, value: string) {
        displayed = value
      },
      removeProperty() {
        displayed = ''
      },
    },
  }
  Object.defineProperty(globalThis, 'document', { value: { documentElement: root }, configurable: true })
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'document', before)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  const loop = {
    fpsLimit: 0,
    setFPSLimit(n: number) {
      this.fpsLimit = n
    },
  }
  const screen = new PerformanceDisplay()
  screen.apply(loop as never, { ...readSettings(null), showFps: true })
  for (let i = 0; i <= 30; i++) screen.frame((1000 * i) / 30, true)
  await Promise.resolve()
  assert.equal(loop.fpsLimit, 30)
  screen.frame(1020, false)
  await Promise.resolve()
  assert.equal(loop.fpsLimit, 0)
  assert.equal(displayed, '')
  for (let i = 1; i <= 120; i++) screen.frame(1020 + (1000 * i) / 120, false)
  assert.equal(displayed, '"120 FPS"')
})
