import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { blank, template } from '../src/workshop/board.ts'
import { classicProject, proof, writeProject, readProject } from '../src/workshop/project.ts'
import { diagnose } from '../src/workshop/check.ts'
import * as edit from '../src/workshop/edit.ts'

test('打开工坊即可试玩特制地图，预置线路两次跳跃三星完成', () => {
  assert.equal(typeof edit.starter, 'function')
  const draft = edit.starter()
  assert.deepEqual(diagnose(draft.board), [])
  assert.equal(proof(readProject(writeProject(draft)))?.stars, 3)
})

test('按网格绘制和反向拉伸地形，角色锚点取脚底，拖放物件可用半格', () => {
  assert.equal(typeof edit.place, 'function')
  const b = blank()
  const at = (x: number, y: number) => ({ x, y })
  const i = edit.place(b, 'island', at(206, 155), 16, at(161, 162))
  assert.deepEqual(b.pieces[i], { type: 'island', x: 160, y: 160, width: 48 })
  edit.stretch(b.pieces[i], 240)
  assert.equal(edit.hit(b, at(231, 166)), i)
  edit.stretch(b.pieces[i], 112)
  assert.equal(edit.hit(b, at(231, 166)), -1)
  const j = edit.place(b, 'start', at(42, 213), 16)
  assert.equal(j, 1)
  assert.equal(b.pieces.filter((p) => p.type === 'start').length, 1)
  assert.equal(b.pieces[j].y, 224)
  edit.shift(b, j, 9, -7, 8)
  assert.deepEqual(b.pieces[j], { type: 'start', x: 48, y: 216 })
  const k = edit.place(b, 'fruit', at(81, 180), 16)
  assert.deepEqual(b.pieces[k], { type: 'fruit', x: 88, y: 184 })
  assert.equal(edit.hit(b, at(88, 184)), k)
  assert.equal(edit.place(b, 'fruit', at(81, 180), 16), k)
  assert.equal(b.pieces.filter((p) => p.type === 'fruit').length, 1)
})

test('起终点唯一，锁定编队不可意外移动，传送环自动配对，符文顺序可调', () => {
  assert.equal(typeof edit.remove, 'function')
  const b = template(83)
  const i = b.pieces.findIndex((p) => p.type === 'enemy')
  const j = b.pieces.findIndex((p) => p.type === 'goal')
  const before = JSON.stringify(b)
  edit.shift(b, i, 16, 16, 16)
  edit.remove(b, i)
  edit.remove(b, j)
  assert.equal(JSON.stringify(b), before)
  assert.equal(edit.place(b, 'enemy', { x: 56, y: 80 }, 16), -1)
  const room = blank()
  room.mode = 'runes'
  for (const x of [48, 96, 192, 256]) edit.place(room, 'portal', { x, y: 220 }, 16)
  assert.deepEqual(
    room.pieces.flatMap((p) => (p.type === 'portal' ? [p.pair] : [])),
    [1, 1, 2, 2],
  )
  const a = edit.place(room, 'token', { x: 48, y: 120 }, 16)
  const other = edit.place(room, 'token', { x: 96, y: 120 }, 16)
  const p = room.pieces[a]
  assert.equal(edit.reorder(room, a, 1), other)
  assert.equal(room.pieces[other], p)
})

test('编辑动作逐笔撤销，改布局清除录像，改名称保留，撤销后可找回上张图和录像', () => {
  assert.equal(typeof edit.History, 'function')
  const draft = classicProject(0)
  const h = new edit.History(draft)
  assert.equal(h.canUndo, false)
  h.change((b) => {
    b.name = '星星'
  })
  assert.equal(h.current.tape, draft.tape)
  h.change((b) => {
    b.pieces[0].x += 16
  })
  assert.equal(h.current.tape, undefined)
  assert.equal(h.undo(), true)
  assert.equal(h.current.tape, draft.tape)
  assert.ok(h.redo())
  assert.equal(h.current.tape, undefined)
  assert.ok(h.undo())
  h.replace({ board: blank() })
  assert.equal(h.canRedo, false)
  assert.ok(h.undo())
  assert.equal(h.current.board.name, '星星')
  assert.equal(h.current.tape, draft.tape)
  assert.equal(draft.board.name, '青风谷')
  assert.ok(!h.change(() => {}))
})

test('切换模式时不丢弃物件，原模式专用机关会在检查中标记', () => {
  assert.equal(typeof edit.switchMode, 'function')
  const b = template(11)
  edit.switchMode(b, 'survive')
  assert.equal(b.mode, 'survive')
  assert.ok(b.duration > 0)
  assert.equal(b.storm, 0)
  assert.ok(diagnose(b).some((i) => i.code === 'mode'))
})

test('用细网格在地图最右边放置地形时，宽度仍为整格，重开草稿不会丢失', () => {
  for (const kind of ['island', 'ground'] as const)
    for (const step of [1, 4, 8, 16]) {
      for (let gap = 1; gap <= 64; gap++) {
        const b = blank()
        const i = edit.place(b, kind, { x: b.width - gap, y: 120 }, step)
        const p = b.pieces[i]
        assert.ok('width' in p)
        assert.ok(p.width >= 16 && p.x + p.width <= b.width)
        assert.equal(p.width % 16, 0)
        assert.deepEqual(readProject(writeProject({ board: b })).board, b)
      }
    }
})
