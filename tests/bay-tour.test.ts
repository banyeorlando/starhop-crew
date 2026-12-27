import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BayWorld, readBay, rooms } from '../src/game/bay/index.ts'
import { encores, tour, tourTicks, runAction, type Leg } from '../src/game/bay/tour.ts'
import { Voyage } from '../src/game/voyage.ts'
import { heroes, type Hero } from '../src/game/heroes.ts'
import type { Team } from '../src/game/crew.ts'

function sail(path: Leg[], team: Team) {
  const v = new Voyage(team[0])
  v.team = [...team]
  v.embark()
  const w = v.world
  let steps = 0
  const hp: number[] = []
  const states = new Set<string>()
  let prior: string | undefined
  for (const leg of path) {
    const r = w.run
    assert.equal(w.room.id, leg.id)
    assert.equal(leg.from, prior)
    assert.ok(!r.exitOpen)
    assert.deepEqual(readBay(JSON.stringify(w.save)), w.save)
    states.add(w.room.id)
    for (const [index, key] of Array.from(leg.route).entries()) {
      for (let frame = 0; frame < 8; frame++) {
        const { input, orders } = runAction(key, frame)
        v.tick(input, orders)
        steps++
        if (w.whale && hp.at(-1) !== w.whale.hp) hp.push(w.whale.hp)
        assert.equal(r.status, 'playing', leg.id + ' · ' + index)
        if (w.run !== r) {
          assert.equal(index, leg.route.length - 1)
          assert.equal(key, 'E')
          assert.equal(frame, 0)
          assert.equal(v.crew.echo, undefined)
          break
        }
      }
    }
    if (leg.to) assert.equal(w.room.id, leg.to)
    prior = leg.id
  }
  assert.deepEqual(hp, [6, 5, 4, 3, 2, 1, 0])
  assert.ok(w.won)
  assert.equal(w.inBattle, false)
  const resume = new BayWorld(readBay(JSON.stringify(w.save)))
  assert.equal(resume.inBattle, false)
  assert.equal(resume.whale?.hp, 0)
  assert.equal(resume.stats.rooms, states.size)
  assert.deepEqual(resume.save, w.save)
  return { w, steps }
}

