import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { byMode } from '../src/game/levels.ts'
import * as player from '../src/game/profile.ts'
import * as input from '../src/game/controls.ts'
import * as view from '../src/ui/layout.ts'

test('存档损坏时仍能从第一关开始，无效星数不能解锁下一关', () => {
  assert.equal(typeof player.readSave, 'function')
  for (const text of ['broken', 'null', '{}', '{"records":[{"stars":5}]}']) {
    const save = player.readSave(text)
    assert.equal(player.resume(save), 0)
    assert.equal(save.records.length, 252)
  }
})

test('保存最佳成绩，较慢的重玩可以增加星数，最后一关通关后不会越界', () => {
  assert.equal(typeof player.readSave, 'function')
  const save = player.readSave(null)
  player.record(save, 0, 2, 24.81)
  player.record(save, 0, 3, 34.2)
  assert.equal(player.resume(save), 1)
  const restored = player.readSave(JSON.stringify(save))
  assert.deepEqual(restored.records[0], { id: 'base/0', stars: 3, time: 24.81, crown: 0 })
  for (let i = 1; i < 36; i++) player.record(restored, byMode.trail[i], 1, 60 + i)
  assert.equal(player.resume(restored), 0)
  assert.equal(player.clock(123.88), '02:03')
})

test('键盘和触屏可以同时移动和跳跃，按住不自动二连跳，失焦清空输入', () => {
  assert.equal(typeof input.ControlsPad, 'function')
  const pad = new input.ControlsPad()
  pad.press('ArrowRight', 'right')
  pad.press('touch-2', 'jump')
  pad.press('touch-2', 'jump')
  assert.deepEqual(pad.sample(), { axis: 1, pressed: true, held: true })
  assert.deepEqual(pad.sample(), { axis: 1, pressed: false, held: true })
  pad.release('touch-2')
  pad.press('Space', 'jump')
  pad.release('Space')
  assert.deepEqual(pad.sample(), { axis: 1, pressed: true, held: false })
  pad.clear()
  assert.deepEqual(pad.sample(), { axis: 0, pressed: false, held: false })
})

test('横屏、竖屏和窄窗口都能看到完整的起跳和落脚位置', () => {
  assert.equal(typeof view.viewport, 'function')
  for (const [w, h] of [
    [375, 812],
    [812, 375],
    [1440, 900],
    [2560, 1080],
    [320, 680],
    [800, 600],
  ]) {
    const m = view.viewport(w, h)
    assert.ok(m.width >= 256)
    assert.ok(m.height >= 270)
    assert.ok(m.width / m.height - w / h < 0.01 && m.width / m.height - w / h > -0.01)
    assert.ok(208 + m.offsetY < m.height * 0.8)
    assert.ok(208 + m.offsetY > m.height * 0.55)
    assert.ok(36 + m.offsetY > 32)
  }
})

test('高台二段跳时镜头给头顶和状态栏留出空间，落地恢复', () => {
  assert.equal(typeof view.cameraOffset, 'function')
  const screen = view.viewport(1440, 810)
  for (const feet of [-30, 0, 32, 64]) {
    assert.ok(feet + view.cameraOffset(screen, feet) - 26 > 30)
  }
  assert.equal(view.cameraOffset(screen, 144), 0)
  assert.equal(view.cameraOffset(screen, 208), 0)
})

test('首页队员在悬崖上成对站立，没有挤到菜单里或出屏幕', () => {
  assert.equal(typeof view.menuLayout, 'function')
  for (const [w, h] of [
    [638, 756],
    [375, 812],
    [1920, 1080],
    [900, 900],
    [900, 800],
  ]) {
    const m = view.viewport(w, h)
    const layout = view.menuLayout(m)
    const { heroScale, positions } = layout
    assert.equal(positions.length, 4)
    assert.ok(positions[1] - 12 * heroScale > 0)
    assert.ok(positions[0] + 12 * heroScale < m.width / 2 - 58)
    assert.ok(positions[2] - 12 * heroScale > m.width / 2 + 58)
    assert.ok(positions[3] + 12 * heroScale < m.width)
    assert.ok(positions[0] - positions[1] >= 24 * heroScale)
  }
})

test('封闭房间横竖屏始终完整显示，镜头不会左右漂移', () => {
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1280, 720],
    [667, 780],
  ]) {
    assert.ok(view.viewport(w, h, 384).width >= 384)
  }
})
test('下键是一次下落动作，保持按压不会连续穿过多层', () => {
  const pad = new input.ControlsPad()
  pad.press('ArrowDown', 'drop')
  assert.equal(pad.sample().drop, true)
  assert.ok(!pad.sample().drop)
  assert.equal(input.bindings.KeyS, 'drop')
})

test('攀塔时镜头覆盖塔顶二段跳，向下掉落后及时找回角色', () => {
  const screen = view.viewport(1280, 720, 392)
  assert.equal(typeof view.towerOffset, 'function')
  const goal = -544
  assert.ok(goal - 119 + view.towerOffset(screen, goal - 119, goal) >= 66)
  assert.equal(view.towerOffset(screen, 224, goal), 0)
  assert.equal(view.towerOffset(screen, goal, goal), 95 - goal)
})

test('角色跳到顶部时仅淡出挡住身体的状态栏，离开后恢复', () => {
  assert.equal(typeof view.overlapsHud, 'function')
  const objective = { left: 194, top: 8, right: 286, bottom: 38 }
  const hearts = { left: 10, top: 10, right: 55, bottom: 29 }
  assert.equal(view.overlapsHud(241, 34, objective), true)
  assert.equal(view.overlapsHud(241, 34, hearts), false)
  assert.equal(view.overlapsHud(241, 75, objective), false)
  assert.equal(view.overlapsHud(183, 48, objective), true)
  assert.equal(view.overlapsHud(241, 34, { left: 0, right: 0, top: 0, bottom: 0 }), false)
})
