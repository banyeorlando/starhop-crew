import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { actions, readSettings, saveSettings, type Action } from '../src/game/devices.ts'
import {
  geometry,
  positionKeys,
  encodeKeys,
  moveKey,
  hintSlot,
  type ButtonPositions,
} from '../src/ui/pad-layout.ts'
import { optionsView } from '../src/ui/options.ts'

const layout = geometry(844, 390, 47, 21, 0, false)
const old = readSettings(null)
function playable(keys: ButtonPositions, view: ReturnType<typeof geometry>) {
  for (const [i, a] of actions.entries()) {
    const p = keys[a],
      half = view.size(a) / 2
    assert.ok(p.x - half >= view.side && p.x + half <= view.width - view.side, a + ' 横向越界')
    assert.ok(p.y - half >= view.top && p.y + half <= view.height - view.base, a + ' 纵向越界')
    for (const b of actions.slice(i + 1)) {
      const q = keys[b],
        gap = half + view.size(b) / 2
      assert.ok(Math.abs(p.x - q.x) >= gap || Math.abs(p.y - q.y) >= gap, '重叠 ' + a + ' ' + b)
    }
  }
}

test('八个按钮可以独立调整，松手不会覆盖其他按钮，越界会约束在安全区', () => {
  const keys = positionKeys(layout, old)
  playable(keys, layout)
  for (const id of actions) {
    const next = moveKey(layout, keys, id, { x: 344, y: 133 })
    assert.deepEqual(next[id], { x: 344, y: 133 })
    for (const k of actions) if (k !== id) assert.deepEqual(next[k], keys[k])
    playable(next, layout)
    const blocked = moveKey(layout, keys, id, keys[id === 'left' ? 'jump' : 'left'])
    playable(blocked, layout)
    const edge = moveKey(layout, keys, id, { x: -20, y: 800 })
    playable(edge, layout)
  }
})
test('横竖屏分别存布局，换设备尺寸和左右手后无重叠，恢复只影响当前方向', () => {
  const p = readSettings(null)
  const keys = moveKey(layout, positionKeys(layout, p), 'jump', { x: 600, y: 122 })
  p.layout.landscape = encodeKeys(layout, keys, false)
  assert.deepEqual(positionKeys(layout, p), keys)
  const tall = geometry(390, 844, 0, 34, 47, false)
  assert.deepEqual(positionKeys(tall, p), positionKeys(tall, old))
  p.layout.portrait = encodeKeys(tall, moveKey(tall, positionKeys(tall, p), 'skill', { x: 130, y: 452 }), false)
  let text = ''
  saveSettings(p, {
    setItem: (_, data) => {
      text = data
    },
  })
  assert.deepEqual(readSettings(text), p)
  p.southpaw = true
  const mirrored = positionKeys(layout, p)
  assert.equal(mirrored.jump.x, 844 - keys.jump.x)
  assert.deepEqual(encodeKeys(layout, mirrored, true), p.layout.landscape)
  for (const [w, h, side, base, top] of [
    [320, 568, 0, 0, 20],
    [390, 844, 0, 34, 47],
    [414, 896, 0, 34, 44],
    [568, 320, 0, 0, 0],
    [667, 320, 44, 21, 0],
    [740, 320, 0, 0, 0],
    [812, 375, 44, 21, 0],
    [852, 393, 59, 21, 0],
    [932, 430, 59, 21, 0],
    [1024, 768, 0, 20, 0],
  ]) {
    for (const large of [true, false]) {
      const view = geometry(w, h, side, base, top, large)
      const placed = positionKeys(view, p)
      playable(placed, view)
      const hint = hintSlot(view, placed)
      assert.ok(hint.width >= 105 && hint.x >= hint.width / 2 && hint.x + hint.width / 2 <= w)
      for (const k of actions) {
        const r = view.size(k) / 2
        assert.ok(Math.abs(placed[k].y - hint.y) >= r + 23 || Math.abs(placed[k].x - hint.x) >= r + hint.width / 2)
      }
    }
  }
  delete p.layout.landscape
  assert.ok(p.layout.portrait)
})
test('错乱的布局不污染本地存档，设置中可进入拖动编辑器', () => {
  const keys = Object.fromEntries(actions.map((k: Action) => [k, { x: 0.5, y: 0.5 }]))
  const p = readSettings(JSON.stringify({ layout: { landscape: keys, portrait: { jump: { x: -1, y: 2 } } } }))
  assert.equal(p.layout.portrait, undefined)
  playable(positionKeys(layout, p), layout)
  assert.match(optionsView(p, 'phone'), /data-action="arrange-pad"/)
})
