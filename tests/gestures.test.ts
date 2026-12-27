import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { ControlsPad } from '../src/game/controls.ts'
import { FingerContacts, TouchPad, nearbyKey } from '../src/game/touch.ts'
import { touchControls } from '../src/ui/touch.ts'

function gamepad() {
  const keys = new ControlsPad()
  const calls: string[] = []
  const pad = new TouchPad((key, down) => {
    calls.push((down ? '+' : '-') + key)
    if (key === 'jump' || key === 'left' || key === 'right' || key === 'drop') {
      if (down) keys.press(key, key)
      else keys.release(key)
    }
  })
  return { keys, calls, pad, phone: new FingerContacts(pad) }
}
const left = { left: 12, right: 72, top: 284, bottom: 344 }
const right = { left: 96, right: 156, top: 284, bottom: 344 }
const jump = { left: 680, right: 752, top: 272, bottom: 344 }
const buttons = { left, right, jump, assist: true }
const slide = { ...buttons, movement: 'slide' as const }
const stick = { ...buttons, movement: 'stick' as const }
const from = { x: 124, y: 307 }

test('横向滑动区补齐两键间隙，越过中线即可换向，手指小幅上下抖动不丢方向', () => {
  const { phone, keys, calls } = gamepad()
  phone.begin('touch', 1, 'right', from, slide)
  assert.equal(keys.sample().axis, 1)
  phone.move('touch', 1, 87, 272)
  assert.equal(keys.sample().axis, 1)
  phone.move('touch', 1, 78, 276)
  assert.equal(keys.sample().axis, -1)
  phone.move('touch', 1, 85, 312)
  assert.equal(keys.sample().axis, -1)
  phone.move('touch', 1, 101, 312)
  assert.equal(keys.sample().axis, 1)
  phone.move('touch', 1, 101, 180)
  assert.equal(keys.sample().axis, 0)
  phone.end('touch', 1)
  assert.deepEqual(calls, ['+right', '-right', '+left', '-left', '+right', '-right'])
})

test('浮动摇杆起点为中立，有死区，回中心即停，大幅拖出后松手不会继续移动', () => {
  const { phone, pad, keys, calls } = gamepad()
  phone.begin('touch', 7, 'right', from, stick)
  phone.begin('pointer', 16, 'right', from, stick, true)
  assert.equal(keys.sample().axis, 0)
  phone.move('pointer', 16, 129, 313)
  assert.equal(keys.sample().axis, 0)
  phone.move('touch', 7, 135, 310)
  assert.equal(keys.sample().axis, 1)
  phone.move('pointer', 16, 131, 299)
  assert.equal(keys.sample().axis, 1)
  phone.move('touch', 7, 126, 316)
  assert.equal(keys.sample().axis, 0)
  phone.move('touch', 7, 112, 316)
  assert.equal(keys.sample().axis, -1)
  phone.move('touch', 7, 0, 316)
  assert.equal(keys.sample().axis, -1)
  phone.move('touch', 7, 22, 54)
  assert.equal(keys.sample().axis, 0)
  phone.end('pointer', 16)
  phone.move('touch', 7, 120, 311)
  assert.equal(keys.sample().axis, 0)
  assert.equal(pad.stick, undefined)
  assert.deepEqual(calls, ['+right', '-right', '+left', '-left'])
})

test('摇杆拖动时另一根手指可连续二段跳，抬起摇杆只取消移动', () => {
  const { phone, keys, pad } = gamepad()
  phone.begin('touch', 41, 'left', { x: 35, y: 312 }, stick)
  phone.move('touch', 41, 52, 312)
  assert.equal(keys.sample().axis, 1)
  assert.equal(pad.stick?.x, 35)
  phone.begin('touch', 42, 'jump', { x: 693, y: 291 }, stick)
  assert.deepEqual(keys.sample(), { axis: 1, held: true, pressed: true })
  phone.end('touch', 42)
  assert.deepEqual(keys.sample(), { axis: 1, held: false, pressed: false })
  phone.begin('touch', 43, 'jump', { x: 700, y: 296 }, stick)
  phone.reconcile([43])
  assert.equal(pad.stick, undefined)
  assert.deepEqual(keys.sample(), { axis: 0, held: true, pressed: true })
  phone.end('touch', 43)
  assert.deepEqual(keys.sample(), { axis: 0, held: false, pressed: false })
})

