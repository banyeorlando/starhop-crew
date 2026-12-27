import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as game from '../src/game/run.ts'
import type { Level } from '../src/game/levels.ts'

const stage: Level = {
  mode: 'trail',
  tip: '',
  enemies: [],
  tokens: [],
  duration: 0,
  name: '练习',
  theme: 0,
  fruit: 'apple',
  width: 800,
  start: { x: 40, y: 208 },
  flag: { x: 400, y: 208 },
  goal: { x: 760, y: 208 },
  platforms: [{ kind: 'ground', x: 0, y: 208, width: 800 }],
  fruitSpots: [{ x: 96, y: 194 }],
  hazards: [],
  springs: [],
}

function run(overrides: Partial<Level> = {}) {
  assert.equal(typeof game.Run, 'function', '关卡应该有独立的游戏状态')
  return new game.Run({ ...stage, ...overrides })
}
function play(r: game.Run, seconds: number, axis = 0, jump = false, hold = jump) {
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    r.tick({ axis, pressed: i === 0 && jump, held: hold })
  }
}

test('按住跳跃比点按跳得高，空中只能再跳一次', () => {
  const high = run(),
    low = run()
  play(high, 0.32, 0, true)
  play(low, 0.32, 0, true, false)
  assert.ok(high.y < low.y - 24)
  play(high, 0.25, 0, true)
  assert.ok(high.y < 104)
  const vy = high.vy
  play(high, 0.02, 0, true)
  assert.ok(high.vy > vy)
  play(high, 1)
  assert.equal(high.y, 208)
  assert.equal(high.grounded, true)
})

test('走出平台一小步仍可以起跳，保留第二跳', () => {
  const r = run({ platforms: [{ kind: 'ground', x: 0, y: 208, width: 80 }] })
  while (r.x < 92 && r.elapsed < 1) play(r, 1 / 120, 1)
  assert.ok(!r.grounded)
  play(r, 0.23, 1, true)
  play(r, 0.02, 1, true)
  assert.ok(r.vy < -240)
})

test('用掉二段跳后，落地前按跳会在着地时触发', () => {
  const r = run()
  play(r, 0.24, 0, true)
  play(r, 0.2, 0, true)
  while (r.y < 192 && r.elapsed < 2) play(r, 1 / 120)
  play(r, 0.09, 0, true)
  assert.ok(r.vy < 0 && r.y < 208)
})

test('有高度的地块能挡住玩家，跳上去可以站稳', () => {
  const r = run({
    platforms: [
      { kind: 'ground', x: 0, y: 208, width: 128 },
      { kind: 'ground', x: 128, y: 176, width: 96 },
    ],
  })
  play(r, 0.9, 1)
  assert.ok(r.x <= 122)
  play(r, 0.4, 1, true)
  play(r, 0.6)
  assert.equal(r.y, 176)
  assert.ok(r.grounded)
})

test('同一个水果只记一次，复活时保留水果和旗帜', () => {
  const r = run({ hazards: [{ kind: 'spikes', x: 496, y: 208, width: 48 }] })
  play(r, 1, 1)
  play(r, 0.6, -1)
  play(r, 3, 1)
  play(r, 1)
  assert.equal(r.collected.size, 1)
  assert.equal(r.checkpoint, true)
  assert.equal(r.hearts, 2)
  assert.equal(r.x, 400)
  assert.equal(r.status, 'playing')
})

test('掉出地图会扣心，最后一颗心用尽后本轮结束', () => {
  const r = run({ platforms: [{ kind: 'ground', x: 0, y: 208, width: 96 }] })
  play(r, 8, 1)
  assert.equal(r.hearts, 0)
  assert.equal(r.status, 'lost')
  const end = r.elapsed
  play(r, 1)
  assert.equal(r.elapsed, end)
})

test('接触弹簧自动起跳且仍能在空中追加一次跳跃', () => {
  const r = run({ springs: [{ x: 96, y: 208 }] })
  play(r, 0.45, 1)
  assert.ok(r.vy < -240)
  play(r, 0.3, 0, false, true)
  assert.ok(r.y < 104)
  play(r, 0.03, 0, true)
  assert.ok(r.vy < -240)
})

test('移动平台载人，易碎平台踩上后下落，之后恢复', () => {
  const lift = run({ platforms: [{ kind: 'lift', x: 24, y: 208, width: 32, travel: 80 }] })
  play(lift, 1)
  assert.ok(lift.grounded)
  assert.ok(lift.x > 76)
  const weak = run({ platforms: [{ kind: 'crumble', x: 24, y: 208, width: 32 }] })
  play(weak, 0.2)
  assert.ok(weak.grounded)
  play(weak, 0.48)
  assert.ok(weak.y > 212)
  play(weak, 1.8)
  assert.equal(weak.platforms[0].y, 208)
})

