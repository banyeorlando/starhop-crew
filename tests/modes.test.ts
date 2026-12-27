import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as map from '../src/game/levels.ts'
import * as player from '../src/game/profile.ts'
import { classic } from '../src/game/classic.ts'
import { Run } from '../src/game/run.ts'
import { Guide } from '../src/game/guide.ts'

test('每种模式各有三页共三十六关，七组编号独立，下一关不会串到别的模式', () => {
  assert.equal(map.levels.length, 252)
  assert.equal(new Set(map.levels.map((l) => l.name)).size, 252)
  assert.equal(new Set(map.stageIds).size, 252)
  for (const mode of map.modes) {
    const group = map.byMode[mode]
    assert.equal(group.length, 36)
    for (const [rank, i] of group.entries()) {
      assert.equal(map.rank(i), rank)
      assert.equal(map.numberInMode(i), String(rank + 1).padStart(2, '0'))
      if (rank < 12) assert.equal(i, map.modes.indexOf(mode) * 12 + rank)
      assert.equal(map.next(i), group[rank + 1])
      assert.equal(map.levels[i].mode, mode)
    }
    assert.ok(map.levels[group[11]].rules, mode)
  }
})

test('十五关存档按关卡来源迁移，不会把成绩给同位置的新关', () => {
  const data = player.readSave(
    JSON.stringify({
      hero: 'mask',
      muted: true,
      records: classic.map((_, i) => ({ stars: (i % 3) + 1, time: 24 + i })),
    }),
  )
  assert.equal(data.records.length, 252)
  for (const [i, l] of classic.entries()) {
    const index = map.levels.findIndex((x) => x.name === l.name)
    assert.equal(data.records[index].stars, (i % 3) + 1)
    assert.equal(data.records[index].time, 24 + i)
  }
  assert.equal(data.records.filter((s) => s.stars).length, 15)
  assert.equal(data.hero, 'mask')
  assert.ok(data.muted)
})

test('不同模式的进度分别记忆，最后一关结束后留在本模式', () => {
  assert.ok(map.byMode)
  const profile = player.readSave(null)
  const a = map.byMode.arena,
    b = map.byMode.trail
  player.record(profile, a[1], 3, 26, true)
  player.record(profile, b[0], 2, 17)
  const saved = player.readSave(JSON.stringify(profile))
  assert.equal(saved.active, 'trail')
  assert.equal(player.resume(saved, 'arena'), a[2])
  assert.equal(player.resume(saved, 'trail'), b[1])
  player.record(saved, b.at(-1)!, 3, 23)
  assert.equal(map.levels[player.resume(saved, 'trail')].mode, 'trail')
  assert.equal(saved.records[a[1]].crown, 26)
  assert.equal(saved.records[b[0]].crown, 0)
})

test('挑战模式要求一次生命、收齐水果与限时，普通模式仍可直接过关', () => {
  const base = map.levels[0]
  const level = { ...base, start: base.goal }
  const normal = new Run(level),
    trial = new Run(level, 5)
  assert.equal(trial.hearts, 1)
  const idle = { axis: 0, held: false, pressed: false }
  normal.tick(idle)
  trial.tick(idle)
  assert.equal(normal.status, 'finished')
  assert.equal(trial.status, 'playing')
  for (let i = 0; i < 601; i++) trial.tick(idle)
  assert.equal(trial.status, 'lost')
  assert.equal(trial.timedOut, true)
})

test('所有星冠目标均可无伤全收集达成，离开演示不写星冠', () => {
  assert.ok(map.timeLimit)
  for (const [index, level] of map.levels.entries()) {
    const guide = new Guide(index, new Run(level, map.timeLimit(index)), 'pause')
    assert.equal(guide.run.limit, map.timeLimit(index))
    while (!guide.done) guide.advance()
    const r = guide.run
    assert.equal(r.status, 'finished', level.name)
    assert.ok(r.grounded, level.name)
    assert.equal(r.y, level.goal.y, level.name)
    assert.equal(r.collected.size, level.fruitSpots.length, level.name)
    assert.ok(r.elapsed < r.limit && r.hearts === 1 && r.stars === 3, level.name)
  }
})

test('每种模式独立解锁尾迹，未获得的外观不会从坏存档中启用', () => {
  const p = player.readSave(null)
  const [a, b] = map.byMode.keys
  player.record(p, a, 3, 18)
  assert.equal(player.earned(p, 'keys'), false)
  player.record(p, b, 3, 21)
  assert.ok(player.earned(p, 'keys'))
  assert.ok(!player.earned(p, 'tower'))
  p.dust = 'keys'
  assert.equal(player.readSave(JSON.stringify(p)).dust, 'keys')
  p.dust = 'tower'
  assert.equal(player.readSave(JSON.stringify(p)).dust, undefined)
})

test('所有关卡的终点在实际支撑面上，从正下方不能触发结算', () => {
  for (const level of map.levels) {
    const goal = level.goal
    assert.ok(
      level.platforms.some(
        (p) =>
          p.x <= goal.x &&
          goal.x <= p.x + p.width &&
          p.y === goal.y &&
          (p.kind === 'ground' || p.kind === 'island'),
      ),
      level.name,
    )
    const run = new Run({
      ...level,
      start: { x: goal.x, y: goal.y + 38 },
      tokens: [],
      duration: 0,
      hazards: [],
      enemies: [],
      rules: undefined,
      springs: [],
    })
    run.vy = -100
    for (let i = 0; i < 8; i++) run.tick({ axis: 0, pressed: false, held: false })
    assert.notEqual(run.status, 'finished', level.name)
  }
})
