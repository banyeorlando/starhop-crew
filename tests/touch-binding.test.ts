import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings } from '../src/game/devices.ts'
import { bindTouch } from '../src/ui/touch.ts'

test('触摸绑定按实际布局补齐热区、识别双事件、反馈触感和诊断，并隔离试跳与菜单', (t) => {
  const window = new EventTarget()
  const document = new EventTarget()
  const pulse: number[] = []
  const calls: string[] = []
  const settings = readSettings('{"movement":"slide","touchDebug":true,"haptics":true}')
  let refresh = () => {}
  let resize = () => {}
  class Resize {
    constructor(fn: () => void) {
      resize = fn
    }
    observe() {}
    disconnect() {}
  }
  class Watch {
    constructor(fn: () => void) {
      refresh = fn
    }
    observe() {}
    disconnect() {}
  }
  class Node extends EventTarget {
    dataset: Record<string, string> = {}
    ownerDocument = {
      defaultView: {
        innerWidth: 768,
        innerHeight: 375,
        getComputedStyle: () => ({
          getPropertyValue: (name: string) => (name === '--safe-bottom' ? '21px' : '0px'),
        }),
      },
    }
    classList = { toggle() {} }
    style = { setProperty() {} }
    textContent = ''
    left = 0
    constructor(pad = '', x = 0) {
      super()
      this.left = x
      if (pad) this.dataset.pad = pad
    }
    getBoundingClientRect() {
      return { left: this.left, right: this.left + 60, top: 290, bottom: 350, width: 60, height: 60 }
    }
    contains() {
      return true
    }
    closest(selector: string): Node | null {
      if (selector === '.pad-preview') return previewOwner
      if (selector === '.arrows') return this.dataset.pad === 'left' || this.dataset.pad === 'right' ? board : null
      if (selector.includes('button')) return this.dataset.pad || this === pause ? this : null
      return null
    }
    querySelector(selector: string): Node | null {
      if (selector.startsWith('.touch:')) return board
      if (selector.startsWith('.')) return widgets[selector] ?? null
      return keys.find((node) => selector.includes('"' + node.dataset.pad + '"')) ?? null
    }
    querySelectorAll() {
      return keys
    }
  }
  const ui = new Node(),
    board = new Node(),
    pause = new Node()
  let previewOwner: Node | null = null
  const keys = [new Node('left', 25), new Node('right', 101), new Node('jump', 668), new Node('skill', 600)]
  const widgets: Record<string, Node> = {
    '.thumb-bridge': new Node(),
    '.thumb-stick': new Node(),
    '.touch-readout': new Node(),
  }
  const original = Object.getOwnPropertyDescriptors(globalThis)
  const stubs = {
    window,
    document,
    Element: Node,
    MutationObserver: Watch,
    ResizeObserver: Resize,
    navigator: { vibrate: (n: number) => pulse.push(n) },
  }
  for (const [key, value] of Object.entries(stubs))
    Object.defineProperty(globalThis, key, { value, configurable: true })
  const abort = new AbortController()
  t.after(() => {
    abort.abort()
    for (const key of Object.keys(stubs)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key])
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  bindTouch(
    ui as unknown as HTMLElement,
    abort.signal,
    (key, down) => calls.push((down ? '+' : '-') + key),
    () => settings,
  )
  const touch = (target: Node, x: number) => ({ identifier: 2, target, clientX: x, clientY: 320 })
  const send = (name: string, point: ReturnType<typeof touch>) => {
    const touches = name === 'touchend' ? [] : [point]
    window.dispatchEvent(
      Object.assign(new Event(name, { cancelable: true }), { changedTouches: [point], touches }),
    )
  }
  const pointer = { pointerType: 'touch', pointerId: 82, clientX: 89, clientY: 320, button: 0, isPrimary: true }
  ui.dispatchEvent(Object.assign(new Event('pointerdown', { cancelable: true }), pointer))
  send('touchstart', touch(ui, 89))
  assert.deepEqual(calls, ['+left'])
  assert.equal(pulse.length, 1)
  assert.match(widgets['.touch-readout'].textContent, /左移/)
  refresh() // A countdown may have been removed without replacing the control pad.
  send('touchmove', touch(ui, 117))
  assert.deepEqual(calls, ['+left', '-left', '+right'])
  window.dispatchEvent(Object.assign(new Event('pointercancel'), pointer))
  assert.match(widgets['.touch-readout'].textContent, /取消/)
  send('touchend', touch(ui, 117))
  send('touchstart', touch(pause, 734))
  send('touchend', touch(pause, 734))
  assert.deepEqual(calls, ['+left', '-left', '+right', '-right'])
  send('touchstart', touch(ui, 734))
  send('touchend', touch(ui, 734))
  assert.deepEqual(calls.slice(-2), ['+jump', '-jump'])
  send('touchstart', touch(keys[3], 650))
  send('touchmove', touch(keys[3], 680))
  send('touchend', touch(keys[3], 680))
  assert.deepEqual(calls.slice(-4), ['+skill', '-skill', '+jump', '-jump'])
  previewOwner = new Node()
  refresh()
  send('touchstart', touch(keys[0], 42))
  assert.equal(calls.length, 10)
  previewOwner = null
  refresh()
  for (const [event, props] of [
    ['lostpointercapture', { pointerType: '' }],
    ['pointerout', { relatedTarget: null, buttons: 0 }],
    ['pointerup', { pointerType: '' }],
  ] as const) {
    ui.dispatchEvent(Object.assign(new Event('pointerdown'), pointer))
    window.dispatchEvent(Object.assign(new Event(event), pointer, props))
    assert.deepEqual(calls.slice(-2), ['+left', '-left'], event)
  }
  const count = calls.length
  const bar = { ...touch(ui, 698), clientY: 359 }
  send('touchstart', bar)
  send('touchend', bar)
  assert.equal(calls.length, count, '辅助点击区不能扩展进系统底部手势区')
  keys[2].left = 433
  resize()
  send('touchstart', touch(ui, 501))
  send('touchend', touch(ui, 501))
  assert.deepEqual(calls.slice(-2), ['+jump', '-jump'], '尺寸变化后触摸热区跟随实际按键')
  abort.abort()
  const legacy = new AbortController()
  bindTouch(ui as unknown as HTMLElement, legacy.signal, (key, down) => calls.push((down ? '+' : '-') + key))
  send('touchstart', touch(keys[0], 42))
  send('touchmove', touch(keys[0], 129))
  send('touchend', touch(keys[0], 129))
  legacy.abort()
  assert.deepEqual(calls.slice(-4), ['+left', '-left', '+right', '-right'], '沿用默认接口时也能按住换向')
})
