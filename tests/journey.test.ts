import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Hub } from '../src/hub.ts'
import { Fleet, FLEET_KEY } from '../src/game/fleet.ts'
import { readBay } from '../src/game/bay/state.ts'
import { readSave, totals } from '../src/game/profile.ts'
import { levels } from '../src/game/levels.ts'
import { playRoute } from '../src/game/replay.ts'
import { kinds, totalFloors } from '../src/game/infinite/route.ts'
import { draft } from '../src/game/infinite/relics.ts'

const day = Date.parse('2026-12-27T09:00:00Z')
function setup() {
  let raw: string | null = null
  const db = {
    getItem: (k: string) => (k === FLEET_KEY ? raw : null),
    setItem: (k: string, v: string) => {
      assert.equal(k, FLEET_KEY)
      raw = v
    },
  }
  const profile = readSave(null)
  const bay = readBay(null)
  function hub() {
    return new Hub(new Fleet(profile, bay, db), 'lobby')
  }
  return { hub, profile, bay }
}
test('晨星港可在地图和任务之间跳转，缺少木料时不会重复建设，退出可恢复原来入口', () => {
  const { hub } = setup()
  const m = hub()
  m.act('port')
  m.act('site-weather')
  m.act('build')
  assert.equal(m.fleet.save.sites.weather, 1)
  m.act('climate-rain')
  assert.equal(m.fleet.save.weather, 'rain')
  m.act('jobs')
  m.act('job-0')
  m.act('track')
  assert.equal(m.fleet.save.tracked, 'post')
  assert.equal(m.act('go-job'), 'quest')
  m.act('job-1')
  assert.equal(m.act('go-job'), 'classic')
  m.act('back')
  assert.equal(m.page, 'port')
  assert.equal(m.act('back'), 'exit')
})
test('暂停看宝物不影响时钟，离开恢复同一房间，重开前需确认，跨日更换今日挑战', () => {
  const { hub } = setup()
  const m = hub()
  m.act('kind-daily')
  m.act('begin', day, 444)
  m.act('take-' + draft(m.trip!)[1])
  m.act('sail-0')
  const id = m.fight!.index
  m.tick(playRoute('r', 0))
  m.act('pause')
  m.act('gear')
  assert.equal(m.page, 'gear')
  m.tick(playRoute('r', 1))
  assert.equal(m.fight!.ticks, 1)
  m.act('back')
  assert.equal(m.page, 'resume')
  m.act('lobby')
  const b = hub()
  b.act('kind-daily')
  b.act('reset')
  b.act('back')
  b.act('begin', day, 0)
  assert.equal(b.fight!.index, id)
  assert.equal(b.fight!.ticks, 0)
  b.act('pause')
  b.act('lobby')
  b.act('begin', day + 86400000, 484)
  assert.equal(b.page, 'draft')
  assert.equal(b.trip!.period, '2026-12-28')
})
for (const kind of kinds)
  test(kind + ' 逐站全收集复跑，可从奖励和整备界面继续，不改经典成绩', () => {
    const { profile, hub, bay } = setup()
    let m = hub()
    const pristine = structuredClone(bay)
    const count = kind === 'tower' ? 40 : totalFloors(kind)
    m.act('kind-' + kind)
    m.act('begin', day, 410)
    for (let n = 0; n < count; n++) {
      assert.equal(m.page, 'draft')
      const cards = draft(m.trip!)
      const take = cards.find((id) => id !== 'wing')!
      m.act('take-' + take)
      if ((m.page as string) === 'encounter') m.act('safe')
      assert.equal(m.page, 'route')
      if (n === 2) {
        m = hub()
        m.act('kind-' + kind)
        m.act('begin', day, 934)
        assert.equal(m.page, 'route')
        m.act('gear')
        m.act('back')
      }
      m.act('sail-0')
      assert.equal(m.page, 'play')
      const fight = m.fight!
      const route = fight.route
      for (let i = 0; i < route.length * 8 && !fight.done; i++) {
        m.tick(playRoute(route, i))
        fight.run.events.length = 0
      }
      assert.equal(fight.run.status, 'finished', fight.run.level.name)
      assert.equal(m.trip!.cleared, n + 1)
      assert.ok(m.trip!.score > 0)
      assert.equal(fight.run.collected.size, fight.run.level.fruitSpots.length)
      assert.equal(m.fleet.best(kind, day)?.cleared, n + 1)
      if (n + 1 < totalFloors(kind)) {
        m = hub()
        m.act('kind-' + kind)
        m.act('begin', day, 99)
        assert.equal(m.trip!.cleared, n + 1)
      }
    }
    assert.equal(m.page, kind === 'tower' ? 'draft' : 'result')
    assert.equal(!!m.fleet.pending(kind, day), kind === 'tower')
    assert.deepEqual(bay, pristine)
    assert.equal(totals(profile).stars, 0)
  })

