import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels } from '../src/game/levels.ts'
import { blank, template } from '../src/workshop/board.ts'
import * as io from '../src/workshop/project.ts'

test('252 关从纯 JSON 重新构建后都能以真实操作三星通关，修改后不沿用失效记录', () => {
  assert.equal(typeof io.proof, 'function')
  for (const [i, l] of levels.entries()) {
    const draft = io.classicProject(i)
    const second = io.readProject(io.writeProject(draft))
    assert.deepEqual(second, draft)
    const result = io.proof(second)
    assert.equal(result?.stars, 3, l.name)
    assert.ok(result && result.trace.length > 2, l.name)
    assert.equal(io.proof({ ...second, tape: second.tape?.slice(0, -2) }), undefined, l.name)
    assert.equal(io.proof({ ...second, tape: second.tape + 'AA' }), undefined, l.name)
  }
  const first = io.classicProject(0)
  first.board.pieces.find((p) => p.type === 'goal')!.y -= 16
  assert.equal(io.proof(first), undefined)
})

test('未完成的房间可以保存和继续编辑，导入数据限制类型和容量', () => {
  assert.equal(typeof io.writeProject, 'function')
  const b = blank()
  b.pieces.push({ type: 'portal', x: 100, y: 224, pair: 1 })
  const saved = io.writeProject({ board: b })
  assert.deepEqual(io.readProject(saved), { board: b })
  assert.throws(() => io.readProject('{破损文件'))
  assert.throws(() => io.readProject('a'.repeat(550000)), /过大/)
  interface EditableJson {
    version: unknown
    tape: unknown
    board: Record<string, unknown> & { pieces: Record<string, unknown>[] }
  }
  const bad = (change: (data: EditableJson) => void) => {
    const raw = JSON.parse(saved)
    change(raw)
    assert.throws(() => io.readProject(JSON.stringify(raw)))
  }
  bad((d) => (d.version = 99))
  bad((d) => (d.board.rules = { contact: 'x' }))
  bad((d) => (d.board.width = 1e9))
  bad((d) => (d.board.theme = -1))
  bad((d) => (d.board.name = 'a'.repeat(80)))
  bad((d) => (d.board.pieces[0].width = '16'))
  bad((d) => (d.board.pieces[0].x = null))
  bad((d) => d.board.pieces.push({ type: 'gate', x: 128, y: 224, mask: 7 }))
  bad((d) => d.board.pieces.push({ type: 'token', x: 128, y: 224, mask: 5 }))
  bad((d) => d.board.pieces.push({ type: 'gate', x: 128, y: 112, mask: 1 }))
  bad((d) => (d.board.pieces[0].type = 'constructor'))
  bad((d) => (d.board.pieces[0].y = -1e6))
  bad((d) => d.board.pieces.push({ type: 'enemy', enemy: '__proto__', x: 100, y: 110, phase: 0, range: 0 }))
  bad((d) => (d.board.pieces = Array(300).fill(d.board.pieces[0])))
  bad((d) => d.board.pieces.push(d.board.pieces[1]))
  bad((d) => (d.board.script = 'unknown'))
  bad((d) => (d.tape = 'not a recording'))
  assert.throws(() => io.readProject(saved.replace('"board"', '"__proto__":{}, "board"')))
})

test('导出为 Level 源码时保留风场、电路和已锁定的原版编队，标题中的引号不会脱出字符串', () => {
  assert.equal(typeof io.typeScript, 'function')
  const file = (name: string) => io.typeScript({ board: template(levels.findIndex((l) => l.name === name)) })
  assert.match(file('雷暴地平线'), /weather\(/)
  assert.match(file('九曜观星仪'), /puzzleRules\(/)
  assert.match(file('天穹终焉'), /formation\.rules/)
  const board = blank()
  board.name = '欢迎"\n//不执行'
  assert.ok(io.typeScript({ board }).includes(JSON.stringify(board.name)))
})
