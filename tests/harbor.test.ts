import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Fleet, FLEET_KEY, readFleet, mergeFleet } from '../src/game/fleet.ts'
import { sites, requests } from '../src/game/harbor.ts'
import { byId, readBay, rooms, BayWorld } from '../src/game/bay/index.ts'
import { readSave, record } from '../src/game/profile.ts'
import { newTrip } from '../src/game/infinite/route.ts'
import { equip, draft } from '../src/game/infinite/relics.ts'
import { Run } from '../src/game/run.ts'

const database = () => {
  const list = new Map<string, string>()
  return {
    getItem: (key: string) => list.get(key) ?? null,
    setItem: (key: string, value: string) => list.set(key, value),
    removeItem: (key: string) => list.delete(key),
  }
}
const day = Date.parse('2026-12-27T12:10Z')
const idle = { axis: 0, held: false, pressed: false }
test('可以开局建设一座设施，经典星星、远征探索和航程纪录带来木料，旧进度即时生效', () => {
  const db = database(),
    p = readSave(null),
    b = readBay(null)
  const f = new Fleet(p, b, db)
  assert.equal(f.wood, 3)
  assert.ok(f.build('dock'))
  assert.equal(f.wood, 0)
  assert.ok(!f.build('chart'))
  assert.ok(!f.build('dock'))
  for (let i = 0; i < 3; i++) record(p, i, 3, 20)
  assert.equal(f.wood, 3)
  assert.ok(f.build('chart'))
  b.visited.push('wharf', 'gate')
  b.crew.push('wharf')
  assert.ok(f.wood >= 4)
  const run = newTrip('tower', day, 20, 0)
  equip(run, draft(run)[0])
  run.cleared = 5
  run.score = 1650
  run.ticks = 30000
  f.store(run)
  const count = f.wood
  assert.ok(count >= 9)
  f.store(run)
  const restored = new Fleet(p, b, db)
  assert.equal(restored.wood, count)
  assert.equal(restored.save.sites.dock, 1)
  assert.equal(restored.save.sites.chart, 1)
  assert.equal(restored.best('tower', day)?.cleared, 5)
  assert.equal(restored.pending('tower', day)?.score, 1650)
  assert.deepEqual(readFleet(db.getItem(FLEET_KEY)), f.save)
})
test('12 份委托有 5 条岛上寻物路线，所有实地目标都可站稳、与原机关分离，按顺序委托还可中途切换', () => {
  assert.equal(requests.length, 12)
  assert.equal(requests.filter((task) => task.stops).length, 5)
  const b = readBay(null),
    p = readSave(null),
    db = database()
  const f = new Fleet(p, b, db)
  for (const q of requests) {
    if (q.owner) assert.ok(!f.track(q.id))
    for (const s of q.stops ?? []) {
      const room = byId.get(s.room)!
      const r = new Run(room.level)
      assert.ok(r.recall(s), q.id + ' ' + s.room)
      for (const it of [...room.items, ...room.doors]) {
        if (it.y === s.y) assert.ok(Math.abs(it.x - s.x) > 24, q.id + ' ' + room.name + ' ' + s.x)
      }
    }
  }
  const q = requests[0]
  assert.ok(f.track(q.id))
  assert.equal(f.marker?.room, 'port')
  assert.ok(!f.claim(q.id))
  assert.equal(f.visit('port', 0, 0, false), false)
  const first = f.marker!
  assert.ok(!f.visit('port', first.x, first.y + 2, true))
  assert.ok(!f.visit('port', first.x, first.y, false))
  assert.ok(f.visit('port', first.x, first.y, true))
  assert.equal(f.marker?.room, 'wharf')
  assert.ok(f.track(requests[1].id))
  assert.ok(f.track(q.id))
  const next = new Fleet(p, b, db)
  assert.equal(next.marker?.room, 'wharf')
  const last = next.marker!
  assert.ok(next.visit('wharf', last.x, last.y, true))
  const wood = next.wood
  assert.ok(next.claim(q.id))
  assert.ok(next.wood > wood)
  assert.equal(next.marker, undefined)
  assert.ok(!next.claim(q.id))
  assert.ok(!next.track(q.id))
})
test('获救船员可交付实地委托，升级全部四座建筑并改变天气，读档与合并不重复发木料', () => {
  const b = readBay(null)
  b.visited = rooms.map((r) => r.id)
  b.crew = ['wharf', 'basin', 'wind', 'wreck']
  const p = readSave(null),
    db = database()
  const f = new Fleet(p, b, db)
  assert.ok(!f.weather('wind'))
  for (const id of sites) assert.ok(f.build(id))
  for (const id of sites) {
    assert.ok(!f.build(id))
    const q = requests.find((q) => q.site === id)!
    assert.ok(f.track(q.id))
    for (const mark of q.stops!) assert.ok(f.visit(mark.room, mark.x, mark.y, true))
    assert.ok(f.claim(q.id))
    assert.ok(f.build(id))
    assert.ok(!f.build(id))
  }
  assert.equal(f.rank, 8)
  assert.ok(f.weather('wind'))
  const other = new Fleet(p, b, db)
  assert.equal(other.save.weather, 'wind')
  assert.deepEqual(mergeFleet(other.save, f.save), f.save)
  const empty = readFleet(null)
  const merged = mergeFleet(empty, f.save)
  assert.deepEqual(merged.sites, other.save.sites)
})
test('远航记录分航线，跨日仍能看到最高成绩，过期挑战让出新航线，损坏的记录不会进入续玩', () => {
  const db = database(),
    f = new Fleet(readSave(null), readBay(null), db)
  const d = newTrip('daily', day, 11, 0)
  equip(d, draft(d)[0])
  d.cleared = 2
  d.score = 800
  d.ticks = 4000
  f.store(d)
  assert.ok(f.pending('daily', day))
  assert.ok(!f.pending('daily', day + 86400000))
  assert.ok(!f.best('daily', day + 86400000))
  assert.equal(f.save.records.daily?.cleared, 2)
  const t = newTrip('rogue', day, 33, 1)
  f.store(t)
  assert.ok(f.pending('rogue', day))
  assert.ok(f.pending('daily', day))
  f.abandon('rogue')
  assert.ok(!f.pending('rogue', day))
  const bad = structuredClone(f.save)
  bad.trips.daily!.bag = { shell: 900 }
  assert.equal(readFleet(JSON.stringify(bad)).trips.daily, undefined)
  const scratch = readFleet('bad')
  assert.deepEqual(scratch, readFleet(null))
  assert.ok(new Fleet(readSave(null), readBay(null)).temporary)
})
test('海图追踪标记与世界交互使用真实落脚点，示范世界不带港口效果', () => {
  const b = readBay(null),
    p = readSave(null),
    f = new Fleet(p, b)
  const w = new BayWorld(b)
  f.track(requests[0].id)
  w.connect(f)
  const s = f.marker!
  assert.ok(w.run.recall(s))
  assert.ok(w.prompt.includes(s.action))
  w.tick(idle, { interact: true })
  assert.equal(f.marker!.room, 'wharf')
  assert.equal(w.destination.id, 'wharf')
  assert.ok(!new BayWorld().harbor)
})