test('技能滑入跳跃只触发一次，来回滑不会自动二段跳，关闭辅助后仅保留技能', () => {
  const { phone, keys, calls } = gamepad()
  phone.begin('touch', 1, 'skill', { x: 642, y: 315 }, buttons)
  phone.move('touch', 1, 680, 312)
  assert.equal(keys.sample().pressed, false)
  phone.move('touch', 1, 693, 312)
  assert.deepEqual(keys.sample(), { axis: 0, held: true, pressed: true })
  phone.move('touch', 1, 642, 312)
  phone.move('touch', 1, 711, 309)
  assert.deepEqual(keys.sample(), { axis: 0, held: true, pressed: false })
  phone.end('touch', 1)
  phone.begin('touch', 2, 'skill', { x: 642, y: 315 }, { ...buttons, assist: false })
  phone.move('touch', 2, 711, 309)
  assert.equal(keys.sample().held, false)
  phone.clear()
  assert.deepEqual(calls, ['+skill', '-skill', '+jump', '-jump', '+skill', '-skill'])
})

test('自定义按键相隔远或交换位置时，滑动区不会吞掉无关区域', () => {
  const { phone, keys } = gamepad()
  phone.begin('touch', 1, 'left', from, { ...slide, left: right, right: left })
  phone.move('touch', 1, 129, 322)
  assert.equal(keys.sample().axis, -1)
  phone.move('touch', 1, 56, 322)
  assert.equal(keys.sample().axis, 1)
  phone.end('touch', 1)
  phone.begin('touch', 2, 'right', { x: 720, y: 311 }, { ...slide, right: jump })
  phone.move('touch', 2, 400, 320)
  assert.equal(keys.sample().axis, 0)
  phone.end('touch', 2)
})

test('两路触点在方向区中间略有偏差不会产生反方向或残留第二个触点', () => {
  const { phone, keys, calls } = gamepad()
  phone.begin('pointer', 1, 'left', { x: 80, y: 304 }, slide, true)
  phone.begin('touch', 5, 'right', { x: 87, y: 305 }, slide)
  assert.equal(keys.sample().axis, -1)
  phone.end('touch', 5)
  assert.equal(keys.sample().axis, 0)
  assert.deepEqual(calls, ['+left', '-left'])
})

test('技能与跳跃的边界偏差只按一次，真实双指仍能一起使用两键', () => {
  const { phone, calls } = gamepad()
  phone.begin('touch', 11, 'skill', { x: 675, y: 297 }, buttons)
  phone.begin('pointer', 42, 'jump', { x: 681, y: 298 }, buttons, true)
  phone.end('touch', 11)
  phone.end('pointer', 42)
  assert.deepEqual(calls, ['+skill', '-skill'])
  phone.begin('pointer', 43, 'skill', { x: 642, y: 304 }, buttons, true)
  phone.begin('touch', 13, 'jump', { x: 723, y: 301 }, buttons)
  assert.deepEqual(calls.slice(-2), ['+skill', '+jump'])
  phone.clear()
  assert.deepEqual(calls.slice(-2), ['-skill', '-jump'])
})

test('滑动区与摇杆覆盖两键之间的缝隙，关闭触控辅助后不扩大跳跃和按键热区', () => {
  for (const rail of [slide, stick]) {
    assert.equal(nearbyKey({ ...rail, assist: false }, 82, 300), 'left')
    assert.equal(nearbyKey({ ...rail, assist: false }, 91, 300), 'right')
  }
  assert.equal(nearbyKey(buttons, 674, 312), 'jump')
  assert.equal(nearbyKey(buttons, 161, 312), 'right')
  assert.equal(nearbyKey(buttons, 6, 312), 'left')
  assert.equal(nearbyKey(buttons, 400, 312), undefined)
  assert.equal(nearbyKey({ ...buttons, assist: false }, 674, 312), undefined)
  assert.equal(nearbyKey({ ...buttons, assist: false }, 161, 312), undefined)
  assert.equal(nearbyKey({ ...slide, right: jump }, 400, 312), undefined)
})

test('各玩法有滑动区、摇杆和触控诊断，布局编辑时不遮挡拖动', () => {
  for (const name of ['classic', 'voyage', 'trial', 'fight'] as const) {
    const game = touchControls(name)
    for (const cls of ['thumb-bridge', 'thumb-stick', 'touch-readout']) {
      assert.ok(game.includes(cls))
      assert.ok(!touchControls(name, true).includes(cls))
    }
  }
})
