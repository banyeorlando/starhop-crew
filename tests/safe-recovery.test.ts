import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels, routes } from '../src/game/levels.ts'
import { Race } from '../src/game/race.ts'
import { MAX_FRAMES, playRoute, TapeLibrary } from '../src/game/replay.ts'
import { Run } from '../src/game/run.ts'

const idle = { axis: 0, held: false, pressed: false }
const course = (name: string) => levels.findIndex((level) => level.name === name)

function atFrame(index: number, frames: number, library = new TapeLibrary()) {
  const race = new Race(index, false, 'frog', library)
  for (let i = 0; i < frames; i++) {
    race.tick(playRoute(routes[index], i))
    race.run.events.length = 0
  }
  return race
}

test('危险的固定落台回退到本局最近的安全输入前缀，按原路线仍能三星通关', () => {
  const cases = [
    ['群星决斗场', 212],
    ['星雨初临', 152],
    ['星雨初临', 288],
    ['青空羽王', 262],
    ['暮彩缆车', 380],
    ['猎夜哨阵', 462],
  ] as const
  for (const [name, frames] of cases) {
    const index = course(name)
    const library = new TapeLibrary()
    const current = atFrame(index, frames, library)
    const point = current.suspend()!
    assert.ok(point)
    for (let t = 0; t < 24; t++) current.run.tick(idle)
    assert.ok(current.run.hearts < point.hearts, name + ' 是真实的危险落点')
    const resumed = Race.recover(index, 'pink', library, point)!
    assert.ok(resumed && resumed.recoveredEarlier, name)
    assert.ok(resumed.length > 0 && resumed.length < frames)
    assert.equal(resumed.run.hearts, point.hearts)
    assert.equal(resumed.run.checkpoint, point.checkpoint)
    assert.ok(resumed.run.stableFloor)
    assert.equal(resumed.run.events.length, 0)
    assert.equal(library.read(index, false), undefined)
    const prefix = atFrame(index, resumed.length)
    assert.deepEqual(resumed.run, prefix.run)
    assert.deepEqual(resumed.suspend(), prefix.suspend())
    for (let i = 0; i < 24; i++) prefix.run.tick(idle)
    assert.equal(prefix.run.hearts, point.hearts)
    assert.equal(prefix.run.status, 'playing')
    if (name === '星雨初临') {
      assert.equal(resumed.run.collected.size, point.fruit)
      assert.ok(frames - resumed.length <= 2)
    }
    for (let t = resumed.length; t < routes[index].length * 8; t++) resumed.tick(playRoute(routes[index], t))
    assert.equal(resumed.run.stars, 3)
    assert.equal(library.read(index, false)?.inputs.length, resumed.length)
  }
})

test('安全存档点精确恢复，试跑不会修改最佳录像、影子、机关或触发结算', () => {
  const index = course('初晴水闸')
  const library = new TapeLibrary()
  const best = atFrame(index, routes[index].length * 8, library)
  const tape = library.read(index, false)!
  assert.equal(best.run.stars, 3)
  const race = new Race(index, false, 'mask', library)
  for (let i = 0; i < tape.inputs.length; i++) {
    race.tick(tape.inputs[i])
    race.run.events.length = 0
    if (race.run.stableFloor && race.run.activated.size && race.run.custom.energy) break
  }
  const point = race.suspend()!
  assert.ok(point)
  const recovered = Race.recover(index, 'mask', library, point)!
  assert.equal(recovered.recoveredEarlier, false)
  assert.deepEqual(recovered.run, race.run)
  assert.deepEqual(recovered.ghost, race.ghost)
  assert.deepEqual(recovered.suspend(), point)
  assert.equal(recovered.saved, false)
  assert.equal(library.read(index, false), tape)
  assert.equal(Race.recover(index, 'mask', library, { ...point, tape: tape.clip.tape }), undefined)
  assert.equal(library.read(index, false), tape)
})

