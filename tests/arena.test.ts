import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import * as game from '../src/game/courses/arena.ts'

test('清场 36 关有独立名称与布局，后段使用多波、连携或限时敌群', () => {
  const entries = game.arenas
  assert.equal(entries?.length, 36)
  assert.equal(new Set(entries.map((e) => e.level.name)).size, 36)
  assert.equal(new Set(entries.map((e) => JSON.stringify(e.level.platforms))).size, 36)
  assert.ok(entries.every((e) => e.level.mode === 'arena'))
  assert.ok(entries.slice(-3).every((e) => e.level.enemies.length >= 8 && e.level.rules))
  assert.equal(entries.filter((e) => e.legacy !== undefined).length, 2)
})

test('新增清场关有多波实战，最后一页要面对至少十名敌人', () => {
  const entries = game.arenas.slice(12)
  assert.equal(entries.length, 24)
  for (const [i, { level }] of entries.entries()) {
    const r = new Run(level)
    assert.ok(r.custom.last < r.enemies.length, level.name)
    assert.ok(r.enemies.length >= (i < 12 ? 7 : 10), level.name)
    assert.ok(
      r.enemies.slice(r.custom.last).every((e) => e.intangible),
      level.name,
    )
    assert.ok(level.fruitSpots.length >= 8 && level.tip.length <= 22, level.name)
  }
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

test('轮换金标预告转移，踩中即转给下一名存活者，清场后重置', () => {
  const firstRelay = game.arenas[12]
  assert.ok(firstRelay)
  const r = new Run(firstRelay.level)
  const idle = { axis: 0, pressed: false, held: false }
  r.tick(idle)
  assert.equal(r.custom.marked, 0)
  assert.ok(r.custom.turnAt > 2)
  assert.match(r.level.rules!.mission!(r)[0], /轮换/)
  r.elapsed = r.custom.turnAt - 0.4
  r.tick(idle)
  assert.equal(r.custom.turnNext, 1)
  assert.equal(r.custom.turnPeriod, 4)
  r.elapsed = r.custom.turnAt
  r.tick(idle)
  assert.equal(r.custom.marked, 1)
  assert.ok(!r.enemies[0].stomp(r.elapsed))
  assert.ok(r.enemies[1].stomp(r.elapsed))
  r.tick(idle)
  assert.equal(r.custom.marked, 2)
  assert.equal(r.custom.turnNext, 0)
  assert.ok(r.enemies[2].stomp(r.elapsed))
  r.tick(idle)
  assert.equal(r.custom.marked, 0)
  assert.equal(r.custom.turnAt, 0)
  assert.equal(r.custom.turnNext, -1)
  assert.ok(r.enemies[0].stomp(r.elapsed))
  r.tick(idle)
  assert.equal(r.custom.wave, 1)
  assert.equal(r.custom.marked, -1)
  assert.equal(r.custom.turnAt, 0)
  assert.equal(new Run(firstRelay.level).custom.marked, 0)
})

test('增援轮换从入场后开始计时，最后一个敌人倒下后不再标记目标', () => {
  const stage = game.arenas[13]
  assert.ok(stage)
  const r = new Run(stage.level)
  const idle = { axis: 0, pressed: false, held: false }
  for (const e of r.enemies.slice(0, r.custom.last)) e.hp = 0
  r.tick(idle)
  assert.equal(r.custom.marked, r.custom.first)
  assert.ok(r.custom.enterAt > r.elapsed)
  assert.equal(r.custom.turnAt, r.custom.enterAt + r.custom.turnPeriod)
  for (const e of r.enemies) e.hp = 0
  r.elapsed = r.custom.enterAt
  r.tick(idle)
  assert.equal(r.custom.marked, -1)
  assert.equal(r.custom.turnNext, -1)
  assert.equal(r.custom.turnAt, 0)
  assert.ok(r.exitOpen)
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
