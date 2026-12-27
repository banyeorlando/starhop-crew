import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Run } from '../src/game/run.ts'
import { classic } from '../src/game/classic.ts'
import * as content from '../src/game/courses/showdowns.ts'
import * as hazards from '../src/game/courses/showdownPatterns.ts'

const rest = { axis: 0, pressed: false, held: false }

test('两个模式各 12 关，经典成绩只对应一次，名称与布局各不相同', () => {
  assert.ok(content.bosses && content.survival)
  for (const [list, mode, source] of [
    [content.bosses, 'boss', 14],
    [content.survival, 'survive', 8],
  ] as const) {
    assert.equal(list.length, 12)
    assert.ok(list.every(({ level }) => level.mode === mode && level.tip.length <= 22))
    assert.equal(list.filter((e) => e.legacy === source).length, 1)
    assert.equal(list.find((e) => e.legacy === source)?.level, classic[source])
    assert.equal(new Set(list.map((e) => e.level.name)).size, 12)
    assert.equal(new Set(list.map((e) => JSON.stringify(e.level.platforms))).size, 12)
  }
})

test('新首领拥有多段生命、保护期和明确的攻击窗口，允许有效踩击', () => {
  assert.ok(content.bosses)
  const entries = content.bosses.filter((e) => e.legacy === undefined)
  assert.ok(new Set(entries.flatMap((e) => e.level.enemies.map((b) => b.kind))).size >= 10)
  for (const { level } of entries) {
    const r = new Run(level)
    assert.equal(r.exitOpen, false)
    for (const leader of r.enemies) {
      assert.ok(leader.spawn.champion)
      assert.ok(leader.hp >= 3)
      assert.ok(leader.spawn.champion.scale > 1)
      let guards = 0,
        openings = 0,
        warned = false
      for (let i = 0; i < 480; i++) {
        leader.update(i / 60)
        assert.ok(leader.x > 0 && leader.x < 384 && leader.y <= 224 && leader.top > 24, level.name)
        if (leader.warning) warned = true
        if (leader.guarded) {
          guards++
          assert.equal(leader.stomp(i / 60), false)
        } else if (!leader.intangible) openings++
      }
      assert.ok(guards > 18 && openings > 60 && warned, level.name)
      const before = leader.hp
      for (let i = 480; i < 1000; i++) {
        leader.update(i / 60)
        if (leader.stomp(i / 60)) {
          assert.equal(leader.stomp(i / 60 + 0.1), false)
          break
        }
      }
      assert.equal(leader.hp, before - 1)
    }
  }
})

test('生存会主动追击玩家，时间结束后取消新增危险区', () => {
  assert.ok(content.survival)
  for (const { level } of content.survival) {
    const r = new Run(level)
    assert.equal(r.exitOpen, false)
    for (let i = 0; i < level.duration * 120; i++) r.tick(rest)
    assert.ok(r.hearts < 3, level.name)
    const finished = new Run(level)
    finished.elapsed = level.duration
    finished.tick(rest)
    assert.ok(finished.exitOpen)
    assert.equal(hazards.zones(finished).length, 0)
  }
})
test('警戒态没有伤害，激活后的像素范围与判定一致', () => {
  assert.equal(typeof hazards.hitsZone, 'function')
  const edge = { kind: 'beam' as const, x: 100, y: 0, w: 24, h: 224, charge: 0.75 }
  assert.ok(!hazards.hitsZone(edge, 112, 160))
  assert.ok(hazards.hitsZone({ ...edge, charge: 1 }, 112, 160))
  assert.ok(!hazards.hitsZone({ ...edge, charge: 1 }, 160, 160))
})
test('关卡再开始不会沿用瞄准位置，清空门前的危险区', () => {
  assert.ok(content.bosses)
  for (const { level } of content.bosses) {
    const r = new Run(level)
    for (let n = 0; n < 90; n++) r.tick(rest)
    for (const enemy of r.enemies) enemy.hp = 0
    assert.equal(r.exitOpen, true)
    assert.equal(hazards.zones(r).length, 0)
    const clean = new Run(level)
    assert.equal(clean.elapsed, 0)
    assert.equal(clean.hearts, 3)
    assert.equal(clean.exitOpen, false)
  }
})
test('全部生存与首领关的示范按实机输入通关，保证全收集不掉血', () => {
  assert.ok(content.bosses && content.survival)
  for (const { level, route } of [...content.bosses, ...content.survival]) {
    const r = new Run(level)
    assert.match(route, /^[lirRLI><^d]+$/, level.name)
    for (const key of route) {
      for (let n = 0; n < 8; n++)
        r.tick({
          axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
          held: 'RLI><^'.includes(key),
          pressed: n === 0 && 'RLI'.includes(key),
          drop: n === 0 && key === 'd',
        })
    }
    assert.equal(r.status, 'finished', level.name)
    assert.equal(r.stars, 3, level.name)
    assert.equal(r.hearts, 3, level.name)
    assert.equal(r.collected.size, level.fruitSpots.length, level.name)
  }
})

