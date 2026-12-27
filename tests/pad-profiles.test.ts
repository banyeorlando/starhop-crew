import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { actions, readSettings, type PadKeys } from '../src/game/devices.ts'
import { PadDraft, padSummary, readPads, savedPad } from '../src/game/pad-profiles.ts'
import { geometry, positionKeys, moveKey, encodeKeys, hintSlot } from '../src/ui/pad-layout.ts'
import { setPositions } from '../src/ui/touch.ts'
import type { PadStyle } from '../src/game/pad-profiles.ts'

const old = Object.fromEntries(actions.map((k, i) => [k, { x: (i + 1) / 10, y: 0.7 }])) as PadKeys

test('旧布局保留给两种玩法 A 方案，新方案和单独恢复默认互不影响', () => {
  const p = { ...readSettings(null), layout: { landscape: old }, pads: readPads(null) }
  assert.equal(padSummary(p.pads), '经典 A · 远征 A')
  for (const scheme of ['classic', 'fight', 'voyage', 'trial'] as const)
    assert.deepEqual(savedPad(p, scheme, 'landscape').keys, old)
  const edit = new PadDraft(p, 'trial')
  assert.equal(edit.group, 'voyage')
  edit.reset('landscape')
  assert.equal(edit.style('landscape').keys, undefined)
  edit.select('B')
  edit.patch('portrait', { sizes: { jump: 135 }, gap: 12, opacity: { jump: 60, left: 75 } })
  edit.group = 'classic'
  edit.select('C')
  edit.patch('landscape', { gap: 8 })
  edit.southpaw = true
  // The settings object is still live in a paused game until explicit save.
  assert.equal(p.southpaw, false)
  assert.deepEqual(savedPad(p, 'trial', 'landscape').keys, old)
  assert.equal(padSummary(p.pads), '经典 A · 远征 A')
  edit.commit(p)
  assert.equal(padSummary(p.pads), '经典 C · 远征 B')
  assert.equal(p.southpaw, true)
  assert.deepEqual(savedPad(p, 'voyage', 'portrait'), {
    sizes: { jump: 135 },
    gap: 12,
    opacity: { jump: 60, left: 75 },
  })
  assert.equal(savedPad(p, 'trial', 'landscape').gap, undefined)
  assert.equal(savedPad(p, 'fight', 'landscape').gap, 8)
  assert.deepEqual(readPads(JSON.parse(JSON.stringify(p.pads))), p.pads)
  const again = new PadDraft(p, 'voyage')
  again.select('A')
  assert.equal(again.style('landscape').keys, undefined)
  again.group = 'classic'
  again.select('A')
  assert.deepEqual(again.style('landscape').keys, old)
})

test('损坏的局部数据不能污染其他键、尺寸、透明度或玩法', () => {
  const invalid = {
    classic: {
      active: '__proto__',
      slots: {
        A: {
          landscape: {
            gap: -1,
            sizes: { left: 600, jump: 120, drop: '90' },
            opacity: { echo: 0, jump: 45, skill: 100, notAnAction: 60 },
            keys: { ...old, jump: { x: NaN, y: 0.4 } },
          },
        },
      },
    },
    voyage: { active: 'B', slots: { B: { portrait: { gap: 16 } } } },
  }
  const pads = readPads(invalid)
  assert.equal(padSummary(pads), '经典 A · 远征 B')
  assert.deepEqual(pads.classic.slots.A?.landscape, { sizes: { jump: 120 }, opacity: { jump: 45, skill: 100 } })
  assert.equal(pads.voyage.slots.B?.portrait?.gap, 16)
  assert.deepEqual(readPads({ classic: null, voyage: [] }), readPads(undefined))
})

