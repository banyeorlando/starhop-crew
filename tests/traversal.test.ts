import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import { at, ground, type Level } from '../src/game/schema.ts'
import * as travel from '../src/game/courses/travelRules.ts'
import * as stages from '../src/game/courses/traversal.ts'

const base: Level = {
  mode: 'trail',
  name: '试验',
  theme: 0,
  width: 1024,
  tip: '',
  duration: 0,
  tokens: [],
  fruit: 'apple',
  fruitSpots: [],
  start: at(4, 13),
  goal: at(60, 13),
  flag: at(24, 13),
  platforms: [ground(0, 13, 64)],
  springs: [],
  enemies: [],
  hazards: [],
}

function play(r: Run, seconds: number, axis = 0) {
  for (let i = 0; i < Math.round(seconds * 120); i++) r.tick({ axis, pressed: false, held: false })
}

test('风道可以从地面托举角色，离开后恢复重力', () => {
  assert.equal(typeof travel.wind, 'function')
  const run = new Run({ ...base, rules: travel.weather({ gusts: [travel.wind(4, 13, 7)] }) })
  play(run, 0.6)
  assert.ok(run.y < 98)
  play(run, 1, 1)
  assert.ok(run.grounded)
  assert.equal(run.y, base.start.y)
})

test('电栅先预警再伤人，断电时可靠近和通过', () => {
  assert.equal(typeof travel.fence, 'function')
  const gate = travel.fence(4, 13, 7, 0)
  const run = new Run({ ...base, rules: travel.weather({ gates: [gate] }) })
  assert.equal(travel.power(gate, 0), 'open')
  assert.equal(travel.power(gate, 1), 'warn')
  play(run, 1)
  assert.equal(run.hearts, 3)
  play(run, 0.4)
  assert.equal(run.hearts, 2)
})

test('追击只在出发后激活，回到存档旗可安全重新观察', () => {
  assert.equal(typeof travel.weather, 'function')
  const run = new Run({ ...base, rules: travel.weather({ storm: 102 }) })
  play(run, 5)
  assert.equal(run.hearts, 3)
  play(run, 2.2, 1)
  assert.ok(run.checkpoint)
  play(run, 10)
  assert.equal(run.hearts, 2)
  assert.equal(run.x, base.flag!.x)
})

test('横越和攀塔分别保留经典关卡并各扩到三十六关', () => {
  assert.ok(stages.trails && stages.towers)
  for (const [pack, names] of [
    [stages.trails, [0, 3, 6, 10, 12]],
    [stages.towers, [4, 7, 13]],
  ] as const) {
    assert.equal(pack.length, 36)
    assert.deepEqual(
      pack.flatMap((e) => (e.legacy === undefined ? [] : [e.legacy])),
      names,
    )
    assert.equal(new Set(pack.map((e) => e.level.name)).size, 36)
    for (const { level } of pack) {
      for (const point of [level.start, level.flag!, level.goal]) {
        assert.ok(
          level.platforms.some(
            (p) =>
              (p.kind === 'ground' || p.kind === 'island') &&
              p.y === point.y &&
              point.x >= p.x + 16 &&
              point.x <= p.x + p.width - 16,
          ),
          level.name,
        )
      }
    }
  }
})

test('所有非初版路线均为正常操作的无伤全收集回放', () => {
  assert.ok(stages.trails && stages.towers)
  for (const { level, route, legacy } of [...stages.trails, ...stages.towers]) {
    if (legacy !== undefined) continue
    const r = new Run(level)
    for (const key of route) {
      assert.match(key, /^[rRiIlLd<>^]$/)
      for (let frame = 0; frame < 8; frame++)
        r.tick({
          axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
          pressed: !frame && 'RLI'.includes(key),
          held: 'RLI<>^'.includes(key),
          drop: !frame && key === 'd',
        })
    }
    assert.equal(r.status, 'finished', level.name)
    assert.equal(r.checkpoint, true, level.name)
    assert.equal(r.stars, 3, level.name)
  }
})

