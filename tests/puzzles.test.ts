import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import { at, ground, spots, type Level } from '../src/game/schema.ts'
import { classicEntry } from '../src/game/classic.ts'
import * as circuits from '../src/game/courses/puzzleRules.ts'
import * as chapters from '../src/game/courses/puzzles.ts'

const room: Level = {
  name: '机关试验台',
  tip: '',
  theme: 0,
  mode: 'keys',
  width: 384,
  fruit: 'apple',
  start: at(2, 14),
  goal: at(21, 14),
  platforms: [ground(0, 14, 24)],
  duration: 0,
  springs: [],
  hazards: [],
  enemies: [],
  fruitSpots: [],
  tokens: spots([8, 13], [18, 13]),
}
function play(run: Run, frames = 1, axis = 0) {
  for (let i = 0; i < frames; i++) run.tick({ axis, pressed: false, held: false })
}
function challenge(plan: circuits.Circuit) {
  assert.equal(typeof circuits.puzzleRules, 'function')
  return new Run({ ...room, rules: circuits.puzzleRules(plan) })
}

test('压力闸门挡住未解锁的玩家，踩下同色踏板后可以来回穿行', () => {
  const playroom = challenge({ pads: [{ ...at(5, 14), mask: 1 }], gates: [{ x: 160, mask: 1 }] })
  playroom.x = 130
  play(playroom, 56, 1)
  assert.ok(playroom.x < 160)
  play(playroom, 62, -1)
  assert.equal(circuits.power(playroom), 1)
  play(playroom, 130, 1)
  assert.ok(playroom.x > 160)
})

test('限时踏板的电力会耗尽，离开再回来可重新点亮', () => {
  const r = challenge({ pads: [{ ...at(2, 14), mask: 1, seconds: 1.3 }], locks: [1, 0] })
  play(r, 1)
  assert.equal(circuits.power(r), 1)
  play(r, 187)
  assert.equal(circuits.power(r), 0)
  r.x = 128
  play(r)
  assert.equal(r.activated.size, 0)
  r.x = 32
  play(r)
  r.x = 128
  play(r)
  assert.equal(r.activated.size, 1)
})

test('限时能量被消耗后，对应的计时条立即清空', () => {
  const r = challenge({ pads: [{ ...at(2, 14), mask: 1, seconds: 4 }], locks: [1, 0], consume: true })
  play(r)
  assert.ok(r.custom.timer1 > r.elapsed)
  r.x = 128
  play(r)
  assert.equal(circuits.power(r), 0)
  assert.equal(r.custom.timer1, 0)
  assert.deepEqual(r.level.rules!.mission!(r), ['钥匙1/2', 0.5])
})

test('同时开启踏板和接力倒计时时，任务栏显示接力剩余时间', () => {
  const r = challenge({
    pads: [{ ...at(2, 14), mask: 3, seconds: 5 }],
    locks: [1, 2],
    consume: true,
    relaySeconds: 2.4,
  })
  play(r)
  r.x = 128
  play(r)
  assert.equal(circuits.power(r), 2)
  assert.ok(r.custom.timer2 > r.custom.relayEnd)
  assert.match(r.level.rules!.mission!(r)[0], /2\.4s/)
})

test('双联踏板每次落脚只切换一次且各局独立，星门需要所有指定灯点亮', () => {
  const plan: circuits.Circuit = {
    pads: [
      { ...at(2, 14), mask: 3 },
      { ...at(5, 14), mask: 6 },
    ],
    logic: 'toggle',
    exitMask: 5,
  }
  const first = challenge(plan),
    second = challenge(plan)
  play(first, 120)
  assert.equal(circuits.power(first), 3)
  assert.equal(circuits.power(second), 0)
  first.activated.add(0)
  first.activated.add(1)
  assert.ok(!first.exitOpen)
  first.x = 80
  play(first)
  assert.equal(circuits.power(first), 5)
  assert.ok(first.exitOpen)
  first.x = 32
  play(first)
  assert.ok(first.exitOpen)
})