test('大小手预设只应用在当前布局与方向，保留其它调节', () => {
  const edit = new PadDraft({ ...readSettings(null), pads: readPads(null) })
  edit.patch('landscape', { keys: old, opacity: { left: 85 } })
  edit.preset('landscape', 'small')
  assert.equal(edit.style('landscape').sizes?.jump, 85)
  assert.equal(edit.style('landscape').opacity?.left, 85)
  assert.equal(edit.style('landscape').keys, undefined)
  assert.equal(edit.style('portrait').sizes, undefined)
  edit.preset('landscape', 'large')
  assert.equal(edit.style('landscape').sizes?.echo, 120)
  edit.reset('landscape')
  assert.deepEqual(edit.style('landscape'), {})
})

test('单独调整大小和透明度，编辑显示与实际按键尺寸相同，方向换边后参数跟随动作', () => {
  const view = geometry(844, 390, 47, 21, 0, false, {
    sizes: { jump: 145, left: 85 },
    opacity: { jump: 55, left: 80 },
    gap: 10,
  })
  assert.equal(view.size('jump'), Math.round(view.main * 1.45))
  assert.equal(view.size('left'), Math.round(view.main * 0.85))
  assert.equal(view.size('right'), view.main)
  const style = new Map<string, string>()
  const el = {
    style: { setProperty: (key: string, value: string) => style.set(key, value) },
  } as unknown as HTMLElement
  for (const southpaw of [true, false]) {
    const keys = positionKeys(view, { layout: {}, southpaw })
    assert.ok(keys.left.x < keys.right.x)
    assert.equal(keys.jump.x < 422, southpaw)
    setPositions(el, view, keys)
    assert.equal(style.get('--jump-size'), view.size('jump') + 'px')
    assert.equal(style.get('--jump-alpha'), '0.55')
    assert.equal(style.get('--right-alpha'), '1')
    assert.equal(style.get('--jump-y'), keys.jump.y - view.size('jump') / 2 + 'px')
    const adjusted = moveKey(view, keys, 'drop', keys.jump)
    assert.ok(
      Math.max(Math.abs(adjusted.drop.x - keys.jump.x), Math.abs(adjusted.drop.y - keys.jump.y)) >=
        (view.size('jump') + view.size('drop')) / 2 + 10,
    )
    assert.deepEqual(
      positionKeys(view, { layout: { landscape: encodeKeys(view, keys, southpaw) }, southpaw }),
      keys,
    )
  }
})

test('极端按键尺寸、排列和间距在手机横竖屏避开刘海、工具区与手势条，两侧都能落指', () => {
  const all = Object.fromEntries(actions.map((k) => [k, 150]))
  const mixed = Object.fromEntries(actions.map((k, i) => [k, i % 2 ? 75 : 150]))
  const cluster = Object.fromEntries(actions.map((k) => [k, { x: 0.9, y: 0.7 }])) as PadKeys
  const sizes: PadStyle[] = [
    { sizes: all, gap: 20 },
    { sizes: mixed, gap: 4 },
    { sizes: all, gap: 9 },
    { sizes: mixed, gap: 15 },
  ]
  for (const [w, h, side, bottom, top] of [
    [320, 568, 0, 0, 20],
    [360, 640, 0, 0, 0],
    [390, 844, 0, 34, 47],
    [414, 414, 0, 0, 0],
    [430, 932, 0, 34, 59],
    [540, 360, 0, 0, 0],
    [568, 320, 0, 0, 0],
    [640, 280, 44, 21, 0],
    [667, 375, 0, 0, 0],
    [720, 320, 44, 21, 0],
    [740, 320, 44, 21, 0],
    [812, 315, 44, 21, 0],
    [844, 390, 47, 21, 0],
    [896, 375, 44, 21, 0],
    [915, 412, 47, 21, 0],
    [932, 430, 59, 21, 0],
    [1024, 768, 0, 20, 0],
    [768, 1024, 0, 20, 20],
    [960, 540, 0, 0, 0],
    [1280, 720, 0, 0, 0],
  ]) {
    for (const southpaw of [true, false])
      for (const large of [true, false])
        for (const style of sizes) {
          const v = geometry(w, h, side, bottom, top, large, style)
          for (const layout of [{}, { [v.orientation]: cluster }]) {
            const keys = positionKeys(v, { layout, southpaw })
            const detail = JSON.stringify({ w, h, large, southpaw, style })
            assert.equal(v.gap, style.gap)
            for (const [i, id] of actions.entries()) {
              const key = keys[id],
                half = v.size(id) / 2
              assert.ok(half >= 22, id + ' 太小 ' + detail)
              assert.ok(key.x - half >= v.side && key.x + half <= w - v.side, id + ' 水平越界 ' + detail)
              assert.ok(key.y - half >= v.top && key.y + half <= h - v.base, id + ' 纵向越界 ' + detail)
              for (const other of actions.slice(i + 1)) {
                const d = Math.max(Math.abs(key.x - keys[other].x), Math.abs(key.y - keys[other].y))
                assert.ok(d >= half + v.size(other) / 2 + v.gap, id + ' 与 ' + other + ' 间距不足 ' + detail)
              }
            }
            const hint = hintSlot(v, keys)
            assert.ok(
              hint.width >= 105 && hint.x - hint.width / 2 >= v.side && hint.x + hint.width / 2 <= w - v.side,
            )
          }
        }
  }
})

