import { GATE_HALF } from '../src/game/courses/puzzleRules.ts'
import { blank, compile } from '../src/workshop/board.ts'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run, PLAYER_HALF, terminalRadius, FLAG_HEIGHT, FLAG_RADIUS } from '../src/game/run.ts'
import { levels } from '../src/game/levels.ts'
import * as overlay from '../src/workshop/overlay.ts'
import { starter } from '../src/workshop/edit.ts'
import { Session } from '../src/workshop/session.ts'

test('编辑器终点线与全部关卡的真实脚底触发点一致，不向台下延伸', () => {
  assert.equal(typeof overlay.contactZones, 'function')
  for (const l of levels) {
    const run = new Run(l)
    const zones = overlay.contactZones(run)
    const end = zones.find((z) => z.type === 'goal')
    assert.ok(end, l.name)
    const r = terminalRadius(l)
    assert.equal(end.y, l.goal.y)
    assert.equal(end.x, l.goal.x - r)
    assert.equal(end.h, 0)
    assert.equal(end.w, r * 2)
    if (l.flag) {
      const area = zones.find((z) => z.type === 'flag')!
      assert.equal(area.y + area.h, l.flag.y)
      assert.equal(area.h, FLAG_HEIGHT)
      assert.equal(area.x, l.flag.x - FLAG_RADIUS)
    }
  }
})

test('移动平台和圆锯实时随物理帧移动，收走的水果与已经失效的终点不会误标', () => {
  assert.equal(typeof overlay.contactZones, 'function')
  const l = levels.find(
    (l) => l.hazards.some((h) => h.kind === 'saw' && h.travel) && l.platforms.some((p) => p.kind === 'lift'),
  )!
  const r = new Run(l)
  const before = overlay.contactZones(r)
  const count = (type: string) => before.filter((z) => z.type === type).length
  r.elapsed = 0.65
  r.platforms.find((p) => p.kind === 'lift')!.x += 20
  r.collected.add(0)
  for (const p of r.platforms) p.y += 2
  const after = overlay.contactZones(r)
  assert.equal(after.filter((z) => z.type === 'fruit').length, count('fruit') - 1)
  assert.notDeepEqual(
    before.filter((z) => z.type === 'saw'),
    after.filter((z) => z.type === 'saw'),
  )
  assert.notDeepEqual(
    before.filter((z) => z.type === 'floor'),
    after.filter((z) => z.type === 'floor'),
  )
  assert.equal(
    after.some((z) => z.type === 'goal'),
    false,
  )
})

test('试玩保留每次实际受伤的位置与时刻，回放不计入失误', () => {
  const s = new Session(starter(), false)
  for (let i = 0; i < 1100; i++) s.tick({ axis: 1, held: false, pressed: false })
  assert.equal(s.incidents?.length, 3)
  assert.ok(s.incidents[0].time < s.incidents[1].time)
  assert.ok(s.incidents.every((p) => p.y > 270))
  const movie = new Session(starter(), true)
  for (let i = 0; i < 1100; i++) movie.tick({ axis: 0, held: false, pressed: false })
  assert.deepEqual(movie.incidents, [])
})

test('单格浮台靠边奖杯的黄线取真实脚底开区间，与逐点物理验证一致', () => {
  const level = compile(blank())
  level.platforms.push({ kind: 'island', x: 240, y: 144, width: 16 })
  for (const target of [240, 248, 256]) {
    level.goal = { x: target, y: 144 }
    const lines = overlay.contactZones(new Run(level)).filter((z) => z.type === 'goal')
    assert.ok(lines.length > 0)
    for (const x of [...Array.from({ length: 65 }, (_, i) => 215 + i), 233.0001, 262.9999]) {
      const run = new Run({ ...level, start: { x, y: 144 } })
      run.tick({ axis: 0, held: false, pressed: false })
      const lit = lines.some((z) => x >= z.x && x <= z.x + z.w)
      assert.equal(lit, run.status === 'finished', '终点 ' + target + ' · 角色 ' + x)
    }
  }
})

