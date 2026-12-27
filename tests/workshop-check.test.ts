import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels } from '../src/game/levels.ts'
import { blank, template, type Board } from '../src/workshop/board.ts'
import * as checks from '../src/workshop/check.ts'

function problems(b: Board) {
  return checks.diagnose(b).map((issue) => issue.code)
}
test('所有原关模板和空白起步房都能通过工坊几何检查', () => {
  assert.equal(typeof checks.diagnose, 'function')
  for (const board of [blank(), ...levels.map((_, i) => template(i))]) {
    const problems = checks.diagnose(board).filter((message) => message.severity === 'error')
    assert.deepEqual(problems, [], board.name + ' ' + JSON.stringify(problems))
  }
})

test('检查脚下承托、实体内部、悬空旗、物件越界与出生危险，报错准确定位到物件', () => {
  assert.equal(typeof checks.diagnose, 'function')
  const b = blank()
  b.pieces.find((p) => p.type === 'goal')!.y -= 16
  b.pieces.push(
    { type: 'flag', x: 64, y: 192 },
    { type: 'spikes', x: 32, y: 224, width: 32 },
    { type: 'lift', x: 448, y: 144, travel: 128 },
    { type: 'fruit', x: 200, y: 240 },
  )
  for (const code of ['support', 'spawn-hit', 'bounds', 'buried']) assert.ok(problems(b).includes(code), code)
  assert.deepEqual(
    checks
      .diagnose(b)
      .filter((item) => item.code === 'support')
      .map((item) => item.index),
    [2, 3],
  )
  assert.ok(checks.diagnose(b).some((item) => item.index === 5 && item.code === 'bounds'))
  b.pieces[2].y = 224
  b.pieces[2].x = 48
  b.pieces.splice(3)
  assert.ok(problems(b).includes('auto'))
  b.pieces.push({ type: 'enemy', x: 48, y: 224, enemy: 'pig', range: 0, phase: 0 })
  assert.ok(problems(b).includes('spawn-hit'))
})

test('过远、过高的断崖给出路线警告，补齐浮台或传送环后可解除，不作必然结论', () => {
  assert.equal(typeof checks.diagnose, 'function')
  const b = blank()
  b.pieces[0] = { type: 'ground', x: 0, y: 224, width: 80 }
  b.pieces.push({ type: 'ground', x: 400, y: 224, width: 80 })
  assert.ok(checks.diagnose(b).some((i) => i.code === 'gap' && i.severity === 'warning'))
  b.pieces.push({ type: 'island', x: 176, y: 144, width: 112 })
  assert.ok(!problems(b).includes('gap'))
  b.pieces[4].y = 48
  assert.ok(problems(b).includes('gap'))
  b.mode = 'keys'
  b.pieces.push(
    { type: 'token', x: 432, y: 208, mask: 0 },
    { type: 'portal', x: 48, y: 224, pair: 1 },
    { type: 'portal', x: 416, y: 224, pair: 1 },
  )
  assert.ok(!problems(b).includes('gap'))
})

test('检查模式目标、没有电源的锁、孤立传送环和实体隔断', () => {
  assert.equal(typeof checks.diagnose, 'function')
  const b = blank()
  b.mode = 'arena'
  assert.ok(problems(b).includes('objective'))
  b.mode = 'keys'
  b.pieces.push(
    { type: 'portal', x: 96, y: 224, pair: 1 },
    { type: 'token', x: 416, y: 208, mask: 4 },
    { type: 'gate', x: 192, y: 224, mask: 0 },
  )
  assert.ok(problems(b).includes('portal'))
  assert.ok(problems(b).includes('power'))
  assert.ok(problems(b).includes('barrier'))
  b.pieces.push({ type: 'pad', x: 128, y: 224, mask: 4, seconds: 0 }, { type: 'portal', x: 384, y: 224, pair: 1 })
  assert.deepEqual(problems(b), [])
  b.mode = 'runes'
  b.pieces.push(...Array(9).fill({ type: 'token', x: 272, y: 112, mask: 0 }))
  assert.ok(problems(b).includes('capacity'))
  b.mode = 'trail'
  assert.ok(problems(b).includes('mode'))
})

test('缺失压板、终点尖刺和存档复活危险都有明确提示', () => {
  const b = blank()
  b.pieces.push(
    { type: 'flag', x: 240, y: 224 },
    { type: 'spikes', x: 224, y: 224, width: 32 },
    { type: 'spikes', x: 400, y: 224, width: 64 },
  )
  assert.ok(problems(b).includes('flag-danger'))
  assert.ok(problems(b).includes('goal-danger'))
  const locked = blank()
  locked.mode = 'runes'
  locked.pieces.push({ type: 'token', x: 128, y: 208, mask: 0 }, { type: 'gate', x: 224, y: 224, mask: 1 })
  assert.ok(problems(locked).includes('gate-power'))
})