test('六种搭档均能从晨星港出发，无伤开启全部捷径、解救全员、收齐珍藏和水果并唤醒巨鲸', () => {
  const actors = Object.keys(heroes) as Hero[]
  for (const [i, a] of actors.entries())
    for (const b of actors.slice(i + 1)) {
      const { w, steps } = sail(tour, [a, b])
      assert.equal(steps, tourTicks)
      assert.ok(w.save.flags.lift && w.save.flags.bridge)
      assert.deepEqual(w.stats, {
        rooms: 20,
        crew: 4,
        chests: 8,
        fruit: 178,
        maxRooms: 20,
        maxCrew: 4,
        maxChests: 8,
        maxFruit: 178,
      })
      for (const id of ['garden', 'choir', 'prism']) assert.ok(w.save.solved.includes(id))
    }
})
// Reverse course. No bridge or lift assistance in the final encounter.
const crossing: Leg[] = [
  { id: 'port', to: 'wharf', route: 'rrRrrrrrrrrrrrrrrrrRrrrrrrrrrrrrrrE' },
  { id: 'wharf', from: 'port', to: 'gate', route: 'rrrrrRrrrrrrrrrrrrrrrrrrrrrrrrRrrlrrrlE' },
  {
    id: 'gate',
    from: 'wharf',
    to: 'prism',
    route: 'rrrrRlLriiirlrrErrrrrrrrrrRrRrrrrrrrrElLlLllllllllllllrErrdRrrrrrllEdlllrrlE',
  },
  { id: 'prism', from: 'gate', to: 'wreck', route: 'lllldlllldlrriCCiiR>rR>rrrrrrrR>rrrrrrrrrdrrrrrlE' },
  { id: 'wreck', from: 'prism', to: 'engine', route: 'rrrR>rrrrrrR>rrrrrrrrrrrrrRrrR>rrlrrrlE' },
  {
    id: 'engine',
    from: 'wreck',
    to: 'reef',
    route: 'I>rL>rlliiirrrrrrrrrrrrrrrrRrrrrrllllllllllrErrrRrrrrrRrrrrrrrrlE',
  },
  { id: 'reef', from: 'engine', to: 'basin', route: 'lLlllllllllLllllllllllllllllllE' },
  { id: 'basin', from: 'reef', to: 'gate', route: 'llllllLlllllllllLllllllllllllllldlllllE' },
  { id: 'gate', from: 'basin', to: 'wharf', route: 'llllLllllllllllllllllllL<llllllllrllllE' },
  { id: 'wharf', from: 'gate', to: 'climb', route: 'lllllllLllllLllllllllllllE' },
  { id: 'climb', from: 'wharf', to: 'mill', route: 'rrrrrrrR>rrrrrrrrrrrrrrrrrrrrlE' },
  { id: 'mill', from: 'climb', to: 'choir', route: 'rrrrrrRrR>rrrrrrrrrrrRrRrrrrrrrlE' },
  { id: 'choir', from: 'mill', to: 'lamp', route: 'lllL<lllLllllriCCiirrrrrrrrrrrrrRrrrrrrrrrrrrrRrRrrlliiilE' },
  { id: 'lamp', from: 'choir', to: 'lift', route: 'rrrrrrrR>rrrrrrrrrrERrRrrrrrrrrrdrrrrE' },
  { id: 'lift', from: 'lamp', to: 'eye', route: 'RrrrrrrrrrrrrrrrdrrrrE' },
  { id: 'eye', from: 'lift', to: 'whale', route: 'rrrrrrrrrR>rrrrrrrrrrrRrRrrrrrlrrrrrrlE' },
  {
    id: 'whale',
    from: 'eye',
    route:
      'rRrRrlliiilirrliiiiiiiiiiiiidiIiiiillrriiiirrErRrrrrrrrrrrrrliirliiiiiiiiirliiilllllriirrrErrlrrrrrrrlrrrrrliiiiiiiiiiirliiillrrilriiiiiiiiillEllllllllllllLlLllllllllrilrrrlilllllllrrrliiiiiiirrErrrrrrrrrrRrrR>rrrrrrrlrrliilrlrirrlrrliiiiiiiiiiiiiiiillEllllllL<llrlllllriiiiiiiiiiilriiiirrllllriirrrrrlliiiiiilE',
  },
]
test('先开闸再登塔的路线，在没有升降台和吊桥支援时仍可无伤通关', () => {
  const { w } = sail(crossing, ['virtual', 'mask'])
  assert.equal(w.save.flags.lift, false)
  assert.equal(w.save.flags.bridge, false)
  assert.equal(w.stats.crew, 0)
  assert.equal(w.stats.chests, 0)
})

test('三次领航回声均展示从录制起点行动到蓝色踏板的完整过程', () => {
  const v = new Voyage('frog')
  v.embark()
  const seen = []
  for (const leg of tour) {
    const r = v.world.run
    let origin: { x: number; y: number } | undefined
    for (const key of leg.route) {
      for (let tick = 0; tick < 8; tick++) {
        const { input, orders } = runAction(key, tick)
        if (orders.echo) {
          if (!origin) origin = { x: r.x, y: r.y }
          else {
            assert.ok(Math.hypot(origin.x - r.x, origin.y - r.y) > 48)
            assert.ok(v.crew.recorded >= 120)
            seen.push(leg.id)
          }
        }
        v.tick(input, orders)
        if (v.world.run !== r) break
      }
    }
  }
  assert.deepEqual(seen, ['garden', 'choir', 'prism'])
})