test('双向传送不会在两端之间死循环，离开再进可以返回', () => {
  const r = challenge({ portals: [[at(2, 14), at(16, 14)]], gates: [{ x: 160, mask: 0 }] })
  play(r, 60)
  assert.equal(r.x, 256)
  r.x = 298
  play(r)
  r.x = 256
  play(r)
  assert.equal(r.x, 32)
})

test('充能符文必须按序触发，耗能后需重新踩踏板', () => {
  assert.equal(typeof circuits.puzzleRules, 'function')
  const rules = circuits.puzzleRules({ pads: [{ ...at(2, 14), mask: 2 }], locks: [2, 2], consume: true })
  const r = new Run({ ...room, rules, mode: 'runes' })
  play(r)
  r.x = 288
  play(r)
  assert.ok(!r.activated.size)
  r.x = 128
  play(r)
  assert.equal(r.activated.size, 1)
  assert.equal(circuits.power(r), 0)
  r.x = 288
  play(r)
  assert.equal(r.activated.size, 1)
  r.x = 32
  play(r)
  r.x = 288
  play(r)
  assert.ok(r.exitOpen)
})

test('密室和解谜各三十六关，保留旧图与路线，新增关卡全部可以无伤全收集', () => {
  for (const mode of ['keys', 'runes'] as const) {
    const pack = chapters[mode]
    assert.equal(pack.length, 36, mode)
    assert.equal(new Set(pack.map((e) => e.level.name)).size, 36)
    for (const { level, route, legacy } of pack) {
      assert.equal(level.mode, mode)
      assert.ok(level.tokens.length <= 9)
      assert.ok(level.tip.length <= 24, level.name)
      if (legacy !== undefined) assert.deepEqual({ level, route, legacy }, classicEntry(legacy))
      const r = new Run(level)
      assert.match(route, /^[rRiIlLd<>^]+$/)
      for (const key of route) {
        for (let t = 0; t < 8; t++)
          r.tick({
            axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
            held: 'RLI<>^'.includes(key),
            pressed: !t && 'RLI'.includes(key),
            drop: !t && key === 'd',
          })
      }
      assert.equal(r.stars, 3, level.name)
      assert.equal(r.activated.size, level.tokens.length, level.name)
    }
  }
})

test('新增密室和解谜地形各异，出生点安全，收集物避开机关和顶部任务栏', () => {
  const maps = [...chapters.keys.slice(12), ...chapters.runes.slice(12)]
  const shapes = maps.map(({ level }) =>
    level.platforms
      .map((p) => JSON.stringify(p))
      .sort()
      .join('|'),
  )
  assert.equal(new Set(shapes).size, 48)
  for (const { level } of maps) {
    const r = new Run(level)
    const { gates = [], pads = [], portals = [], locks = [] } = circuits.circuitFor(r)!
    assert.ok(level.tokens.length >= 6 && level.fruitSpots.length >= 8, level.name)
    for (const gate of gates) {
      const crosses = portals.some(([a, b]) => (a.x - gate.x) * (b.x - gate.x) < 0)
      assert.ok(crosses || (gate.mask && pads.some((p) => p.mask & gate.mask)), level.name)
    }
    // The lock's coloured symbol extends 19 pixels above its token.
    for (const [i, p] of level.tokens.entries()) {
      if (locks[i] && Math.abs(p.x - level.width / 2) <= 64) assert.ok(p.y >= 64, level.name)
    }
    for (const p of [...level.tokens, ...level.fruitSpots]) {
      assert.ok(!pads.some((d) => Math.abs(p.x - d.x) < 22 && Math.abs(p.y - d.y + 7) < 16), level.name)
      assert.ok(!portals.flat().some((d) => Math.abs(p.x - d.x) < 20 && Math.abs(p.y - d.y + 16) < 24), level.name)
      assert.ok(!gates.some((d) => Math.abs(p.x - d.x) < 15), level.name)
    }
    for (let i = 0; i < 120; i++) play(r)
    assert.equal(r.status, 'playing', level.name)
    assert.equal(r.hearts, 3, level.name)
    assert.ok(r.grounded, level.name)
  }
})

