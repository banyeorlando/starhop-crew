import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { byMode, levels } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { playRoute } from '../src/game/replay.ts'
import { skyline } from '../src/game/infinite/skyline.ts'
import { foothills, crossings, peaks } from '../src/game/infinite/skylineParts.ts'
import { TravelMap } from '../src/game/courses/travelSections.ts'
import { at, island } from '../src/game/schema.ts'

test('无尽高塔按种子和楼层即时拼接，重开一致，不改动经典关卡', () => {
  const old = byMode.tower.map((i) => JSON.stringify(levels[i].platforms))
  const a = skyline(715, 18)
  const saved = JSON.stringify(a)
  a.level.platforms[0].width = 0
  assert.equal(JSON.stringify(skyline(715, 18)), saved)
  const shapes = new Set<string>()
  for (let n = 1; n <= 90; n++) {
    const first = skyline(223 + 17 * n, n * 2)
    const shape = JSON.stringify(first.level.platforms)
    assert.ok(!old.includes(shape))
    shapes.add(shape)
  }
  assert.ok(shapes.size >= 87)
  assert.deepEqual(
    byMode.tower.map((i) => JSON.stringify(levels[i].platforms)),
    old,
  )
})

test('起步、进阶和超高层都能以实际按键从起点登顶，无伤、过旗、拿齐钥匙与水果', () => {
  for (const seed of [0, 17, 410, 57332, 4294967295]) {
    for (const floor of [1, 2, 4, 6, 8, 10, 12, 16, 22, 24, 32, 44, 128, 1000, 999999, 2147483647]) {
      const { level, route } = skyline(seed, floor)
      const id = seed + ' / ' + floor + ' / ' + level.name
      assert.equal(level.mode, 'tower')
      assert.equal(level.width, 384)
      assert.ok(level.flag)
      assert.ok(level.flag.y < level.start.y && level.flag.y > level.goal.y)
      assert.match(route, /^[ILRilr<>^d]+$/)
      const run = new Run(level)
      for (let f = 0; f < route.length * 8; f++) run.tick(playRoute(route, f))
      assert.equal(run.status, 'finished', id)
      assert.ok(run.checkpoint, id)
      assert.equal(run.collected.size, level.fruitSpots.length, id)
      assert.equal(run.activated.size, level.tokens.length, id)
      assert.equal(run.stars, 3, id)
    }
  }
})

test('前几层留出练习地带，后期会出现更多机关，入口和存档旗可安全停留', () => {
  for (const seed of [0, 346, 193716]) {
    const base = skyline(seed, 2).level
    const high = skyline(seed, 10000).level
    assert.ok(high.goal.y < base.goal.y - 400)
    assert.ok(high.hazards.length > base.hazards.length)
    for (const level of [base, high])
      for (const start of [level.start, level.flag!]) {
        const run = new Run({ ...level, start })
        for (let i = 0; i < 720; i++) run.tick({ axis: 0, pressed: false, held: false })
        assert.equal(run.hearts, 3)
        assert.equal(run.y, start.y)
        assert.equal(run.x, start.x)
      }
  }
})

test('拼接后的果实和钥匙不埋进相邻楼层的平台，站在平台上能辨认下一个目标', () => {
  for (let seed = 0; seed < 28; seed++) {
    const l = skyline(seed, seed + 2).level
    for (const item of [...l.fruitSpots, ...l.tokens])
      for (const p of l.platforms) {
        assert.ok(
          item.x <= p.x - 8 || item.x >= p.x + p.width + 8 || item.y <= p.y - 8 || item.y >= p.y + 24,
          l.name,
        )
      }
  }
})

test('每段单独全收集后能停在下一段的起步点，接缝不会提前触发上方机关', () => {
  for (const flight of [...foothills, ...crossings, ...peaks]) {
    const map = new TravelMap()
    map.add({ platforms: [island(0, 0, 5)], fruitSpots: [] }, 0, 0)
    map.add(flight, 0, 0)
    map.add({ platforms: [island(flight.back ? 0 : 19, 0, 5)], fruitSpots: [] }, 0, -flight.rise)
    const run = new Run({
      ...map.finish(0),
      mode: 'tower',
      name: flight.title,
      theme: 0,
      tip: flight.hint,
      fruit: 'apple',
      width: 384,
      start: at(0.75, 0),
      goal: at(12, -flight.rise - 12),
    })
    const tape = flight.route + (flight.back ? 'lllllii' : 'rrrrrii')
    for (let f = 0; f < tape.length * 8; f++) {
      run.tick(playRoute(tape, f))
      assert.ok(run.y >= -flight.rise * 16 - 32, flight.title)
    }
    assert.equal(run.collected.size, flight.fruitSpots.length, flight.title)
    assert.equal(run.activated.size, flight.tokens?.length ?? 0, flight.title)
    assert.equal(run.hearts, 3, flight.title)
    assert.equal(run.x, flight.back ? 12 : 372, flight.title)
    assert.equal(run.y, -flight.rise * 16, flight.title)
    assert.ok(run.stableFloor && run.vx === 0, flight.title)
  }
})
