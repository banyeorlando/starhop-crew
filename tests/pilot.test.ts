import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Pilot } from '../src/game/pilot.ts'
import { tourTicks } from '../src/game/bay/tour.ts'
import { rooms } from '../src/game/bay/index.ts'

test('领航每段可跳转，时间、机关和进度随录像重建', () => {
  const p = new Pilot(['virtual', 'frog'])
  assert.equal(p.voyage.world.room.id, 'port')
  p.seekRoom('lamp')
  assert.equal(p.voyage.world.room.id, 'lamp')
  assert.ok(!p.voyage.world.save.flags.lamp)
  p.seekRoom('whale')
  const pos = p.index
  assert.ok(p.voyage.world.inBattle)
  assert.ok(p.voyage.world.save.flags.lamp && p.voyage.world.save.flags.bridge)
  p.paused = true
  for (let i = 0; i < 60; i++) p.advance()
  assert.equal(p.voyage.world.run.elapsed, 0)
  p.seek(-1)
  assert.equal(p.index, 0)
  p.seek(500)
  assert.equal(p.index, pos)
  assert.ok(p.paused)
  assert.ok(rooms.every((r) => p.voyage.world.save.visited.includes(r.id)))
  assert.equal(p.voyage.world.run.events.length, 0)
  p.paused = false
  while (!p.done) p.advance()
  assert.ok(p.voyage.world.won)
})

test('独立领航世界可逐帧重演，时间与完整路线一致，支持慢放和快放', () => {
  const p = new Pilot(['mask', 'pink'])
  p.changeSpeed()
  assert.equal(p.speed, 0.5)
  p.changeSpeed()
  assert.equal(p.speed, 2)
  p.changeSpeed()
  assert.equal(p.speed, 1)
  let n = 0
  while (!p.done && n < tourTicks + 2) {
    p.advance()
    n++
  }
  assert.equal(n, tourTicks)
  assert.ok(p.voyage.world.won)
  assert.equal(p.voyage.world.stats.fruit, p.voyage.world.stats.maxFruit)
})

test('6 份试炼示范均可停播、回到起点并真实触发双技能，金章不写入玩家进度', async () => {
  const { trials } = await import('../src/game/bay/index.ts')
  for (const trial of trials) {
    const p = new Pilot(trial.team, trial)
    const prompts = new Set<string>()
    while (!p.done) {
      p.advance()
      prompts.add(p.hint)
    }
    assert.ok(prompts.has('Q 换人') || prompts.has('C 回声'), trial.name)
    assert.ok(prompts.has('X 技能'), trial.name)
    assert.equal(p.voyage.world.trialMedal, 3, trial.name)
    p.paused = true
    p.seek(0)
    assert.ok(p.paused)
    assert.equal(p.voyage.world.trialCount, 0)
    assert.ok(!p.done)
  }
})

test('演示箭头跟随全收集路线，真实玩家按当前进度选择提示方向', () => {
  const p = new Pilot(['frog', 'pink'])
  assert.equal(p.voyage.world.route[1], 'garden')
  assert.ok(p.voyage.world.objective.includes('珊瑚苗圃'))
  p.seek(1)
  assert.equal(p.voyage.world.route[1], 'climb')
  p.seekRoom('lamp')
  assert.equal(p.voyage.world.route[1], 'nest')
})

test('巨鲸重演在对应的支援条件下演示，风暴版从红月战场开始并获得金章', () => {
  for (const battle of ['encore', 'storm'] as const) {
    const p = new Pilot(['frog', 'mask'], undefined, battle)
    const w = p.voyage.world
    assert.equal(p.total, 1)
    assert.equal(w.room.id, 'whale')
    assert.ok(w.rematch)
    assert.equal(w.stormMode, battle === 'storm')
    assert.equal(w.run.elapsed, 0)
    assert.equal(w.run.level.springs.length, battle === 'storm' ? 0 : 2)
    while (!p.done) p.advance()
    assert.ok(!w.inBattle)
    assert.equal(w.run.hearts, 3)
    assert.equal(w.save.stormMedal, battle === 'storm' ? 2 : 0)
  }
})