test('全部收齐后固定隔墙和传送仍然有效，不能走捷径穿墙', () => {
  const r = challenge({ portals: [[at(2, 14), at(16, 14)]], gates: [{ x: 160, mask: 0 }] })
  r.activated.add(0)
  r.activated.add(1)
  assert.ok(r.exitOpen)
  play(r)
  assert.equal(r.x, 256)
  assert.ok(!circuits.gateOpen(r, { x: 160, mask: 0 }))
})

test('限时接力逾时只熄灭最后一枚符文，重新点亮可继续', () => {
  const r = new Run({
    ...room,
    mode: 'runes',
    tokens: spots([3, 13], [10, 13], [17, 13]),
    rules: circuits.puzzleRules({ relaySeconds: 1 }),
  })
  r.x = 48
  play(r)
  r.x = 160
  play(r)
  assert.equal(r.activated.size, 2)
  r.x = 192
  play(r, 122)
  assert.equal(r.activated.size, 1)
  r.x = 160
  play(r)
  r.x = 272
  play(r)
  assert.ok(r.exitOpen)
  play(r, 240)
  assert.ok(r.exitOpen)
})

test('机关房的踏板与传送光环落在固定平台上，符文、钥匙和果实不埋进地砖', () => {
  for (const { level, legacy } of [...chapters.keys, ...chapters.runes]) {
    if (legacy !== undefined) continue
    const { pads = [], portals = [], locks = [] } = circuits.circuitFor(new Run(level))!
    const solid = level.platforms.filter((p) => p.kind === 'ground' || p.kind === 'island')
    for (const p of [...pads, ...portals.flat()]) {
      assert.ok(
        solid.some((s) => s.x <= p.x - 10 && s.x + s.width >= p.x + 10 && s.y === p.y),
        level.name,
      )
      assert.ok(Math.abs(p.x - level.start.x) > 12 || Math.abs(p.y - level.start.y) > 6, level.name)
    }
    for (const obj of [...level.tokens, ...level.fruitSpots]) {
      assert.ok(
        !solid.some((p) => obj.x >= p.x - 5 && obj.x <= p.x + p.width + 5 && obj.y > p.y - 7 && obj.y < p.y + 23),
        level.name + ' ' + JSON.stringify(obj),
      )
    }
    for (const [i, token] of level.tokens.entries()) {
      assert.ok(
        !portals.flat().some((p) => Math.abs(token.x - p.x) < 21 && Math.abs(token.y - p.y + 15) < 27),
        level.name,
      )
      if (locks[i])
        assert.ok(
          pads.some((p) => (p.mask & locks[i]) !== 0),
          level.name,
        )
    }
  }
})

test('机关图元只使用整数像素，单次绘制量受控且踏板激活可见', async () => {
  const drawing = await import('../src/art/puzzles.ts')
  assert.equal(typeof drawing.drawCircuit, 'function')
  for (const { level, legacy } of [...chapters.keys, ...chapters.runes]) {
    if (legacy !== undefined) continue
    const run = new Run(level)
    const circuit = circuits.circuitFor(run)!
    function draw() {
      const rects: number[][] = []
      drawing.drawCircuit(run, circuit, 1, (...rect) => rects.push(rect))
      return rects
    }
    const unlit = draw()
    assert.ok(unlit.length < 1000, level.name)
    assert.ok(
      unlit.every(
        ([color, x, y, w, h]) => Number.isInteger(color) && [x, y, w, h].every(Number.isInteger) && w > 0 && h > 0,
      ),
      level.name,
    )
    if (circuit.pads?.length) {
      run.custom.energy = 7
      assert.notDeepEqual(unlit, draw(), level.name)
    }
  }
})

