import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import { levels, ground, at, island, lift } from '../src/game/levels.ts'
import { Crew, readTeam, ECHO_STEPS, RelayPad } from '../src/game/crew.ts'
import type { BayFrame } from '../src/game/bay/types.ts'

const input = { axis: 0, pressed: false, held: false }
const base = {
  ...levels[12],
  width: 448,
  start: at(3, 14),
  goal: at(25, 14),
  platforms: [ground(0, 14, 28)],
  tokens: [],
  springs: [],
  hazards: [],
  enemies: [],
  fruitSpots: [],
  rules: undefined,
}
const tick = (c: Crew, r: Run, buttons: Parameters<Crew['move']>[2] = {}, axis = 0) => {
  const frame: BayFrame = {}
  c.move(r, { ...input, axis }, buttons, frame, [])
  return frame
}

test('接力只可选择不同两人，换人不重置弹跳和脚下平台', () => {
  assert.deepEqual(readTeam('["frog","frog"]', 'mask'), ['mask', 'frog'])
  assert.deepEqual(readTeam('bad', 'frog'), ['frog', 'pink'])
  assert.deepEqual(readTeam('["pink","virtual"]', 'frog'), ['pink', 'virtual'])
  const r = new Run(base)
  const c = new Crew(['frog', 'mask'])
  c.move(r, { ...input, pressed: true, held: true }, {}, {}, [])
  const vy = r.vy
  tick(c, r, { swap: true })
  assert.equal(c.actor, 'mask')
  assert.ok(r.vy > vy && r.vy < 0)
  assert.ok(!r.grounded)
  c.move(r, { ...input, pressed: true, held: true }, {}, {}, [])
  assert.ok(r.flipTime)
})

test('忍者蛙在锚点下方牵引飞跃，贴墙可反向蹬跳', () => {
  const r = new Run(base)
  const c = new Crew(['frog', 'pink'])
  c.move(r, input, { trigger: true }, {}, [at(8, 7)])
  assert.ok(c.hook)
  for (let i = 0; i < 40; i++) tick(c, r)
  assert.ok(r.x > 106 && r.y < 124)
  assert.ok(!c.hook)
  const w = new Run({ ...base, start: at(1, 14) })
  const t = new Crew(['frog', 'pink'])
  tick(t, w, { trigger: true })
  assert.ok(w.vy < 0 && w.vx > 0)
})

test('粉红侠的弹垫可交给同伴，滑翔时限制下坠速度', () => {
  const c = new Crew(['pink', 'virtual'])
  const r = new Run(base)
  tick(c, r, { trigger: true })
  assert.ok(r.vy < -400 && c.pad)
  tick(c, r, { swap: true })
  for (let i = 0; i < 140 && c.pad; i++) tick(c, r)
  assert.equal(c.actor, 'virtual')
  assert.ok(!c.pad && r.vy < -400)
  tick(c, r, { swap: true })
  for (let i = 0; i < 92; i++) tick(c, r, { skill: true })
  assert.ok(r.vy > 0 && r.vy < 100 && !r.grounded)
})

test('蓝星人冲刺有距离、碰撞标记和冷却，切换不能无限冲刺', () => {
  const c = new Crew(['virtual', 'mask'])
  const r = new Run(base)
  assert.ok(tick(c, r, { trigger: true }, 1).dash)
  for (let i = 0; i < 30; i++) tick(c, r)
  assert.ok(r.x > 100 && r.x < 160)
  assert.ok(!tick(c, r, { trigger: true }).dash)
  tick(c, r, { swap: true })
  tick(c, r, { swap: true })
  assert.ok(!tick(c, r, { trigger: true }).dash)
  for (let i = 0; i < 130; i++) tick(c, r)
  assert.ok(tick(c, r, { trigger: true }, -1).dash)
})

test('面具客俯冲贯穿下落阶段，只有撞击这一帧也能打碎脚下岩石', () => {
  const c = new Crew(['mask', 'pink'])
  const r = new Run(base)
  c.move(r, { ...input, pressed: true, held: true }, {}, {}, [])
  for (let i = 0; i < 16; i++) tick(c, r)
  assert.ok(tick(c, r, { trigger: true }).slam && r.vy > 400)
  let landed = false
  for (let i = 0; i < 22; i++) {
    const active = tick(c, r).slam
    if (r.grounded) {
      assert.ok(active)
      landed = true
      break
    }
  }
  assert.ok(landed)
  assert.ok(!tick(c, r).slam)
  for (let i = 0; i < 110; i++) tick(c, r)
  assert.ok(tick(c, r, { trigger: true }).slam)
})