test('通关后用同一支队伍无伤完成再听鲸歌和风暴重演，存档保留金章', () => {
  const v = new Voyage('pink')
  v.embark()
  const w = v.world
  const next = (route: string) => {
    const run = w.run
    for (const key of route)
      for (let n = 0; n < 8; n++) {
        const { input, orders } = runAction(key, n)
        v.tick(input, orders)
        if (w.run !== run) break
        assert.equal(run.status, 'playing')
      }
  }
  for (const leg of tour) next(leg.route)
  assert.ok(w.won && !w.inBattle)
  const before = w.stats
  next(encores.encore.approach)
  assert.ok(w.rematch && !w.stormMode && w.whale?.hp === 6)
  next(encores.encore.route)
  assert.ok(!w.inBattle && w.won)
  assert.equal(w.save.stormMedal, 0)
  next(encores.storm.approach)
  assert.ok(w.rematch && w.stormMode && w.whale?.hp === 6)
  assert.ok(!w.run.level.springs.length)
  const storm = encores.storm.route
  next(storm)
  assert.ok(w.won && !w.rematch && !w.stormMode && !w.inBattle)
  assert.equal(w.save.stormMedal, 2)
  assert.equal(readBay(JSON.stringify(w.save)).stormMedal, 2)
  assert.deepEqual(w.stats, before)
  next(encores.storm.approach)
  w.run.hearts = 2
  next(storm)
  assert.equal(w.save.stormMedal, 2)
})

test('蓝星人的闪移穿越电闸，面具客砸碎的岩壁跨房间保存', () => {
  const v = new Voyage('virtual')
  v.team = ['virtual', 'mask']
  v.embark()
  const w = v.world
  w.save.visited.push('grotto')
  assert.ok(v.travel('grotto'))
  const [gate, rock] = ['electric', 'rock'].map((kind) => w.room.items.find((it) => it.kind === kind)!)
  const right = { axis: 1, pressed: false, held: false }
  const rest = { ...right, axis: 0 }
  assert.ok(w.run.recall({ x: gate.x - 25, y: gate.y }))
  for (let i = 0; i < 95; i++) v.tick(right, {})
  assert.equal(w.run.x, gate.x - 15)
  v.tick(right, { trigger: true })
  for (let i = 0; i < 18; i++) v.tick(rest, {})
  assert.ok(w.run.x > gate.x + 15)
  v.tick(rest, { swap: true })
  assert.ok(w.run.recall({ x: rock.x, y: rock.y - rock.height! }))
  assert.ok(!w.active(rock))
  v.tick(rest, { trigger: true })
  assert.ok(w.active(rock))
  assert.ok(!w.run.grounded)
  for (let i = 0; i < 44; i++) v.tick(rest, {})
  assert.equal(w.run.y, rock.y)
  assert.ok(w.travel('port') && w.travel('grotto'))
  assert.ok(w.active(rock))
  assert.equal(w.run.platforms.length, w.room.level.platforms.length)
  const restored = new BayWorld(readBay(JSON.stringify(w.save)))
  assert.ok(restored.active(rock))
  assert.equal(restored.run.platforms.length, restored.room.level.platforms.length)
})