test('触碰奖杯就能通关，收集全部水果和无伤各加一星', () => {
  const r = run()
  play(r, 6, 1)
  assert.equal(r.status, 'finished')
  assert.equal(r.stars, 3)
  const sidePath = run({ fruitSpots: [{ x: 96, y: 80 }] })
  play(sidePath, 6, 1)
  assert.equal(sidePath.status, 'finished')
  assert.equal(sidePath.stars, 2)
})

test('迅速点按也能越过两格高度，长按仍保留更高的跃程', () => {
  const r = run()
  play(r, 0.27, 0, true, false)
  assert.ok(r.y <= 176 && r.y >= 164, '短跳高度应该在 32 到 44 像素之间')
})

test('关闭的喷火器可以通行，喷火和锯片会造成伤害', () => {
  const off = run({ hazards: [{ kind: 'fire', x: 96, y: 208, phase: 1.35 }] })
  play(off, 0.75, 1)
  assert.equal(off.hearts, 3)
  const fire = run({ hazards: [{ kind: 'fire', x: 96, y: 208, phase: 0 }] })
  play(fire, 0.75, 1)
  assert.equal(fire.hearts, 2)
  const blade = run({ hazards: [{ kind: 'saw', x: 120, y: 192, travel: 18 }] })
  play(blade, 0.75, 1)
  assert.equal(blade.hearts, 2)
})
test('只要按一次下键就会穿过脚下浮台，不会穿过实心地面', () => {
  const r = run({
    start: { x: 40, y: 144 },
    platforms: [
      { kind: 'island', x: 0, y: 144, width: 160 },
      { kind: 'ground', x: 0, y: 208, width: 160 },
    ],
  })
  r.tick({ axis: 0, pressed: false, held: false, drop: true })
  play(r, 0.45)
  assert.equal(r.y, 208)
  r.tick({ axis: 0, pressed: false, held: false, drop: true })
  play(r, 0.45)
  assert.equal(r.y, 208)
})

const gear = { capacity: 5, hearts: 4, magnet: 10, jumps: 1, guards: 1, ropes: 1 }
test('远航加成只作用于独立房间，磁石只吸取同侧水果，连续跳跃落地后重置', () => {
  const fruitSpots = [
    { x: 64, y: 194 },
    { x: 62, y: 194 },
  ]
  const custom = { ...stage, fruitSpots, rules: { canReach: (_r: game.Run, p: { x: number }) => p.x !== 62 } }
  const r = new game.Run(custom, 0, gear)
  assert.equal(r.maxHearts, 5)
  assert.equal(r.hearts, 4)
  play(r, 0.05)
  assert.deepEqual([...r.collected], [0])
  const classic = new game.Run(custom)
  play(classic, 0.05)
  assert.equal(classic.collected.size, 0)
  for (let i = 0; i < 2; i++) {
    play(r, 0.2, 0, true)
    play(r, 0.2, 0, true)
    play(r, 0.02, 0, true)
    assert.ok(r.vy < -260)
    play(r, 0.25)
    play(r, 0.02, 0, true)
    assert.ok(r.vy > -220)
    play(r, 1.5)
    assert.ok(r.grounded)
  }
})
test('护符先抵挡接触伤害，救生索只救坠落，次数和经典房间互相独立', () => {
  const stage2: Level = { ...stage, hazards: [{ kind: 'spikes', x: 30, y: 208, width: 20 }] }
  const r = new game.Run(stage2, 0, gear)
  play(r, 0.01)
  assert.equal(r.hearts, 4)
  assert.equal(r.aids?.guards, 0)
  assert.ok(r.invincible > 0)
  r.y = 300
  play(r, 0.01)
  assert.equal(r.hearts, 4)
  assert.equal(r.aids?.ropes, 0)
  play(r, 0.6)
  r.y = 300
  play(r, 0.01)
  assert.equal(r.hearts, 3)
  assert.equal(gear.guards, 1)
  assert.equal(gear.ropes, 1)
  const classic = new game.Run(stage2)
  play(classic, 0.01)
  assert.equal(classic.hearts, 2)
})

test('星冠最后一帧到达仍算通关，超过一帧才超时', () => {
  for (const cap of [10, 24, 68]) {
    const level = { ...stage, fruitSpots: [] }
    const exact = new game.Run(level, cap)
    play(exact, cap - game.STEP)
    exact.x = level.goal.x
    play(exact, game.STEP)
    assert.equal(exact.status, 'finished', cap + ' 秒最后一帧')
    const late = new game.Run(level, cap)
    play(late, cap)
    assert.equal(late.status, 'playing')
    late.x = level.goal.x
    play(late, game.STEP)
    assert.equal(late.timedOut, true)
  }
})

test('生存时间到达整秒就开门，显示和判定使用同一帧', () => {
  const r = run({ mode: 'survive', duration: 23, noMeteor: true, goal: stage.start })
  play(r, 23 - game.STEP)
  assert.equal(r.exitOpen, false)
  play(r, game.STEP)
  assert.equal(r.status, 'finished')
})
