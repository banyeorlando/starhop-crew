import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import * as game from '../src/game/courses/arena.ts'

test('清场按四档难度递进，后段使用多波、连携或限时敌群', () => {
  const entries = game.arenas
  assert.equal(entries?.length, 12)
  assert.equal(new Set(entries.map((e) => e.level.name)).size, 12)
  assert.ok(entries.every((e) => e.level.mode === 'arena'))
  assert.ok(entries.slice(-3).every((e) => e.level.enemies.length >= 8 && e.level.rules))
  assert.equal(entries.filter((e) => e.legacy !== undefined).length, 2)
})

test('增援在上一波结束后预警再入场，不会提前伤害角色', () => {
  assert.ok(game.arenas)
  const r = new Run(game.arenas[3].level)
  const key = { axis: 0, pressed: false, held: false }
  r.tick(key)
  assert.equal(r.custom.wave, 0)
  assert.ok(r.enemies.at(-1)?.intangible)
  for (const e of r.enemies) if (!e.intangible) e.hp = 0
  r.tick(key)
  assert.equal(r.custom.wave, 1)
  assert.ok(r.custom.enterAt > r.elapsed && !r.exitOpen)
  for (let n = 0; n < 160; n++) r.tick(key)
  assert.ok(r.enemies.some((e) => e.hp && !e.intangible))
})

test('金标先后顺序阻止提前击杀带护罩的怪物', () => {
  assert.ok(game.arenas)
  const r = new Run(game.arenas[4].level)
  r.tick({ axis: 0, pressed: false, held: false })
  assert.equal(r.enemies[0].guarded, false)
  assert.ok(r.enemies[1].guarded)
  assert.ok(!r.enemies[1].stomp(0.02))
  assert.ok(r.enemies[0].stomp(0.02))
  r.tick({ axis: 0, pressed: false, held: false })
  assert.equal(r.enemies[1].guarded, false)
})

test('双生怪物超过连击时限复活，同时击倒才能进入下一波', () => {
  assert.ok(game.arenas)
  const r = new Run(game.arenas[7].level)
  const idle = { axis: 0, pressed: false, held: false }
  r.tick(idle)
  r.enemies[0].stomp(0.1)
  r.tick(idle)
  assert.ok(r.custom.reviveAt > 0)
  r.elapsed = r.custom.reviveAt
  r.tick(idle)
  assert.equal(r.enemies[0].hp, 1)
  assert.equal(r.custom.wave, 0)
  r.elapsed = r.custom.enterAt
  r.tick(idle)
  r.enemies[0].stomp(r.elapsed)
  r.enemies[1].stomp(r.elapsed)
  r.tick(idle)
  assert.equal(r.custom.wave, 1)
})

test('清场每一关都能按真实输入拿齐水果，击败全部敌人后站在门前', () => {
  for (const { level, route } of game.arenas) {
    const r = new Run(level)
    for (const key of route) {
      for (let i = 0; i < 8; i++)
        r.tick({
          axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
          held: '<>^RIL'.includes(key),
          pressed: i === 0 && 'RIL'.includes(key),
          drop: key === 'd' && !i,
        })
    }
    assert.equal(r.status, 'finished', level.name)
    assert.equal(r.stars, 3, level.name)
    assert.ok(r.grounded && r.enemies.every((e) => e.hp === 0))
  }
})
