import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { BayWorld, readBay, rooms, trials } from '../src/game/bay/index.ts'
import { runAction } from '../src/game/bay/tour.ts'
import { Voyage } from '../src/game/voyage.ts'

test('六张试炼对应全部队伍组合，不进入远征地图或复用主线存档', () => {
  assert.equal(rooms.length, 20)
  assert.equal(trials.length, 6)
  assert.equal(new Set(trials.map((t) => [...t.team].sort().join())).size, 6)
  assert.equal(new Set(trials.map((t) => t.reward)).size, 6)
  for (const t of trials) {
    assert.notEqual(t.team[0], t.team[1])
    assert.ok(!rooms.some((r) => r.id === t.id))
    const main = readBay(null)
    const w = new BayWorld(main, t)
    assert.equal(w.trial, t)
    assert.equal(w.room.id, t.id)
    assert.equal(w.room.doors.length, 1)
    assert.equal(w.room.doors[0].to, 'finish')
    assert.equal(w.route.length, 1)
    assert.equal(w.destination, w.room)
    assert.equal(w.trialMedal, 0)
    assert.equal(w.trialCount, 0)
    assert.ok(!w.trialReady && w.locked(w.room.doors[0]))
    assert.ok(!w.travel('port'))
    assert.deepEqual(main, readBay(null))
    assert.ok(t.goals.length >= 2)
    assert.match(t.color, /^#[a-f0-9]{6}$/i)
  }
})

test('两下技能和切换搭档都不能跳过地形配合直接进门', () => {
  for (const t of trials) {
    const v = new Voyage(t.team[0], undefined, t)
    v.embark()
    const w = v.world
    const door = t.room.doors[0]
    assert.ok(w.run.recall(door))
    for (const key of 'EQXQX')
      for (let i = 0; i < 8; i++) {
        const { input, orders } = runAction(key, i)
        v.tick(input, orders)
      }
    assert.equal(w.run.status, 'playing')
    assert.equal(w.trialMedal, 0)
    assert.ok(!w.trialReady && w.locked(door))
  }
})

test('试炼回放保留切换、点按技能与持续滑翔的不同输入', () => {
  assert.equal(runAction('Q', 0).orders.swap, true)
  assert.ok(!runAction('Q', 1).orders.swap)
  assert.equal(runAction('X', 8).orders.trigger, true)
  assert.equal(runAction('X', 9).orders.skill, true)
  assert.equal(runAction('G', 8).input.axis, 1)
  assert.equal(runAction('b', 8).input.axis, -1)
  assert.ok(runAction('g', 0).orders.skill)
  assert.ok(!runAction('g', 0).orders.trigger)
})

test('六段示范从各自队伍开始，按顺序完成真实双技能、全收集和限时无伤金牌', () => {
  for (const t of trials) {
    const v = new Voyage(t.team[0], undefined, t)
    v.embark()
    const w = v.world
    const done: string[] = []
    for (const k of t.route)
      for (let i = 0; i < 8; i++) {
        const previous = w.trialCount
        const { input, orders } = runAction(k, i)
        v.tick(input, orders)
        if (w.trialCount > previous) done.push(t.goals[previous].kind)
        if (w.run.status === 'finished') break
        assert.equal(w.run.status, 'playing', t.id)
      }
    assert.deepEqual(
      done,
      t.goals.map((g) => g.kind),
      t.id,
    )
    assert.equal(w.trialCount, t.goals.length)
    assert.ok(w.run.elapsed < t.gold)
    assert.equal(w.run.status, 'finished')
    assert.equal(w.run.hearts, 3)
    assert.equal(w.run.collected.size, t.room.level.fruitSpots.length)
    assert.equal(w.run.y, t.room.doors[0].y)
    assert.equal(w.trialMedal, 3, t.name)
    v.retry()
    assert.equal(w.run.status, 'playing')
    assert.equal(w.trialCount, 0)
    assert.equal(w.trialMedal, 0)
    assert.equal(w.run.collected.size, 0)
    assert.deepEqual(v.crew.team, t.team)
  }
})

function runKeys(id: string, keys: string) {
  const trial = trials.find((t) => t.id === id)!
  const v = new Voyage(trial.team[0], undefined, trial)
  v.embark()
  for (const k of keys)
    for (let i = 0; i < 8; i++) {
      const { input, orders } = runAction(k, i)
      v.tick(input, orders)
    }
  return v
}

test('闪移在电闸内结束后，向前穿出才计数；折返原侧或反向冲刺不得分', () => {
  const v = runKeys('arc', 'rrrXrrrrr')
  assert.ok(!v.crew.dashing)
  assert.ok(v.world.run.x > 127)
  assert.equal(v.world.trialCount, 1)
  const back = runKeys('arc', 'rrXlllllll')
  assert.ok(back.world.run.x < 97)
  assert.equal(back.world.trialCount, 0)
  const reverse = runKeys('arc', '')
  assert.ok(reverse.world.run.recall({ x: 150, y: 224 }))
  for (const k of 'lXll')
    for (let i = 0; i < 8; i++) {
      const { input, orders } = runAction(k, i)
      reverse.tick(input, orders)
    }
  assert.ok(reverse.world.run.x < 97)
  assert.equal(reverse.world.trialCount, 0)
})

test('试炼水果不被平台、瞄准环遮挡，不会自动收取出生点旁的水果', () => {
  for (const t of trials) {
    const { platforms, fruitSpots } = t.room.level
    const v = runKeys(t.id, 'iii')
    assert.equal(v.world.run.collected.size, 0)
    for (const f of fruitSpots) {
      assert.ok(
        !platforms.some((p) => f.x >= p.x - 7 && f.x <= p.x + p.width + 7 && f.y >= p.y - 7 && f.y <= p.y + 22),
        t.id,
      )
      assert.ok(t.goals.every((g) => g.kind !== 'glide' || Math.hypot(g.x - f.x, g.y - f.y) >= 30))
    }
  }
})

test('越过金环却没用飞舌、走出平台却没滑翔、提前下砸都不能跳过试炼目标', () => {
  const canopy = runKeys('canopy', 'R>rrR>rrrrrrrr')
  assert.equal(canopy.world.trialCount, 0)
  const sail = runKeys('sail', 'rrrrrrrrrrrrrrrr')
  assert.equal(sail.world.trialCount, 0)
  const quarry = runKeys('quarry', 'Q')
  const w = quarry.world
  const rock = w.room.items.find((it) => it.kind === 'rock')!
  assert.ok(w.run.recall({ x: rock.x, y: rock.y - rock.height! }))
  quarry.tick({ axis: 0, held: false, pressed: false }, { trigger: true })
  assert.ok(!w.active(rock))
  assert.equal(w.trialCount, 0)
})

test('星门只接受同平台的落地，试炼可重试争取更高奖牌', () => {
  const t = trials[0]
  const v = runKeys(t.id, t.route.slice(0, -5))
  const w = v.world
  assert.ok(w.trialReady && !w.locked(t.room.doors[0]))
  const gate = t.room.doors[0]
  w.run.x = gate.x
  w.run.y = gate.y + 46
  w.run.launch(-140)
  v.tick({ axis: 0, held: true, pressed: false }, { interact: true })
  assert.equal(w.run.status, 'playing')
  assert.equal(w.trialMedal, 0)
  assert.ok(w.run.recall(gate))
  v.tick({ axis: 0, held: false, pressed: false }, {})
  assert.equal(w.trialMedal, 3)
  w.run.elapsed = t.gold + 1
  assert.equal(w.trialMedal, 2)
  w.run.hearts--
  assert.equal(w.trialMedal, 2)
  w.run.collected.clear()
  assert.equal(w.trialMedal, 1)
})