test('未解锁的船员委托将金线指向船员而非上次标记，救援后恢复主线', async () => {
  const { hub } = setup()
  const m = hub()
  const { BayWorld } = await import('../src/game/bay/world.ts')
  const { requests } = await import('../src/game/harbor.ts')
  const w = new BayWorld(m.fleet.bay)
  w.connect(m.fleet)
  m.act('port')
  m.act('jobs')
  m.act('job-' + requests.findIndex((q) => q.owner === 'wind'))
  assert.equal(m.act('rescue'), 'quest')
  w.connect(m.fleet)
  assert.equal(w.destination.id, 'wind')
  w.save.visited.push('wind')
  assert.ok(w.travel('wind'))
  assert.match(w.objective, /救/)
  assert.ok(w.run.recall({ x: 288, y: 208 }))
  w.tick({ axis: 0, held: false, pressed: false }, { interact: true })
  assert.ok(w.save.crew.includes('wind'))
  assert.notEqual(w.destination.id, 'wind')
})

test('冒险暂停页可看当前房间完整示范，示范可调速重播，退出时不消耗生命、星盾或改变存档', () => {
  const { hub } = setup()
  const m = hub()
  m.act('kind-rush')
  m.act('begin', day, 910)
  m.act('take-' + draft(m.trip!)[0])
  m.act('sail-0')
  m.fight!.cast()
  m.tick(playRoute('r', 0))
  const state = structuredClone(m.trip!)
  const r = m.fight!.run
  const original = [r.x, r.y, r.elapsed, m.fight!.energy, r.hearts]
  m.act('pause')
  m.act('show-guide')
  assert.equal(m.page, 'guide')
  assert.equal(m.guide!.run.level, r.level)
  assert.equal(m.guide!.run.aids, undefined)
  m.act('speed')
  assert.notEqual(m.guide!.speed, 1)
  m.act('hold')
  m.tick(playRoute('l', 0))
  assert.equal(m.guide!.frame, 0)
  m.act('hold')
  while (!m.guide!.done) m.tick(playRoute('l', 0))
  assert.equal(m.guide!.run.stars, 3)
  m.act('hold')
  assert.equal(m.guide!.frame, 0)
  m.act('back')
  assert.equal(m.page as string, 'resume')
  assert.equal(m.guide, undefined)
  assert.deepEqual(m.trip, state)
  assert.deepEqual([r.x, r.y, r.elapsed, m.fight!.energy, r.hearts], original)
})

test('无尽高塔第二层使用程序生成的地形，重新读档和无装备示范共享同一张地图', () => {
  const { hub } = setup()
  const m = hub()
  m.act('kind-tower')
  m.act('begin', day, 572)
  m.act('take-' + draft(m.trip!)[0])
  m.act('sail-0')
  const first = m.fight!
  for (let n = 0; n < first.route.length * 8 && !first.done; n++) m.tick(playRoute(first.route, n))
  assert.equal(m.trip!.cleared, 1)
  m.act('take-' + draft(m.trip!)[0])
  m.act('sail-0')
  const second = m.fight!
  assert.equal(second.index, 'skyline')
  assert.ok(
    !levels.some(
      (l) =>
        l.name === second.run.level.name &&
        JSON.stringify(l.platforms) === JSON.stringify(second.run.level.platforms),
    ),
  )
  const next = hub()
  next.act('kind-tower')
  next.act('begin', day, 99)
  assert.deepEqual(next.fight!.run.level.platforms, second.run.level.platforms)
  next.act('pause')
  next.act('show-guide')
  while (!next.guide!.done) next.tick(playRoute('i', 0))
  assert.equal(next.guide!.run.stars, 3)
  assert.equal(next.trip!.cleared, 1)
})
