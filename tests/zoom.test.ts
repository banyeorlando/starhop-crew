import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels, routes } from '../src/game/levels.ts'
import { rooms, trials } from '../src/game/bay/index.ts'
import { readSettings } from '../src/game/devices.ts'
import { frameCamera, zoomView, viewport, sceneryBounds } from '../src/ui/layout.ts'
import { geometry } from '../src/ui/pad-layout.ts'
import { Run } from '../src/game/run.ts'
import { playRoute } from '../src/game/replay.ts'

// Expedition rooms use actual doors in place of the classic finish point.
const scenes = [
  ...levels,
  ...rooms.flatMap((r) => r.doors.map((goal) => ({ ...r.level, goal }))),
  ...trials.map((t) => t.room.level),
]
test('全景与放大独立于大字、触控和音乐偏好，错误倍率回到原比例', () => {
  for (const zoom of [100, 125, 150]) {
    const prefs = readSettings(JSON.stringify({ zoom, largeType: true, large: false, music: 10 }))
    assert.equal(prefs.zoom, zoom)
    assert.ok(prefs.largeType && !prefs.large)
    assert.equal(prefs.music, 10)
  }
  for (const zoom of [-3, 0, 2, 101, 999, '150', {}, null])
    assert.equal(readSettings(JSON.stringify({ zoom })).zoom, 100)
})

test('放大关卡只改变镜头，出生、边界与终点均能看到角色和平台', () => {
  for (const [w, h, side, bottom] of [
    [320, 568, 0, 0],
    [390, 844, 0, 34],
    [568, 320, 0, 0],
    [667, 310, 44, 21],
    [740, 320, 0, 0],
    [844, 390, 47, 21],
    [932, 430, 59, 21],
    [1366, 1024, 0, 0],
  ]) {
    const pad = geometry(w, h, side, bottom, 0, true)
    for (const level of scenes) {
      const min = level.mode === 'trail' ? 256 : level.width + 8
      const whole = viewport(w, h, min, pad.space)
      assert.deepEqual(zoomView(w, h, min, pad.space, 100, side), whole)
      for (const zoom of [125, 150]) {
        const v = zoomView(w, h, min, pad.space, zoom, side)
        assert.ok(Math.abs(whole.height / v.height - zoom / 100) < 0.015)
        const art = sceneryBounds(v, level.width)
        assert.ok(art.height - art.offsetY >= 270)
        for (const p of [level.start, level.goal, { x: 12, y: 224 }, { x: level.width - 12, y: 34 }]) {
          const cam = frameCamera(v, level, p)
          const px = ((p.x - cam.x) * w) / v.width,
            py = ((p.y - cam.y) * h) / v.height
          assert.ok(px >= side && px <= w - side, level.name + ' 横向失去目标')
          assert.ok(p.y - cam.y >= 30, level.name + ' 角色头部出屏')
          assert.ok(py <= h - pad.space + 2, level.name + ' 角色被触控挡住')
          assert.ok(cam.y + v.height <= art.height - art.offsetY + 1)
        }
      }
    }
  }
})
test('高塔攀登、移动横版、密室和首领战的放大跟随不改变物理和录像', () => {
  for (const mode of ['tower', 'trail', 'keys', 'boss']) {
    const i = levels.findIndex((l) => l.mode === mode)
    const r = new Run(levels[i])
    const v = zoomView(844, 390, mode === 'trail' ? 256 : r.level.width + 8, 78, 150, 47)
    for (let n = 0; n < routes[i].length * 8 && r.status === 'playing'; n++) {
      r.tick(playRoute(routes[i], n))
      const at = frameCamera(v, r.level, r)
      assert.ok(r.x - at.x > 8 && r.x - at.x < v.width - 8)
      assert.ok(r.y - at.y >= 29 && r.y - at.y <= v.height)
      r.events.length = 0
    }
    assert.equal(r.stars, 3)
  }
})

test('开启放大后可从关卡标题一键切换全景，保持保存的倍率', async () => {
  const { overviewButton } = await import('../src/ui/touch.ts')
  assert.equal(overviewButton(100, false), '')
  assert.match(overviewButton(125, false), /aria-label="查看全景"/)
  assert.match(overviewButton(150, true), /aria-label="恢复放大"/)
})
