import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels, stageIds } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import * as workshop from '../src/workshop/board.ts'

test('空白关含可走通的起终点和承托面，所有坐标与物理世界共用像素单位', () => {
  assert.equal(typeof workshop.blank, 'function')
  const a = workshop.blank()
  const b = workshop.blank()
  assert.notEqual(a.pieces, b.pieces)
  assert.equal(a.pieces.length, 3)
  const r = new Run(workshop.compile(a))
  for (let i = 0; i < 480; i++) r.tick({ held: false, pressed: false, axis: 1 })
  assert.equal(r.status, 'finished')
  assert.equal(r.y, r.level.goal.y)
})

test('252 个模板均为纯数据深拷贝，编译后保留关卡几何、机关、脚本和敌人编队', () => {
  assert.equal(typeof workshop.template, 'function')
  for (const [i, level] of levels.entries()) {
    const board = workshop.template(i)
    assert.deepEqual(board, JSON.parse(JSON.stringify(board)), level.name)
    const result = workshop.compile(board)
    for (const k of [
      'mode',
      'theme',
      'fruit',
      'name',
      'width',
      'duration',
      'tip',
      'start',
      'flag',
      'goal',
      'platforms',
      'hazards',
      'enemies',
      'springs',
      'tokens',
      'fruitSpots',
    ] as const)
      assert.deepEqual(result[k], level[k], level.name + ' ' + k)
    const expected = new Run(level)
    const actual = new Run(result)
    assert.deepEqual(actual.custom, expected.custom, level.name)
    board.pieces[0].x += 16
    assert.notEqual(workshop.template(i).pieces[0].x, board.pieces[0].x)
  }
})

test('带有原版编队脚本的模板只允许显式解锁后改敌人，自定义图不能注入脚本', () => {
  assert.equal(typeof workshop.template, 'function')
  const i = levels.findIndex((l) => l.enemies.some((e) => e.champion))
  const b = workshop.template(i)
  assert.equal(b.script, stageIds[i])
  b.pieces = b.pieces.filter((p) => p.type !== 'enemy')
  assert.throws(() => workshop.compile(b), /编队/)
  b.script = ''
  assert.equal(workshop.compile(b).enemies.length, 0)
  b.script = '../custom'
  assert.throws(() => workshop.compile(b), /脚本/)
})

test('电路、传送环、风场与电栅能从画布还原，秘门需要匹配能量', () => {
  assert.equal(typeof workshop.blank, 'function')
  const b = workshop.blank()
  b.mode = 'keys'
  b.exitMask = 2
  b.pieces.push({ type: 'pad', x: 64, y: 224, mask: 2, seconds: 0 })
  const run = new Run(workshop.compile(b))
  assert.equal(run.exitOpen, false)
  for (let n = 0; n < 36; n++) run.tick({ axis: 1, held: false, pressed: false })
  assert.equal(run.exitOpen, true)
  const p = workshop.template(levels.findIndex((l) => l.name === '双月花园'))
  assert.equal(p.pieces.filter((x) => x.type === 'portal').length, 2)
  const gale = workshop.template(levels.findIndex((l) => l.name === '雷暴地平线'))
  assert.ok(gale.storm)
  assert.ok(gale.pieces.some((x) => x.type === 'fence'))
  assert.ok(gale.pieces.some((x) => x.type === 'wind'))
})
