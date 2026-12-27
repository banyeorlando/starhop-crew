import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newTrip, passages } from '../src/game/infinite/route.ts'
import {
  bonuses,
  draft,
  upgrade,
  equip,
  relics,
  combos,
  reroll,
  repair,
  price,
  type Relic,
} from '../src/game/infinite/relics.ts'
import { Fight, embark } from '../src/game/infinite/fight.ts'
import { playRoute } from '../src/game/replay.ts'

const trip = () => newTrip('rogue', 0, 556, 0)
test('每次三个不同的宝物，重抽需要星砂，领取一件才可继续，强化有等级上限', () => {
  const t = trip()
  const choices = draft(t)
  assert.equal(new Set(choices).size, 3)
  assert.deepEqual(choices, draft(structuredClone(t)))
  assert.ok(!reroll(t))
  t.sand = 100
  assert.ok(reroll(t))
  assert.notDeepEqual(draft(t), choices)
  assert.ok(t.sand < 100)
  const first = draft(t)[0]
  assert.ok(equip(t, first))
  assert.equal(t.phase, 'route')
  assert.ok(!equip(t, draft(t)[1]))
  assert.equal(t.bag[first as Relic], 1)
  const balance = t.sand
  const amount = price(t, first as Relic)
  assert.ok(upgrade(t, first as Relic))
  assert.equal(t.sand, balance - amount)
  while (upgrade(t, first as Relic)) {}
  const end = t.sand
  assert.ok(!upgrade(t, first as Relic))
  assert.equal(t.sand, end)
  assert.equal(t.bag[first as Relic], relics[first as Relic].max)
})
test('六组组合均有实际效果，满级后仍有高塔的奖励选择，维修受限于生命上限', () => {
  const t = trip()
  assert.equal(Object.keys(relics).length, 12)
  assert.equal(combos.length, 6)
  t.phase = 'prize'
  t.bag = { heart: 1 }
  assert.equal(bonuses(t).capacity, 4)
  t.sand = 100
  assert.ok(repair(t))
  assert.equal(t.hearts, 4)
  assert.ok(!repair(t))
  for (const [id, r] of Object.entries(relics)) t.bag[id as Relic] = r.max
  assert.equal(bonuses(t).capacity, 6)
  assert.ok(bonuses(t).ropes > relics.rope.max)
  assert.ok(bonuses(t).energy > 1)
  assert.ok(bonuses(t).bite < 6)
  assert.ok(bonuses(t).landing)
  assert.ok(bonuses(t).bossHeal)
  assert.ok(bonuses(t).perfectBonus > relics.scale.max * 100)
  assert.equal(draft(t).length, 3)
  assert.ok(equip(t, 'heal'))
  assert.equal(t.hearts, 6)
})

test('进入房间后锁定路线，星盾可主动触发，通关奖励只结算一次', () => {
  const t = trip()
  assert.equal(embark(t, 0), undefined)
  assert.ok(equip(t, draft(t)[0]))
  const fight = embark(t, 1)!
  assert.equal(t.phase, 'battle')
  assert.ok(!upgrade(t, 'heart'))
  assert.equal(embark(t, 0), undefined)
  assert.equal(fight.index, passages(t)[1].index)
  const charges = fight.energy
  assert.ok(fight.cast())
  assert.equal(fight.energy, charges - 1)
  assert.ok(fight.run.invincible > 0)
  assert.ok(!fight.cast())
  const route = fight.route
  for (let tick = 0; tick < route.length * 8 && !fight.done; tick++) fight.tick(playRoute(route, tick))
  assert.equal(t.cleared, 1)
  assert.equal(t.phase, 'prize')
  assert.ok(t.sand > 0 && t.score > 0)
  assert.equal(t.fruit, fight.run.collected.size)
  const before = structuredClone(t)
  fight.tick(playRoute('r', 0))
  assert.deepEqual(t, before)
})

test('蜜露和电池会按吃到的水果充能与回血，连续受伤耗尽本次旅程', () => {
  const t = trip()
  t.hearts = 2
  t.bag = { nectar: 3, magnet: 1, coil: 3 }
  t.phase = 'battle'
  const fight = new Fight(t)
  assert.ok(fight.cast())
  const { run: r } = fight
  const input = playRoute('i', 0)
  for (const f of r.level.fruitSpots) {
    r.x = f.x
    r.y = f.y + 10
    fight.tick(input)
    if (fight.energy > 0 && r.hearts === 3) break
  }
  assert.equal(r.hearts, 3)
  assert.ok(fight.energy > 0)
  for (let n = 0; n < 3; n++) {
    r.y = 310
    for (let i = 0; i < 70; i++) fight.tick(input)
  }
  assert.equal(t.phase, 'lost')
  assert.equal(t.hearts, 0)
  assert.equal(t.cleared, 0)
  assert.equal(t.hits, 3)
  assert.ok(!equip(t, 'heart'))
})

test('同一音效来自不同动作时，航海钟只响应实际收集和存档旗，雷翼只响应空中跳跃', () => {
  const t = newTrip('rogue', 0, 20, 0)
  assert.ok(equip(t, 'bell'))
  const f = embark(t, 0)!
  assert.equal(f.run.level.name, '三重书库')
  let count = 0
  const r = f.run
  for (let tick = 0; tick < f.route.length * 8 && !f.done; tick++) {
    const before = r.activated.size
    const shield = r.invincible
    f.tick(playRoute(f.route, tick))
    if (r.invincible > shield) {
      assert.ok(r.activated.size > before, 'unexpected shield at tick ' + tick)
      count++
    }
  }
  assert.equal(count, r.level.tokens.length)
  for (let seed = 0; seed < 200; seed++) {
    const q = newTrip('rogue', 0, seed, 0)
    const fork = passages(q).findIndex((p) => p.index === 14)
    if (fork < 0) continue
    q.phase = 'route'
    q.bag = { spur: 1, wing: 1 }
    const room = embark(q, fork)!
    const s = room.run
    assert.equal(s.level.name, '双月花园')
    assert.ok(s.recall({ x: 48, y: 160 }))
    room.tick(playRoute('i', 0))
    assert.equal(s.custom.warp, 1)
    assert.equal(s.invincible, 0)
    room.tick(playRoute('I', 0))
    room.tick(playRoute('I', 0))
    assert.ok(s.invincible > 0)
    return
  }
  assert.fail('需要一张传送地图')
})