test('重叠或拼接的同高平台按实际承托顺序裁切，移动台离开后收回多余黄线', () => {
  const level = compile(blank())
  level.goal = { x: 248, y: 144 }
  level.platforms.push(
    { kind: 'island', x: 240, y: 144, width: 16 },
    { kind: 'island', x: 256, y: 144, width: 48 },
  )
  for (const platforms of [level.platforms, [...level.platforms].reverse()]) {
    const lines = overlay.contactZones(new Run({ ...level, platforms })).filter((z) => z.type === 'goal')
    for (let x = 220; x < 280; x++) {
      const r = new Run({ ...level, platforms, start: { x, y: 144 } })
      r.tick({ axis: 0, held: false, pressed: false })
      assert.equal(
        lines.some((z) => x >= z.x && x <= z.x + z.w),
        r.status === 'finished',
        '拼接位置 ' + x,
      )
    }
  }
  level.platforms[2] = { kind: 'lift', x: 240, y: 144, width: 64, travel: 20 }
  const run = new Run(level)
  const right = () => {
    const line = overlay.contactZones(run).find((z) => z.type === 'goal')!
    return line.x + line.w
  }
  assert.equal(right(), 268)
  run.platforms[2].x = 260
  assert.equal(right(), 260 - PLAYER_HALF)
})

test('左、右或正中永久隔断必须按墙体半宽裁切开门侧，普通电门开启后可穿过', () => {
  for (const dx of [-8, -1, 0, 1, 8]) {
    const board = blank()
    board.mode = 'keys'
    const goal = board.pieces.find((p) => p.type === 'goal')!
    const x = goal.x + dx
    board.pieces.push({ type: 'gate', x, y: 224, mask: 0 })
    const level = compile(board)
    const regions = overlay.contactZones(new Run(level)).filter((z) => z.type === 'goal')
    assert.equal(regions.length, dx === 0 ? 0 : 1)
    if (dx < 0) assert.equal(regions[0].x, x + GATE_HALF)
    if (dx > 0) assert.equal(regions[0].x + regions[0].w, x - GATE_HALF)
    for (let at = x - 28; at <= x + 28; at++) {
      const r = new Run({ ...level, start: { x: at, y: 224 } })
      r.tick({ axis: 0, held: false, pressed: false })
      assert.equal(
        regions.some((z) => r.x >= z.x && r.x <= z.x + z.w),
        r.status === 'finished',
        '隔断 ' + x + ' · 角色 ' + r.x,
      )
    }
  }
  const b = blank()
  b.mode = 'keys'
  b.pieces.push({ type: 'gate', x: 428, y: 224, mask: 1 }, { type: 'token', x: 96, y: 208, mask: 0 })
  const run = new Run(compile(b))
  const zone = () => overlay.contactZones(run).find((x) => x.type === 'goal')!
  assert.equal(zone().x, 428 + GATE_HALF)
  run.activated.add(0)
  assert.equal(zone().x, run.level.goal.x - terminalRadius(run.level))
})

test('墙体两侧的旗帜、钥匙、水果和弹簧同样裁切，黄线不越过地图边缘', () => {
  const b = blank()
  b.mode = 'keys'
  b.pieces.push(
    { type: 'gate', x: 144, y: 224, mask: 0 },
    { type: 'fruit', x: 145, y: 208 },
    { type: 'flag', x: 145, y: 224 },
    { type: 'token', x: 145, y: 208, mask: 0 },
    { type: 'spring', x: 145, y: 224 },
  )
  const zones = overlay.contactZones(new Run(compile(b)))
  for (const kind of ['fruit', 'flag', 'token', 'spring']) {
    const item = zones.find((z) => z.type === kind)!
    assert.equal(item.x, 144 + GATE_HALF)
  }
  const trail = compile(blank())
  trail.goal.x = 0
  assert.equal(overlay.contactZones(new Run(trail)).find((z) => z.type === 'goal')!.x, PLAYER_HALF)
})