test('第一跳就落在险处时可以回到起点，正常滑到下层的落台无需回退', () => {
  for (const [name, frames] of [
    ['霜幕追光', 136],
    ['天穹终焉', 180],
    ['幻鳞术士', 84],
  ] as const) {
    const i = course(name)
    const point = atFrame(i, frames).suspend()!
    const recovered = Race.recover(i, 'frog', new TapeLibrary(), point)!
    assert.ok(recovered.recoveredEarlier, name)
    assert.equal(recovered.length, 0)
    assert.deepEqual(recovered.run, new Run(levels[i]))
  }
  const i = course('双星共振')
  const live = atFrame(i, 358)
  const restored = Race.recover(i, 'frog', new TapeLibrary(), live.suspend())!
  assert.deepEqual(restored.run, live.run)
  assert.equal(restored.recoveredEarlier, false)
})

test('回退后保持存档旗、生命、已激活的符文和机关，影子与同一录像帧同步', () => {
  for (const [name, frames] of [
    ['船坞摆渡', 1982],
    ['雪花万向锁', 774],
    ['暮光风琴', 1420],
  ] as const) {
    const i = course(name)
    const library = new TapeLibrary()
    atFrame(i, routes[i].length * 8, library)
    const best = library.read(i, false)!
    const live = atFrame(i, frames, library)
    const restored = Race.recover(i, 'pink', library, live.suspend())!
    assert.ok(restored.recoveredEarlier)
    assert.equal(restored.run.checkpoint, live.run.checkpoint)
    assert.deepEqual(restored.run.activated, live.run.activated)
    assert.equal(restored.run.custom.energy, live.run.custom.energy)
    assert.deepEqual(restored.ghost, atFrame(i, restored.length, library).ghost)
    assert.equal(library.read(i, false), best)
  }
  const i = course('切线哨塔')
  const live = new Race(i, false, 'frog', new TapeLibrary())
  for (let t = 0; t < 2455; t++) live.tick(idle)
  const restored = Race.recover(i, 'frog', new TapeLibrary(), live.suspend())!
  assert.equal(live.run.hearts, 2)
  assert.equal(restored.run.hearts, 2)
  assert.ok(restored.recoveredEarlier)
  for (let t = 0; t < 24; t++) restored.run.tick(idle)
  assert.equal(restored.run.hearts, 2)
})

test('危险落点前只有五帧的短暂停靠也能找到，不多退一整段跳跃', () => {
  const index = course('青空羽王')
  const race = atFrame(index, 2458)
  const saved = Race.recover(index, 'frog', new TapeLibrary(), race.suspend())!
  assert.ok(saved.length >= 2305 && saved.length <= 2309)
  assert.deepEqual(saved.run.collected, race.run.collected)
  for (let t = 0; t < 24; t++) saved.run.tick(idle)
  assert.equal(saved.run.hearts, race.run.hearts)
})

test('恢复十分钟的录像只完整推演一次，安全检查有固定上限', () => {
  const library = new TapeLibrary()
  const tick = Run.prototype.tick
  // Walking 113 ticks from the starting point puts the player a single
  // input frame beyond where they can coast to a stop on the first ledge.
  for (const steps of [0, 113]) {
    const race = new Race(0, false, 'frog', library)
    for (let t = 0; t < MAX_FRAMES - steps; t++) race.tick(idle)
    for (let t = 0; t < steps; t++) race.tick({ ...idle, axis: 1 })
    const point = race.suspend()!
    assert.ok(point)
    let calls = 0
    Run.prototype.tick = function (...args) {
      calls++
      return tick.apply(this, args)
    }
    try {
      const recovered = Race.recover(0, 'frog', library, point)!
      if (!steps) assert.deepEqual(recovered.run, race.run)
      assert.equal(recovered.length, MAX_FRAMES - Number(!!steps))
      assert.equal(recovered.recoveredEarlier, !!steps)
      assert.ok(calls <= MAX_FRAMES + (steps ? 6000 : 1000))
    } finally {
      Run.prototype.tick = tick
    }
  }
})

test('没有深拷贝接口时仍能校验和接续原录像，损坏的数据继续拒绝', () => {
  const race = atFrame(0, 12)
  const point = race.suspend()!
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'structuredClone')!
  try {
    Reflect.deleteProperty(globalThis, 'structuredClone')
    const library = new TapeLibrary()
    assert.deepEqual(Race.recover(0, 'frog', library, point)?.run, race.run)
    assert.equal(Race.recover(0, 'frog', library, { ...point, hearts: 0 }), undefined)
  } finally {
    Object.defineProperty(globalThis, 'structuredClone', descriptor)
  }
})