test('星冠只剩水果时不再结算伤害，倒计时不会变为负数', () => {
  for (const { level } of content.survival.slice(1)) {
    const r = new Run(level, level.duration + 8)
    r.elapsed = level.duration + 2
    r.tick(rest)
    assert.equal(r.objectiveComplete, true)
    assert.equal(r.exitOpen, false)
    assert.equal(hazards.zones(r).length, 0)
    const hint = level.rules!.mission!(r)
    assert.match(hint[0], /水果/)
  }
})

test('24 条三星路线在单心星冠中同样可用', () => {
  for (const { level, route } of [...content.bosses, ...content.survival]) {
    const r = new Run(level, Math.ceil(route.length / 15) + 1)
    for (const key of route)
      for (let n = 0; n < 8; n++)
        r.tick({
          axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
          held: 'RLI><^'.includes(key),
          pressed: n === 0 && 'RLI'.includes(key),
          drop: n === 0 && key === 'd',
        })
    assert.equal(r.status, 'finished', level.name)
    assert.equal(r.stars, 3, level.name)
    assert.equal(r.hearts, 1)
  }
})

test('末三场的首领在一次破盾窗口内最多只能被踩一次', () => {
  for (const { level } of content.bosses.slice(-3)) {
    const r = new Run(level)
    for (const leader of r.enemies) {
      let guarded = false,
        struck = false
      for (let i = 0; i < 900; i++) {
        const t = i / 60
        leader.update(t)
        if (leader.guarded) guarded = true
        if (!guarded || leader.guarded) continue
        assert.ok(leader.stomp(t))
        leader.update(t + 1.14)
        assert.ok(leader.warning, level.name)
        assert.equal(leader.stomp(t + 1.14), false, level.name)
        leader.update(t + 1.42)
        assert.ok(leader.guarded, level.name)
        struck = true
        break
      }
      assert.ok(struck)
    }
  }
})

test('首领在一整轮动作结束时不会瞬间跳到别处', () => {
  for (const { level } of content.bosses.slice(1)) {
    for (const e of new Run(level).enemies) {
      for (let step = 1; step <= 1300; step++) {
        const x = e.x,
          y = e.y
        e.update(step / 120)
        assert.ok(Math.hypot(e.x - x, e.y - y) < 4, level.name + ' 第 ' + step + ' 帧')
      }
    }
  }
})

test('移动冰幕升起前，给从对侧墙边赶来的玩家留足时间', () => {
  const wave = hazards.pulse('corridor', 4.64, 0, 121)
  const r = new Run({ ...content.survival[1].level, rules: hazards.encounter(wave) })
  r.elapsed = 1.55
  assert.ok(hazards.zones(r).every((z) => z.charge < 1))
  r.elapsed = 1.9
  assert.equal(hazards.zones(r).length, 2)
  assert.ok(hazards.zones(r).every((z) => z.charge === 1))
})