test('靠近中央的自定义键仍留出一行不会被手指按住的提示', () => {
  const v = geometry(393, 502, 0, 27, 31, true, {
    sizes: { left: 141, right: 118, jump: 123, drop: 124, skill: 136, swap: 147, echo: 141, interact: 112 },
    gap: 8,
  })
  const p: PadKeys = {
    left: { x: 131, y: 188.5 },
    right: { x: 333.5, y: 428.5 },
    jump: { x: 59.5, y: 428.5 },
    drop: { x: 264.5, y: 247 },
    skill: { x: 150.5, y: 428.5 },
    swap: { x: 139, y: 334 },
    echo: { x: 248, y: 336 },
    interact: { x: 52, y: 345 },
  }
  const keys = positionKeys(v, { layout: { portrait: encodeKeys(v, p, false) }, southpaw: false })
  const hint = hintSlot(v, keys)
  for (const id of v.visible) {
    const r = v.size(id) / 2
    assert.ok(Math.abs(keys[id].y - hint.y) >= r + 23 || Math.abs(keys[id].x - hint.x) >= r + hint.width / 2, id)
  }
})

test('宽窄键纵向错开时按实际外边界给提示留空', () => {
  const v = geometry(489, 615, 0, 15, 25, true, {
    sizes: { left: 141, right: 86, jump: 123, drop: 147, skill: 120, swap: 97, echo: 76, interact: 124 },
    gap: 8,
  })
  const p: PadKeys = {
    left: { x: 318.5, y: 531.5 },
    right: { x: 428.5, y: 556.5 },
    jump: { x: 61.5, y: 539.5 },
    drop: { x: 411, y: 404 },
    skill: { x: 186.5, y: 549.5 },
    swap: { x: 173.5, y: 178 },
    echo: { x: 318, y: 431 },
    interact: { x: 69, y: 413 },
  }
  const hint = hintSlot(v, p)
  for (const id of v.visible) {
    const r = v.size(id) / 2
    assert.ok(Math.abs(p[id].y - hint.y) >= r + 23 || Math.abs(p[id].x - hint.x) >= r + hint.width / 2, id)
  }
})

test('首次打开远征双排编辑时辅助键与原有按键中心对齐，单独调透明度不会移动它们', () => {
  const p = readSettings(null)
  const edit = new PadDraft(p, 'voyage')
  edit.patch('portrait', { opacity: { jump: 55 } })
  edit.commit(p)
  const copy = readSettings(JSON.stringify(p))
  assert.deepEqual(copy, p)
  for (const style of [undefined, savedPad(copy, 'trial', 'portrait')]) {
    const view = geometry(390, 844, 0, 34, 47, false, style)
    const keys = positionKeys(view, { southpaw: false })
    assert.equal((keys.drop.x + keys.echo.x) / 2, (keys.left.x + keys.right.x) / 2)
    assert.equal(
      (keys.swap.x + keys.interact.x) / 2,
      view.width - view.inset - (view.main + view.unit + view.gap) / 2,
    )
  }
})