test('回声让原角色留在踏板，操作者返回起点，物品与时间只前进一次', () => {
  const c = new Crew(['frog', 'pink'])
  const r = new Run({ ...base, fruitSpots: [at(5, 13.5)] })
  const origin = r.x
  tick(c, r, { echo: true })
  for (let i = 0; i < 65; i++) tick(c, r, {}, 1)
  for (let i = 0; i < 14; i++) tick(c, r)
  const end = r.x
  assert.equal(r.collected.size, 1)
  tick(c, r, { echo: true })
  assert.ok(r.grounded && Math.abs(r.x - origin) < 1)
  assert.equal(c.actor, 'pink')
  assert.equal(c.echo?.actor, 'frog')
  for (let i = 0; i < 125; i++) tick(c, r)
  assert.ok(c.echo?.grounded)
  assert.ok(Math.abs(c.echo.x - end) < 1)
  assert.equal(r.collected.size, 1)
  assert.ok(r.elapsed > 1.5)
  tick(c, r, { echo: true })
  assert.equal(c.echo, undefined)
  assert.equal(c.recording, true)
  for (let i = 0; i < ECHO_STEPS; i++) tick(c, r)
  assert.equal(c.recording, false)
  assert.ok(c.echo)
  c.clear()
  assert.equal(c.echo, undefined)
  assert.equal(c.actor, 'frog')
})

test('回声不能从移动平台或空中启动，受伤打断录制', () => {
  const c = new Crew(['virtual', 'mask'])
  const r = new Run({ ...base, start: at(3, 10), platforms: [lift(3, 10, 2), island(8, 7, 4), ...base.platforms] })
  tick(c, r, { echo: true })
  assert.equal(c.recording, false)
  c.move(r, { ...input, pressed: true, held: true }, {}, {}, [])
  tick(c, r, { echo: true })
  assert.equal(c.recording, false)
  const fixed = new Run(base)
  tick(c, fixed, { echo: true })
  assert.equal(c.recording, true)
  fixed.status = 'hurt'
  tick(c, fixed)
  assert.ok(!c.echo && !c.recording)
})

test('接力触控与键盘同按只触发边沿一次，失焦会清空', () => {
  const p = new RelayPad()
  p.press('a', 'skill')
  p.press('a', 'skill')
  p.press('b', 'skill')
  p.press('c', 'echo')
  p.release('c')
  const sample = p.sample()
  assert.ok(sample.skill && sample.trigger && sample.echo)
  p.release('a')
  assert.ok(p.sample().skill && !p.sample().trigger)
  p.clear()
  assert.ok(!p.sample().skill && !p.sample().echo)
})

test('影子带有完整角色朝向和动作，游玩时主角与回声动画各自更新', async () => {
  const { shadow } = await import('../src/game/crew.ts')
  const { poseName } = await import('../src/art/relay.ts')
  const r = new Run(base)
  assert.deepEqual(poseName(shadow(r, 'frog')), ['hero/frog/idle', true])
  r.tick({ ...input, axis: -1, pressed: true, held: true })
  const pose = shadow(r, 'mask')
  assert.equal(pose.direction, -1)
  assert.deepEqual(poseName(pose), ['hero/mask/jump', false])
  r.tick({ ...input, pressed: true, held: true })
  assert.deepEqual(poseName(shadow(r, 'mask')), ['hero/mask/double-jump', true])
})

test('飞舌被阻挡时速度有上限，牵引末帧不会瞬移穿过电闸', () => {
  const r = new Run({
    ...base,
    rules: {
      exitOpen: () => false,
      contact: (run) => {
        if (Math.abs(run.x - 112) < 15) {
          run.x = 97
          run.vx = 0
        }
        return false
      },
    },
  })
  const c = new Crew(['frog', 'mask'])
  for (let i = 0; i < 60; i++) {
    const x = r.x
    c.move(r, input, { trigger: i === 0 }, {}, [{ x: 176, y: 176 }])
    assert.ok(Math.abs(r.x - x) <= 4.001)
    assert.ok(r.x <= 97)
  }
})

test('六组搭档的奖励有六种不同的像素图案', async () => {
  const { trials } = await import('../src/game/bay/index.ts')
  const { trailStamp } = await import('../src/art/relay.ts')
  const shapes = new Set<string>()
  for (const t of trials) {
    const pattern = trailStamp(t.id)
    assert.ok(pattern && pattern.length > 3)
    shapes.add(pattern.join(''))
  }
  assert.equal(shapes.size, trials.length)
})
