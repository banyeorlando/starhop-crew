import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { ControlsPad } from '../src/game/controls.ts'
import { TouchPad, FingerContacts } from '../src/game/touch.ts'

function input() {
  const pad = new ControlsPad()
  const calls: string[] = []
  const fingers = new TouchPad((key, down) => {
    calls.push((down ? '+' : '-') + key)
    if (key === 'jump' || key === 'left' || key === 'right' || key === 'drop') {
      if (down) pad.press(key, key)
      else pad.release(key)
    }
  })
  return { fingers, pad, calls, phone: new FingerContacts(fingers) }
}
const point = { x: 70, y: 200 },
  jump = { x: 650, y: 200 }

test('右移加跳跃时 Safari 漏掉 pointerup，触点清单仍能只松开右移', () => {
  const { pad, phone, calls } = input()
  phone.begin('pointer', 81, 'right', point)
  phone.begin('touch', 12, 'right', point)
  phone.begin('pointer', 82, 'jump', jump)
  phone.begin('touch', 15, 'jump', jump)
  assert.deepEqual(calls, ['+right', '+jump'])
  assert.deepEqual(pad.sample(), { axis: 1, pressed: true, held: true })
  phone.reconcile([15])
  assert.deepEqual(pad.sample(), { axis: 0, pressed: false, held: true })
  phone.end('pointer', 81)
  phone.end('touch', 12)
  phone.end('pointer', 82)
  phone.reconcile([])
  assert.deepEqual(calls, ['+right', '+jump', '-right', '-jump'])
})
test('touchend 和 pointerup 任意一个到达都释放，长按期间不会因时间而中断', () => {
  for (const source of ['touch', 'pointer'] as const) {
    const { pad, phone, calls } = input()
    phone.begin('touch', 0, 'right', point)
    phone.begin('pointer', 43, 'right', point, undefined, true)
    for (let i = 0; i < 3600; i++) {
      phone.reconcile([0])
      assert.equal(pad.sample().axis, 1)
    }
    phone.end(source, source === 'touch' ? 0 : 43)
    assert.equal(pad.sample().axis, 0)
    assert.deepEqual(calls, ['+right', '-right'])
  }
})
test('上次手势结束事件全部丢失，新主触点和空触点清单都能清掉残留', () => {
  const { phone, pad } = input()
  phone.begin('pointer', 1, 'right', point, undefined, true)
  phone.begin('touch', 2, 'right', point)
  phone.begin('pointer', 3, 'left', jump, undefined, true)
  assert.equal(pad.sample().axis, -1)
  phone.reconcile([])
  assert.equal(pad.sample().axis, 0)
  phone.begin('touch', 700, 'right', point)
  phone.clear()
  phone.move('touch', 700, 120, 240)
  assert.equal(pad.sample().axis, 0)
})
test('跨键滑动依据两颗按键的实际位置，移出按键或滑到空白不会卡住', () => {
  const { phone, pad } = input()
  const rail = {
    left: { left: 200, top: 170, right: 260, bottom: 230 },
    right: { left: 50, top: 210, right: 110, bottom: 270 },
  }
  phone.begin('touch', 5, 'right', { x: 80, y: 238 }, rail)
  assert.equal(pad.sample().axis, 1)
  phone.move('touch', 5, 160, 218)
  assert.equal(pad.sample().axis, 0)
  phone.move('touch', 5, 224, 212)
  assert.equal(pad.sample().axis, -1)
  phone.move('touch', 5, 750, 50)
  assert.equal(pad.sample().axis, 0)
})

test('同一触点的两路坐标有偏差时，另一根手指仍按着也能释放残留的右移', () => {
  const { phone, pad } = input()
  phone.begin('pointer', 41, 'right', point)
  phone.begin('touch', 8, 'right', { x: 84, y: 199 })
  phone.begin('pointer', 42, 'jump', jump)
  phone.begin('touch', 9, 'jump', jump)
  phone.reconcile([9])
  assert.deepEqual(pad.sample(), { axis: 0, pressed: true, held: true })
})

test('窗口事件联动模拟双指右移和跳跃、系统中断与控件卸载', async (t) => {
  const { bindTouch } = await import('../src/ui/touch.ts')
  const window = new EventTarget()
  const document = new EventTarget()
  let unmount = () => {}
  class Target extends EventTarget {
    dataset: { pad: string } = { pad: 'right' }
    classList = { toggle: () => {} }
    querySelector() {
      return this
    }
    contains() {
      return true
    }
    closest(query: string) {
      return query === '.arrows' ? null : this
    }
  }
  class Watch {
    constructor(change: () => void) {
      unmount = change
    }
    observe() {}
    disconnect() {}
  }
  const original = Object.getOwnPropertyDescriptors(globalThis)
  const stubs = { window, document, Element: Target, MutationObserver: Watch }
  for (const [key, value] of Object.entries(stubs))
    Object.defineProperty(globalThis, key, { value, configurable: true })
  t.after(() => {
    for (const key of Object.keys(stubs)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key])
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  const ui = new Target(),
    jump = new Target(),
    game = new ControlsPad(),
    abort = new AbortController()
  jump.dataset.pad = 'jump'
  bindTouch(ui as unknown as HTMLElement, abort.signal, (key, down) => {
    if (key === 'right' || key === 'jump') {
      if (down) game.press(key, key)
      else game.release(key)
    }
  })
  const right = { identifier: 5, clientX: 90, clientY: 300, target: ui }
  const other = { identifier: 27, clientX: 730, clientY: 310, target: jump }
  const start = () => {
    ui.dispatchEvent(
      Object.assign(new Event('pointerdown'), {
        pointerType: 'touch',
        pointerId: 103,
        isPrimary: true,
        button: 0,
        clientX: 90,
        clientY: 300,
      }),
    )
    window.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [right], changedTouches: [right] }))
    assert.equal(game.sample().axis, 1)
  }
  start()
  window.dispatchEvent(
    Object.assign(new Event('touchstart'), { touches: [other, right], changedTouches: [other] }),
  )
  assert.deepEqual(game.sample(), { axis: 1, pressed: true, held: true })
  window.dispatchEvent(Object.assign(new Event('touchend'), { touches: [right], changedTouches: [other] }))
  assert.deepEqual(game.sample(), { axis: 1, pressed: false, held: false })
  window.dispatchEvent(Object.assign(new Event('touchend'), { touches: [], changedTouches: [right] }))
  assert.equal(game.sample().axis, 0)
  for (const end of ['blur', 'orientationchange', 'pagehide', 'pageshow']) {
    start()
    window.dispatchEvent(new Event(end))
    assert.equal(game.sample().axis, 0)
  }
  for (const end of ['visibilitychange', 'freeze']) {
    start()
    document.dispatchEvent(new Event(end))
    assert.equal(game.sample().axis, 0)
  }
  start()
  unmount()
  assert.equal(game.sample().axis, 0)
  start()
  abort.abort()
  assert.equal(game.sample().axis, 0)
})