test('航图馆允许指定目标，金线不会指到锁门之后，气流和钟楼会改变真实房间', () => {
  const b = readBay(null),
    p = readSave(null),
    f = new Fleet(p, b)
  f.build('chart')
  assert.ok(f.pin('garden'))
  const w = new BayWorld(b)
  w.connect(f)
  assert.deepEqual(w.route, ['port', 'garden'])
  f.pin('whale')
  w.connect(f)
  assert.notEqual(w.destination.id, 'whale')
  f.save.sites.weather = 2
  f.weather('wind')
  f.save.sites.bell = 2
  w.connect(f)
  w.retry()
  assert.ok(w.run.invincible > 2)
  assert.equal(w.run.aids?.guards, 1)
  assert.equal(w.weather, 'wind')
  const pnt = w.updraft!
  assert.ok(w.run.recall(pnt))
  w.tick({ ...idle, pressed: true, held: true })
  for (let i = 0; i < 35; i++) w.tick(idle)
  assert.ok(w.run.vy < -170)
  const neutral = new BayWorld()
  assert.ok(!neutral.updraft)
  assert.equal(neutral.run.invincible, 0)
})

test('港口船员主动提供未交付的委托，首次领取后改为下一份，保留原本的航线建议', () => {
  const save = readBay(null)
  save.visited.push('wharf')
  save.crew = ['wharf']
  const harbor = new Fleet(readSave(null), save)
  const w = new BayWorld(save)
  w.connect(harbor)
  assert.ok(w.run.recall({ x: 188, y: 224 }))
  assert.match(w.prompt, /小满.*委托/)
  w.tick(idle, { interact: true })
  assert.equal(w.takeRequest(), 'maps')
  assert.equal(w.takeRequest(), undefined)
  assert.match(w.message, /小满/)
  harbor.save.claimed.push('maps')
  w.tick(idle, { interact: true })
  assert.equal(w.takeRequest(), 'treasures')
  harbor.save.claimed.push('treasures')
  w.tick(idle, { interact: true })
  assert.equal(w.takeRequest(), undefined)
  assert.match(w.prompt, /交谈/)
})
test('港口 14 个实地委托点都能沿原版跳跃路线落地互动，互不挡住机关或门', async () => {
  const { tour, runAction } = await import('../src/game/bay/tour.ts')
  const { Voyage } = await import('../src/game/voyage.ts')
  const visited = new Set<string>()
  for (const q of requests.filter((q) => q.stops)) {
    for (const mark of q.stops!) {
      const r = byId.get(mark.room)!
      for (const door of r.doors) if (door.y === mark.y) assert.ok(Math.abs(mark.x - door.x) > 36, r.name)
    }
  }
  const v = new Voyage('frog')
  const f = new Fleet(readSave(null), v.world.save)
  v.world.connect(f)
  for (const leg of tour) {
    const current = v.world.run
    for (let n = 0; n < leg.route.length * 8 && v.world.run === current; n++) {
      const { input, orders } = runAction(leg.route[n >> 3], n)
      // Walk back from the exit to the parcel on the wind bridge.
      if (leg.id === 'wind' && orders.interact && v.world.run.y === 112) {
        for (let i = 0; i < 35; i++) {
          v.tick({ ...idle, axis: -1 }, {})
          const r = v.world.run
          if (r.stableFloor && Math.abs(r.x - 23.5 * 16) <= 15) visited.add('wind')
        }
        for (let i = 0; i < 48; i++) v.tick({ ...idle, axis: 1 }, {})
      }
      v.tick(input, orders)
      const r = v.world.run
      if (!r.stableFloor) continue
      for (const q of requests)
        for (const s of q.stops ?? [])
          if (s.room === v.world.room.id && Math.abs(s.x - r.x) <= 15 && r.y === s.y) visited.add(s.room)
    }
  }
  assert.equal(visited.size, 14, [...visited].join(' / '))
  assert.ok(v.world.won)
})

test('在途背包被截断时只舍弃损坏的这次续玩，保留发现的物品和已建港口', () => {
  const b = readBay(null),
    f = new Fleet(readSave(null), b)
  f.build('weather')
  const t = newTrip('tower', day, 18, 0)
  equip(t, draft(t)[0])
  f.store(t)
  f.store(newTrip('daily', day, 18, 0))
  t.bag = {}
  const save = readFleet(JSON.stringify(f.save))
  assert.ok(!save.trips.tower)
  assert.equal(save.found.length, 1)
  assert.ok(save.trips.daily)
  assert.equal(save.sites.weather, 1)
})
