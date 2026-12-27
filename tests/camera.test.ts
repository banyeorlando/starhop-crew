import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { zoomLevels } from '../src/game/devices.ts'
import { levels, routes } from '../src/game/levels.ts'
import { PLAYER_HALF, Run } from '../src/game/run.ts'
import { playRoute } from '../src/game/replay.ts'
import { puzzleRules, SKY } from '../src/game/courses/puzzleRules.ts'
import { CameraTrack } from '../src/ui/camera.ts'
import { overlapsHud, viewport, zoomView } from '../src/ui/layout.ts'
import { geometry } from '../src/ui/pad-layout.ts'
import { overviewButton, playfield } from '../src/ui/touch.ts'

const tower = levels.find((l) => l.mode === 'tower' && l.springs.length)!
const trail = levels.find((l) => l.mode === 'trail' && l.springs.length)!
const boss = levels.find((l) => l.mode === 'boss')!
const pad = geometry(844, 390, 47, 21, 0, false)

test('自动镜头以手机可用区域为准，战斗保留全场，横越和攀塔优先看清角色', () => {
  const full = viewport(844, 390, boss.width + 8, pad.space)
  const zoom = (level: typeof tower) => zoomView(844, 390, level, pad.space, 'auto', pad.side)
  const arena = zoom(boss)
  assert.ok(arena.tracking)
  assert.ok(arena.width - 2 * arena.tracking.side >= boss.width)
  assert.ok(arena.height < full.height)
  for (const course of [trail, tower]) {
    const view = zoom(course)
    assert.ok(view.tracking)
    const close = view.tracking.normal ?? 1
    assert.ok(close > 1)
    assert.ok(view.width / close < arena.width)
    assert.ok(view.tracking.feet / close > 145)
  }
})

test('桌面、全景和固定倍率没有动态缩放，工坊碰撞辅助始终与画面同尺度', () => {
  assert.deepEqual(zoomView(1600, 900, trail, 0, 'auto'), viewport(1600, 900))
  assert.deepEqual(zoomView(844, 390, tower, pad.space, 100), viewport(844, 390, tower.width + 8, pad.space))
  for (const percent of [110, 125, 135, 150, 175]) {
    const fixed = zoomView(844, 390, tower, pad.space, percent, pad.side)
    assert.equal(fixed.tracking?.normal, undefined)
    assert.deepEqual(fixed, zoomView(844, 390, tower.width + 8, pad.space, percent, pad.side))
  }
  const editor = zoomView(844, 390, trail, pad.space, 'auto', pad.side, false)
  assert.equal(editor.tracking?.normal, undefined)
  const r = new Run(trail)
  const lens = new CameraTrack()
  const smart = zoomView(844, 390, trail, pad.space, 'auto', pad.side)
  assert.ok(lens.update(smart, r, 1).zoom > 1)
  assert.equal(lens.update(editor, r, 0).zoom, 1)
  assert.deepEqual(playfield(tower, 844, 390), viewport(844, 390, tower.width + 8))
  assert.match(overviewButton('auto', true), /恢复自动镜头/)
})

test('横越前瞻跟随换向，短按不跳镜，传送后立即找回角色', () => {
  const r = new Run(trail)
  const view = zoomView(844, 390, trail, pad.space, 150, pad.side)
  const eye = new CameraTrack()
  r.x = 600
  r.vx = 152
  const right = eye.update(view, r, 1)
  assert.ok(r.x - right.x < 0.35 * right.width)
  r.direction = -1
  r.vx = -152
  let previous = right
  for (let f = 0; f < 42; f++) {
    r.x += r.vx / 60
    const next = eye.update(view, r, 1 / 60)
    assert.ok(Math.abs(next.x - previous.x) <= 9, '急转也应平滑')
    previous = next
  }
  assert.ok(r.x - previous.x > 0.65 * previous.width)
  r.x = trail.start.x
  const back = eye.update(view, r, 1 / 60)
  assert.ok(r.x - back.x >= view.tracking!.side && r.x - back.x < back.width - view.tracking!.side)
})

test('手机全景保留整幅高度并跟随回头，桌面默认沿用原视角', () => {
  const r = new Run(trail)
  r.x = 830
  r.direction = -1
  r.vx = -152
  for (const controls of [0, pad.space]) {
    const view = zoomView(844, 390, trail, controls, 100, pad.side)
    const shot = new CameraTrack().update(view, r, 1)
    assert.equal(shot.height, view.height)
    assert.equal(r.x - shot.x > shot.width / 2, !!controls)
  }
})