test('风扇、电栅与弹簧有固定支撑，避免悬空或与地块重叠', () => {
  for (const { level } of [...stages.trails, ...stages.towers]) {
    const { gusts = [], gates = [] } = (level.rules as travel.TravelRules | undefined)?.weather ?? {}
    for (const point of [...gusts, ...gates, ...level.springs]) {
      assert.ok(
        level.platforms.some((p) => p.y === point.y && p.x <= point.x && point.x <= p.x + p.width),
        level.name,
      )
    }
    for (const item of [...level.fruitSpots, ...level.tokens]) {
      assert.ok(
        !level.platforms.some((p) => {
          const height =
            p.kind === 'ground' ? Infinity : p.kind === 'island' ? (level.mode === 'trail' ? 48 : 16) : 10
          return item.x > p.x && item.x < p.x + p.width && item.y >= p.y && item.y < p.y + height
        }),
        level.name,
      )
    }
  }
})

test('每个新关的起点和复活旗都能原地安全等候', () => {
  for (const { level, legacy } of [...stages.trails, ...stages.towers]) {
    if (legacy !== undefined) continue
    for (const spawn of [level.start, level.flag!]) {
      const run = new Run({ ...level, start: spawn })
      run.checkpoint = spawn === level.flag
      play(run, 12)
      assert.equal(run.hearts, 3, level.name)
      assert.equal(run.x, spawn.x, level.name)
      assert.equal(run.y, spawn.y, level.name)
    }
  }
})

test('各关地形互不重复，新增关卡在半程附近有存档旗', () => {
  for (const pack of [stages.trails, stages.towers]) {
    const shapes = new Set<string>()
    for (const { level } of pack) {
      const parts = JSON.stringify(level.platforms)
      assert.ok(!shapes.has(parts), level.name)
      shapes.add(parts)
    }
    for (const { level } of pack.slice(12)) {
      const axis = level.mode === 'trail' ? 'x' : 'y'
      const fraction = (level.flag![axis] - level.start[axis]) / (level.goal[axis] - level.start[axis])
      assert.ok(fraction >= 0.35 && fraction <= 0.65, level.name)
      assert.ok(level.fruitSpots.length >= 16, level.name)
    }
  }
})

test('远行与巅峰关卡留出收集物和电栅的显示空间', () => {
  for (const { level } of [...stages.trails.slice(12), ...stages.towers.slice(12)]) {
    const { gates = [] } = (level.rules as travel.TravelRules).weather
    for (const item of [...level.fruitSpots, ...level.tokens]) {
      for (const gate of gates) {
        assert.ok(
          Math.abs(item.x - gate.x) >= 16 || item.y <= gate.y - gate.height - 16 || item.y >= gate.y + 16,
          level.name + ' · 电栅遮挡收集物',
        )
      }
      for (const p of level.platforms) {
        const height = p.kind === 'ground' ? Infinity : p.kind === 'island' && level.mode === 'trail' ? 48 : 16
        assert.ok(
          item.x <= p.x - 8 ||
            item.x >= p.x + p.width + (p.travel ?? 0) + 8 ||
            item.y <= p.y - 8 ||
            item.y >= p.y + height + 8,
          level.name + ' · 平台遮挡收集物',
        )
      }
    }
    for (const gate of gates) {
      assert.ok(
        !level.platforms.some(
          (p) =>
            gate.x >= p.x &&
            gate.x <= p.x + p.width + (p.travel ?? 0) &&
            p.y < gate.y &&
            p.y > gate.y - gate.height - 16,
        ),
        level.name + ' · 电栅穿过平台',
      )
    }
  }
})

test('有追击的高塔不会把通关必需的钥匙留在复活旗下方', () => {
  for (const { level } of stages.towers) {
    if (!(level.rules as travel.TravelRules | undefined)?.weather?.storm) continue
    assert.ok(
      level.tokens.every((key) => key.y < level.flag!.y),
      level.name,
    )
  }
})

test('远行与巅峰示范不会在四分之一秒内连续三次左右急转', () => {
  for (const pack of [stages.trails, stages.towers]) {
    for (const { level, route } of pack.slice(12)) {
      const direction = route.replace(/[R>]/g, 'r').replace(/[L<]/g, 'l')
      assert.doesNotMatch(direction, /rlrl|lrlr/, level.name)
    }
  }
})
