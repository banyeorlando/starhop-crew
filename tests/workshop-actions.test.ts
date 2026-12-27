import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { blank, template } from '../src/workshop/board.ts'
import { starter } from '../src/workshop/edit.ts'
import * as actions from '../src/workshop/actions.ts'

test('连续画水果和快速擦除经过的每一格，不能顺手擦掉起终点', () => {
  assert.equal(typeof actions.line, 'function')
  const b = blank()
  const from = { x: 33, y: 103 },
    to = { x: 135, y: 103 }
  actions.line(b, 'fruit', from, to, 16)
  assert.equal(b.pieces.filter((p) => p.type === 'fruit').length, 7)
  actions.line(b, 'erase', to, from, 16)
  assert.equal(b.pieces.length, 3)
  actions.line(b, 'erase', { x: 42, y: 212 }, { x: 437, y: 212 }, 16)
  assert.equal(b.pieces.length, 3)
})

test('属性修改遵守边界，无法编辑原版编队，物件尺寸对齐地块单位', () => {
  assert.equal(typeof actions.updateField, 'function')
  const b = blank()
  actions.updateField(b, 0, 'width', '101')
  assert.equal('width' in b.pieces[0] && b.pieces[0].width, 96)
  actions.updateField(b, -1, 'columns', '44')
  assert.equal(b.width, 704)
  actions.updateField(b, 0, 'x', '1e6')
  assert.ok(b.pieces[0].x < 1e6)
  actions.updateField(b, -1, 'name', '   ')
  assert.ok(b.name.trim())
  const boss = template(83)
  const i = boss.pieces.findIndex((p) => p.type === 'enemy')
  const origin = boss.pieces[i].x
  actions.updateField(boss, i, 'x', '18')
  assert.equal(boss.pieces[i].x, origin)
})

test('草稿和上次替换前的备份分开，存储失败时仍可编辑且不会写游戏存档', () => {
  assert.equal(typeof actions.Drafts, 'function')
  const data = new Map<string, string>()
  const drafts = new actions.Drafts({
    setItem(key, value) {
      data.set(key, value)
    },
    getItem(key) {
      return data.get(key) ?? null
    },
  })
  assert.ok(drafts.write(starter()))
  assert.ok(drafts.write({ board: blank() }, true))
  assert.equal(drafts.read()?.board.name, blank().name)
  assert.equal(drafts.read(true)?.board.name, starter().board.name)
  assert.ok([...data.keys()].every((k) => k.startsWith('starhop.workshop.')))
  const blocked = new actions.Drafts({
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  })
  assert.equal(blocked.read(), undefined)
  assert.equal(blocked.write(starter()), false)
})