test('手机原地起跳到落地保持画面高度，横越自动镜头二段跳也不晃动', () => {
  const first = levels.find((l) => l.mode === 'trail')!
  const arena = levels.find((l) => l.mode === 'arena')!
  for (const [w, h, side, bottom] of [
    [844, 390, 47, 21],
    [390, 844, 0, 34],
  ]) {
    const pad = geometry(w, h, side, bottom, 0, false)
    for (const zoom of zoomLevels) {
      for (const [level, double] of [[first, false], [first, true], [tower, false], [arena, false]] as const) {
        if (double && zoom !== 'auto' && zoom !== 100) continue
        const view = zoomView(w, h, level, pad.space, zoom, pad.side)
        const r = new Run(level)
        const eye = new CameraTrack()
        const start = eye.update(view, r, 0)
        let apex = r.y
        for (let step = 0; step < 180; step++) {
          r.tick({ axis: 0, pressed: step === 0 || (double && step === 42), held: true })
          apex = Math.min(apex, r.y)
          const frame = eye.update(view, r, 1 / 120)
          assert.ok(frame.y === start.y, `${level.name} ${w}×${h} ${zoom} 第 ${step} 步`)
          assert.equal(frame.zoom, start.zoom)
        }
        assert.ok(level.start.y - apex > (double ? 115 : 60))
        assert.ok(r.grounded)
      }
    }
  }
})

test('所有按键放到最大时，全景也避开刘海和双排按键', () => {
  const sizes = { left: 150, right: 150, drop: 150, jump: 150, skill: 150, echo: 150, interact: 150, swap: 150 }
  for (const [w, h, side, bottom] of [
    [812, 315, 47, 34],
    [844, 390, 47, 21],
    [667, 280, 44, 21],
  ]) {
    const p = geometry(w, h, side, bottom, 0, true, { sizes, gap: 20 }, 'voyage')
    for (const level of [boss, trail, tower]) {
      const r = new Run(level)
      const view = zoomView(w, h, level, p.space, 100, p.side)
      const shot = new CameraTrack().update(view, r, 1)
      assert.ok(((r.y - shot.y) * h) / shot.height <= h - p.space - 3)
      assert.ok(((r.x - shot.x) * w) / shot.width >= side + 12)
    }
  }
})

test('弹簧拉远直到落地，手动倍率和普通跳跃保持稳定，遮挡范围跟着镜头变化', () => {
  const bounds = { left: 60, right: 150, top: 10, bottom: 59 }
  assert.equal(overlapsHud(120, 95, bounds, 1), false)
  assert.equal(overlapsHud(120, 95, bounds, 1.15), true)
  for (const zoom of ['auto', 150] as const) {
    const eye = new CameraTrack()
    const view = zoomView(844, 390, tower, pad.space, zoom, pad.side)
    const r = new Run(tower)
    const start = eye.update(view, r, 1)
    r.launch(-348, true)
    assert.equal(eye.update(view, r, 1 / 60).zoom, start.zoom)
    r.launch(-478, true)
    const first = eye.update(view, r, 1 / 60)
    assert.ok(Math.abs(first.zoom - start.zoom) <= 0.025)
    r.vy = 192
    let end = first
    for (let t = 0; t < 55; t++) end = eye.update(view, r, 1 / 60)
    if (zoom === 'auto') assert.ok(end.width > start.width * 1.1)
    else assert.equal(end.width, start.width)
    r.recall(tower.start)
    for (let t = 0; t < 120; t++) end = eye.update(view, r, 1 / 60)
    assert.equal(end.width, start.width)
  }
})

test('高塔从出发台就能预览上方的风道，常规路线没有额外的变焦', () => {
  const windy = levels.find((level) => level.name === '潮汐风井')!
  const r = new Run(windy)
  const view = zoomView(844, 390, windy, pad.space, 'auto', pad.side)
  const eye = new CameraTrack()
  assert.ok(r.recall({ x: 243, y: -80 }))
  const jump = eye.update(view, r, 1)
  assert.ok(jump.y < -256)
  const straight = levels.find((l) => l.mode === 'trail' && !l.springs.length && !l.rules)!
  assert.equal(zoomView(844, 390, straight, pad.space, 'auto', pad.side).tracking?.normal, undefined)
})

test('解谜镜头先看待触发的机关，激活后转向当前符文', () => {
  const plate = { x: 40, y: 144, mask: SKY }
  const token = { x: 344, y: 144 }
  const level = {
    ...levels.find((l) => l.mode === 'runes')!,
    start: { x: 192, y: 224 },
    tokens: [token],
    rules: puzzleRules({ pads: [plate], locks: [SKY] }),
  }
  const r = new Run(level)
  const view = zoomView(390, 844, level, 132, 175, 6)
  const eye = new CameraTrack()
  const first = eye.update(view, r, 1)
  assert.ok(first.x < plate.x - 10)
  r.custom.energy = SKY
  let next = first
  for (let i = 0; i < 60; i++) next = eye.update(view, r, 1 / 60)
  assert.ok(next.x + next.width > token.x + 10)
  assert.ok(r.x - next.x > view.tracking!.side)
  const withNotch = { width: 400, height: 224, offsetY: 0, tracking: { feet: 186, side: 42 } }
  const start = new CameraTrack().update(withNotch, new Run(level), 1)
  assert.ok(plate.x - start.x >= withNotch.tracking.side + 12)
})