test('限时挑战点亮门顶灯后只需收齐水果，折返时不会误关灯', () => {
  const rules = circuits.puzzleRules({ pads: [{ ...at(2, 14), mask: 1 }], logic: 'toggle', exitMask: 1 })
  const r = new Run({ ...room, rules, fruitSpots: spots([12, 10]) }, 30)
  r.activated.add(0)
  r.activated.add(1)
  play(r)
  assert.ok(r.objectiveComplete)
  assert.ok(!r.exitOpen)
  r.x = 80
  play(r)
  r.x = 32
  play(r)
  assert.ok(r.objectiveComplete)
  assert.match(rules.mission!(r)[0], /水果/)
})

test('在刚点亮的符文上停留不会反复播放点亮音效', () => {
  const rules = circuits.puzzleRules({ relaySeconds: 1 })
  const r = new Run({ ...room, rules, mode: 'runes' })
  r.x = 128
  play(r, 245)
  assert.equal(r.events.filter((e) => e.type === 'key').length, 1)
  assert.equal(r.activated.size, 1)
})

test('后段的联动机关需要多次充能，不能靠连续踩亮所有开关跳过', () => {
  for (const entry of [chapters.keys[8], chapters.keys[10], chapters.keys[11], chapters.runes[11]]) {
    const r = new Run(entry.level)
    const c = circuits.circuitFor(r)!
    assert.equal(c.logic, 'toggle')
    assert.ok(c.consume && c.exitMask)
    assert.ok(c.locks!.filter(Boolean).length >= 4)
    r.activated.clear()
    r.custom.energy = 7
    assert.ok(!r.exitOpen)
  }
})

test('接力时提示保留十分位，不会把 2.4 秒承诺为 3 秒', () => {
  const r = new Run({ ...room, mode: 'runes', rules: circuits.puzzleRules({ relaySeconds: 2.4 }) })
  r.x = 128
  play(r)
  assert.match(r.level.rules!.mission!(r)[0], /2\.4/)
})

test('密室逆序取钥也从正确的钥匙续时，离开超时后只收回刚才那把', () => {
  const r = challenge({ relaySeconds: 0.4 })
  r.x = 288
  play(r, 96)
  assert.deepEqual([...r.activated], [1])
  r.x = 215
  play(r, 30)
  assert.deepEqual([...r.activated], [1])
  play(r, 40)
  assert.deepEqual([...r.activated], [])
  r.x = 128
  play(r)
  assert.equal(r.exitOpen, false)
})

test('实体门另一侧的钥匙、水果和终点不能从同一块地面隔墙触发', () => {
  const rules = circuits.puzzleRules({ gates: [{ x: 160, mask: 0 }] })
  const walk = (x: number) => {
    const r = new Run({
      ...room,
      rules,
      tokens: [{ x, y: 212 }],
      goal: { x: 163, y: 224 },
      fruitSpots: [{ x: 164, y: 212 }],
    })
    play(r, 190, 1)
    assert.equal(r.x, 149)
    return r
  }
  const gate = walk(80)
  assert.equal(gate.exitOpen, true)
  assert.equal(gate.status, 'playing')
  assert.equal(gate.collected.size, 0)
  const key = walk(164)
  assert.equal(key.activated.size, 0)
  assert.equal(key.exitOpen, false)
  key.x = 175
  play(key, 1)
  assert.equal(key.status, 'finished')
  assert.equal(key.collected.size, 1)
})

test('落地同一帧被实体门推出窄平台，不会使用碰撞前的旧脚下平台过关', () => {
  const r = new Run({
    ...room,
    platforms: [{ kind: 'island', x: 104, y: 144, width: 16 }],
    tokens: [],
    goal: { x: 120, y: 144 },
    start: { x: 127, y: 143.5 },
    rules: circuits.puzzleRules({ gates: [{ x: 116, mask: 0 }] }),
  })
  r.vx = -120
  r.vy = 100
  play(r, 1, -1)
  assert.equal(r.x, 127)
  assert.equal(r.status, 'playing')
  assert.equal(r.grounded, false)
})
