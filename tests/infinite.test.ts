import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels, rank, routes } from '../src/game/levels.ts'
import { playRoute } from '../src/game/replay.ts'
import { newTrip, passages, period, itinerary, styleOf, totalFloors } from '../src/game/infinite/route.ts'

const now = Date.parse('2026-12-27T15:59:59Z')

test('每日和每周以北京时间零点、周一为界，固定航程不受随机源和港口等级影响', () => {
  for (const kind of ['daily', 'weekly'] as const) {
    const a = newTrip(kind, now, 123, 0)
    const b = newTrip(kind, now - 3000, 9843, 2)
    assert.deepEqual(a, b)
    assert.notEqual(a.seed, newTrip(kind, now + 1000, 123, 2).seed)
    assert.equal(period(kind, now), kind === 'daily' ? '2026-12-27' : '2026-12-21')
    assert.equal(period(kind, now + 1000), '2026-12-28')
    assert.equal(period('weekly', Date.parse('2027-01-01')), '2026-12-28')
    assert.equal(period('daily', Date.parse('2028-02-28T16:00:00Z')), '2028-02-29')
    for (let n = 0; n < totalFloors(kind); n++) {
      a.cleared = b.cleared = n
      assert.deepEqual(passages(a), passages(b))
      assert.equal(passages(a).length, 1)
    }
  }
})

test('随机航程可复现，每次岔路选择不同关卡，三段由浅入深，首领连战只出现不同的首领', () => {
  assert.equal(totalFloors('rogue'), 12)
  assert.equal(totalFloors('daily'), 5)
  assert.equal(totalFloors('weekly'), 10)
  assert.equal(totalFloors('rush'), 6)
  for (const kind of ['rogue', 'daily', 'weekly', 'rush'] as const) {
    const shown = new Set<number>()
    for (let seed = 1; seed <= 36; seed++) {
      const run = newTrip(kind, now - seed * 86400000, seed, 0)
      const track = new Set<number>()
      for (let n = 0; n < totalFloors(kind); n++) {
        run.cleared = n
        const options = passages(run)
        assert.deepEqual(options, passages(structuredClone(run)))
        assert.ok(options.length)
        if (kind === 'rogue' && (n + 1) % 4) assert.equal(options.length, 2)
        if (options.length > 1)
          assert.equal(
            new Set(options.map((p) => (typeof p.index === 'number' ? levels[p.index].mode : 'tower'))).size,
            2,
          )
        for (const p of options) {
          assert.ok(typeof p.index === 'number')
          const m = levels[p.index].mode
          assert.ok(routes[p.index])
          if (kind === 'rush' || n + 1 === totalFloors(kind)) assert.equal(m, 'boss')
          if (kind === 'rogue' && (n + 1) % 4 === 0) assert.equal(m, 'boss')
          assert.ok(!track.has(p.index), kind + ' ' + n + ' ' + levels[p.index].name)
          track.add(p.index)
          shown.add(p.index)
        }
      }
    }
    assert.ok(shown.size > 12)
  }
})

test('无尽塔持续使用高塔关，楼层越高抽到的地图越难，超高层仍有不同布局和额外挑战', () => {
  const run = newTrip('tower', now, 128, 2)
  assert.equal(totalFloors('tower'), Infinity)
  assert.equal(styleOf(run.kind).name, '无尽高塔')
  let last = -1
  for (const n of [...Array.from({ length: 100 }, (_, i) => i), 1000, 1001, 1002, 999999]) {
    run.cleared = n
    const [p] = passages(run)
    assert.ok(itinerary(run).length <= 6)
    if (n % 2 === 1) assert.equal(p.index, 'skyline')
    else {
      assert.ok(typeof p.index === 'number')
      assert.equal(levels[p.index].mode, 'tower')
      if (n < 100) assert.notEqual(p.index, last)
      if (n > 80) assert.ok(rank(p.index) >= 12)
      if (n === 0) assert.ok(rank(p.index) < 6)
      last = p.index
    }
  }
})

test('同种子重开可复跑，冒险相邻种子产生不同选择，修船坞提供出港补给', () => {
  const a = newTrip('rogue', now, 43, 0)
  const b = newTrip('rogue', now, 43, 2)
  assert.deepEqual(passages(a), passages(b))
  assert.ok(b.sand > a.sand)
  assert.notDeepEqual(passages(a), passages(newTrip('rogue', now, 44, 0)))
  const first = passages(a)[0].index
  assert.ok(typeof first === 'number')
  assert.equal(typeof playRoute(routes[first], 0).pressed, 'boolean')
})

test('随机远航的强敌岔路只提供进阶地图，普通岔路仍从较低难度开始', () => {
  for (let n = 1; n <= 120; n++) {
    const m = newTrip('rogue', now, n, 0)
    const first = passages(m, 1)
    assert.equal(first[1].bounty, 'elite')
    assert.ok(typeof first[1].index === 'number')
    assert.ok(typeof first[0].index === 'number')
    assert.ok(rank(first[1].index) >= 12)
    assert.ok(rank(first[0].index) < 12)
  }
})