// No warping, skills or hidden key changes between a fast-travel spawn and each exit.
const landings: Record<string, Record<string, string>> = {
  port: {
    garden: 'rrR<lL<rriiiiiiirrR>lL<lrllrrrlllriiI>rL<irrlrrlrrlL<lllllrrIirliiiilE',
    wharf: 'rrRrrrrrrrrrrrrrrrrrrrRrrrrrrrrrrrE',
  },
  garden: { port: 'lE', climb: 'rrrRrrrrRrrrrrrrrrRrrrrrrrrrrrrrlrrrrrE' },
  wharf: {
    port: 'lE',
    climb: 'rL>rR<lrrlrrrlRrRrlllriilE',
    gate: 'rrrrrRrrrrrrrrrrrrrrrrrrrrrrrrRrrlrrrlE',
    grotto: 'rrrrRrrrrrrrrrrrrrrrrlE',
  },
  gate: { wharf: 'lE', basin: 'rrRrRrrrrrrrrrrrrrrrrrrrrR>rrrrrrlrrrlE', prism: 'rrrrrrrrrRrrrrrrrrrlE' },
  basin: { gate: 'lE', lift: 'rrRrR>rrrrrrrRrRrrllilllE', reef: 'rRrRrrrrrrrrRrRrrrrrrrrdrrrrRrrrrrrrrlE' },
  climb: {
    garden: 'LlllllllE',
    wind: 'R>rrR>rrrrrrlliLlLrriiilE',
    mill: 'rrrRrR>rrrrrrrrdR>rrrrrrrrrrrE',
    wharf: 'lE',
  },
  wind: { climb: 'lE', choir: 'rrrrrrRrrrrrrrRrRrrrrrrrrrdRrrrrrrrrrrE' },
  choir: { wind: 'lE', lamp: 'rrrrrrrrrrrR>rR>rrrrrrrrrrrrRrrrrrrrrlE', mill: 'rrrrrrrrrrrrrrrrrrlE' },
  lamp: {
    choir: 'lE',
    nest: 'rrRrR>rrrrrrrrrrrrR>rrrrrrrrRrRrrrrrrrlE',
    lift: 'rrRrRrrrrrrrrrrrRrrrrrrrrrrrrrrdrrrrE',
  },
  nest: { lamp: 'lE', eye: 'rrRrRrrrrrrrrrrrRrrrrrrrrrlrrrrrrrrrrrE' },
  mill: {
    climb: 'lE',
    choir: 'rrrRrrrrR>rrrrrrrrrrrRrRrrrrrrrrE',
    lift: 'rrrrrrRrrrrrrrrR>rrrrrlrrRrrrrrrrrrrrlE',
  },
  lift: { lamp: 'lE', mill: 'lllllllllllllllE', eye: 'rrrrrrrrrrrrrrRrrrrrrlE', basin: 'rrrrrrdrrrrrrrE' },
  grotto: { wharf: 'lE', prism: 'rrRrrrrrrrrrrrrrrrrrrrrRlrRrrrrrrdrrrrlE' },
  prism: { grotto: 'lE', gate: 'I^rL>rrrrrrrrR>rRrlrrrrrlE', wreck: 'rrrrR>rrrrrrrrrRrrrrrrrrrrrrrrrrlrrrrrE' },
  wreck: { prism: 'lE', engine: 'rrrRrrrrrrRrrrrrrrrRrrrrrrrrrrrRrrrrrlllE' },
  engine: { wreck: 'lE', reef: 'R>rR>rrrrrrlrrrrrRrrR>rrrrlrrrRrRrrrlrrrlE' },
  reef: {
    basin: 'lE',
    pier: 'rRrRrrrrrrrrRrrRrrrrrrrrrrrrrrlrrrrrrlE',
    engine: 'rR>rrrrrrrrrrrrrrRrrrrrrrrlrrrE',
  },
  pier: { reef: 'lE', eye: 'rrrR>rrrR>lllriillrRlLrrlllrrlE', whale: 'rrrrrrrrrrrR>rrrrRrrrrrrRrrrRrrrrrrrrrllE' },
  eye: {
    lift: 'lE',
    nest: 'LrL>rrlllrrrrrrrlliiiiilE',
    whale: 'rR>rrR>rrrrrrrrrrrRrRrrrrrrrrlrrrrrrrrE',
    pier: 'rRrrrrrlrrrlrrlrrRlrrrrRrrrrrrllrrrlE',
  },
  whale: { eye: 'lE', pier: 'rrrrrrRrrrRrrrrrrrrrrrrrRrrrrrrrrlrrrlE' },
}

test('全收集后从每处传送落点，仅用通用移动就能无伤走通所有 56 个门口', () => {
  const completed = sail(tour, ['mask', 'pink']).w.save
  let count = 0
  for (const room of rooms) {
    for (const door of room.doors) {
      const w = new BayWorld(readBay(JSON.stringify({ ...completed, room: room.id })))
      const r = w.run
      const path = landings[room.id][door.to]
      assert.ok(path)
      for (const k of path)
        for (let f = 0; f < 8; f++) {
          const { input, orders } = runAction(k, f)
          w.tick(input, { interact: orders.interact })
          assert.equal(r.status, 'playing')
          if (w.run !== r) break
        }
      assert.equal(w.room.id, door.to, room.id + ' → ' + door.to)
      assert.equal(r.hearts, 3)
      count++
    }
  }
  assert.equal(count, 56)
})