test('隔墙的钥匙要走传送门时镜头先保留可进入的一端', () => {
  const entry = { x: 32, y: 144 }
  const exit = { x: 314, y: 144 }
  const level = {
    ...levels.find((l) => l.mode === 'keys')!,
    start: { x: 192, y: 224 },
    tokens: [{ x: 352, y: 180 }],
    rules: puzzleRules({ gates: [{ x: 240, mask: 0 }], portals: [[exit, entry]] }),
  }
  const view = zoomView(390, 844, level, 132, 175, 6)
  const shot = new CameraTrack().update(view, new Run(level), 1)
  assert.ok(entry.x - shot.x >= view.tracking!.side + 12)
})

test('攀塔横竖屏跟随不卡顿，角色始终在安全区上方', () => {
  for (const [w, h, side, bottom] of [
    [844, 390, 47, 21],
    [390, 844, 0, 34],
  ]) {
    const p = geometry(w, h, side, bottom, 0, false)
    for (const i of levels.flatMap((level, i) => (level.mode === 'tower' ? [i] : []))) {
      const r = new Run(levels[i])
      const eye = new CameraTrack()
      const view = zoomView(w, h, r.level, p.space, 150, p.side)
      let frame = eye.update(view, r, 1)
      for (let step = 0; step < routes[i].length * 8 && r.status === 'playing'; step++) {
        r.tick(playRoute(routes[i], step))
        r.events.length = 0
        if (step % 2 === 0) continue
        const next = eye.update(view, r, 1 / 60)
        assert.ok(Math.abs(next.y - frame.y) <= 9, r.level.name + ' 镜头单帧跳动过大')
        assert.ok(r.y - next.y >= 31)
        assert.ok(r.y - next.y <= view.tracking!.feet + 1)
        frame = next
      }
      assert.equal(r.stars, 3)
    }
  }
})

test('横屏跑完全部经典三星路线，验证起跳视野、空中跟随和首领、符文可见性', () => {
  // Count ordinary jumps from a surface to another fixed landing. A stomp,
  // spring or teleport supplies a new launch, so it is not a blind jump.
  const modes = ['auto', 150] as const
  const outside = [0, 0]
  let jumps = 0
  for (const [i, level] of levels.entries()) {
    const r = new Run(level)
    const lenses = modes.map((zoom) => {
      const camera = new CameraTrack()
      const view = zoomView(844, 390, level, pad.space, zoom, pad.side)
      return { camera, view, frame: camera.update(view, r, 1) }
    })
    let jump: { x: number; y: number; views: ReturnType<CameraTrack['update']>[] } | undefined
    for (let n = 0; n < routes[i].length * 8 && r.status === 'playing'; n++) {
      const { x, y, grounded } = r
      r.tick(playRoute(routes[i], n))
      if (grounded && r.events.some((e) => e.type === 'jump')) jump = { x, y, views: lenses.map((l) => l.frame) }
      if (
        Math.abs(x - r.x) > 8 ||
        Math.abs(y - r.y) > 8 ||
        r.events.some((e) => ['stomp', 'spring', 'hurt'].includes(e.type))
      )
        jump = undefined
      r.events.length = 0
      if (jump && r.grounded) {
        const block = r.platforms.findLast(
          (b) => b.y === r.y && r.x + PLAYER_HALF > b.x && r.x - PLAYER_HALF < b.x + b.width,
        )
        if (
          block &&
          r.stableFloor &&
          (block.y !== jump.y || jump.x + PLAYER_HALF <= block.x || jump.x - PLAYER_HALF >= block.x + block.width)
        ) {
          jumps++
          jump.views.forEach((v, n) => {
            if (
              block.y < v.y ||
              block.y >= v.y + v.height ||
              block.x + block.width <= v.x ||
              block.x >= v.x + v.width
            )
              outside[n]++
          })
        }
        jump = undefined
      }
      // At 60 Hz, fixed-step interpolation draws the preceding tick.
      if (n % 2 === 0) continue
      for (const lens of lenses) {
        const f = (lens.frame = lens.camera.update(lens.view, r, 1 / 60, { x, y }))
        assert.ok(x - f.x > (47 * f.width) / 844 && x - f.x < (797 * f.width) / 844, level.name)
        assert.ok(y - f.y > 30 && y - f.y <= ((390 - pad.space) * f.height) / 390, level.name)
      }
      const auto = lenses[0].frame
      const aim =
        level.mode === 'boss' ? r.enemies[0] : level.mode === 'runes' ? level.tokens[r.activated.size] : undefined
      if (aim)
        assert.ok(
          aim.x >= auto.x && aim.x < auto.x + auto.width && aim.y >= auto.y && aim.y < auto.y + auto.height,
          level.name,
        )
    }
    assert.equal(r.stars, 3, level.name)
  }
  assert.ok(jumps >= 1500)
  // The original 150% camera missed 76 of 1,595 launches at this size.
  assert.ok(outside[0] <= 10 && outside[1] <= 26, JSON.stringify({ jumps, outside }))
})
