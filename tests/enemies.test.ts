import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Run } from '../src/game/run.ts'
import { levels } from '../src/game/levels.ts'
import * as ai from '../src/game/enemies.ts'
import type { EnemyKind } from '../src/game/enemies.ts'

function training(kind: EnemyKind) {
  assert.equal(typeof ai.Enemy, 'function')
  return new Run({
    ...levels[0],
    mode: 'arena',
    width: 384,
    platforms: [{ kind: 'ground', x: 0, y: 208, width: 384 }],
    start: { x: 35, y: 208 },
    goal: { x: 345, y: 208 },
    hazards: [],
    fruitSpots: [],
    enemies: [{ kind, x: 184, y: 208, range: 0, phase: 0 }],
  })
}
const idle = { axis: 0, pressed: false, held: false }
test('从上方踩中敌人会击倒它、向上弹起，并恢复一次空中跳跃', () => {
  const r = training('mushroom')
  const foe = r.enemies[0]
  r.x = 184
  r.y = 182
  r.vy = 165
  for (let i = 0; i < 14; i++) r.tick(idle)
  assert.equal(foe.hp, 0)
  assert.ok(r.vy < 0 && r.hearts === 3 && r.exitOpen)
  r.tick({ axis: 0, pressed: true, held: true })
  assert.ok(r.vy < -300)
})
test('侧面接触会受伤，复活保护期间不会连扣生命', () => {
  const r = training('slime')
  for (let i = 0; i < 120; i++) r.tick({ ...idle, axis: 1 })
  assert.equal(r.hearts, 2)
  assert.equal(r.enemies[0].hp, 1)
  for (let i = 0; i < 80; i++) r.tick(idle)
  assert.equal(r.status, 'playing')
  assert.ok(r.invincible > 0)
})
test('带刺的龟会缩刺，喷射敌人会预警，飞行敌人有纵向运动', () => {
  const r = training('turtle')
  const turtle = r.enemies[0]
  turtle.update(0.5)
  assert.equal(turtle.guarded, true)
  turtle.update(2.6)
  assert.equal(turtle.guarded, false)
  for (const kind of ['plant', 'trunk', 'bee'] as const) {
    const sentry = training(kind).enemies[0]
    sentry.update(0.25)
    assert.ok(sentry.warning && !sentry.shot)
    sentry.update(1)
    assert.ok(sentry.shot)
  }
  const bird = training('bat').enemies[0]
  bird.update(0.1)
  const y = bird.y
  bird.update(0.9)
  assert.notEqual(y, bird.y)
})
test('守卫护盾消失后才能伤害，需要分三次踩中', () => {
  const r = training('skull'),
    guard = r.enemies[0]
  assert.equal(guard.hp, 3)
  guard.update(0.6)
  assert.ok(guard.guarded)
  assert.equal(guard.stomp(0.6), false)
  for (let i = 0; i < 3; i++) {
    const at = 2.7 + i * 4
    guard.update(at)
    assert.ok(!guard.guarded)
    assert.equal(guard.stomp(at), true)
    assert.equal(guard.stomp(at + 0.01), false)
  }
  assert.equal(guard.hp, 0)
  assert.ok(r.exitOpen)
})
test('生存关落石先预警再下落，计时结束后不再生成落石', () => {
  const l = levels.find((l) => l.mode === 'survive')
  assert.ok(l)
  const r = new Run(l)
  for (let i = 0; i < 130; i++) r.tick(idle)
  assert.ok(r.meteor && r.meteor.y < 35)
  r.elapsed = l.duration
  r.tick(idle)
  assert.equal(r.meteor, undefined)
  assert.equal(r.exitOpen, true)
})
test('复活保护只免伤，仍能踩中敌人', () => {
  const r = training('mushroom')
  r.invincible = 0.95
  r.x = 184
  r.y = 182
  r.vy = 160
  for (let i = 0; i < 12; i++) r.tick(idle)
  assert.equal(r.hearts, 3)
  assert.equal(r.enemies[0].hp, 0)
  assert.ok(r.vy < 0)
})

test('玩家站在上层浮台不动时，脚下贴到台底的敌人不会隔层被踩死', () => {
  const r = new Run({
    ...levels[0],
    mode: 'arena',
    width: 384,
    start: { x: 128, y: 160 },
    goal: { x: 320, y: 208 },
    platforms: [
      { kind: 'island', x: 80, y: 160, width: 112 },
      { kind: 'ground', x: 0, y: 208, width: 384 },
    ],
    hazards: [],
    fruitSpots: [],
    enemies: [{ kind: 'mushroom', x: 128, y: 176, range: 0, phase: 0 }],
  })
  for (let i = 0; i < 60; i++) r.tick({ axis: 0, pressed: false, held: false })
  assert.equal(r.enemies[0].hp, 1)
  assert.equal(r.hearts, 3)
  assert.equal(r.grounded, true)
  assert.equal(r.y, 160)
})
