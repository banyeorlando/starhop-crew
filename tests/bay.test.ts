import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BayWorld, readBay, rooms } from '../src/game/bay/index.ts'

test('远征从港口开始，每个房间都有可折返的路径', () => {
  const w = new BayWorld(readBay(null))
  assert.equal(w.room.id, 'port')
  assert.equal(rooms.length, 20)
  assert.equal(new Set(rooms.map((room) => room.id)).size, rooms.length)
  for (const room of rooms) {
    for (const door of room.doors) {
      const neighbor = rooms.find((r) => r.id === door.to)
      assert.ok(
        neighbor?.doors.some((d) => d.to === room.id),
        room.name,
      )
    }
  }
})

test('地图布局无重叠，所有互动点有固定着脚点，区域风格和关键机制齐全', () => {
  assert.equal(new Set(rooms.map((r) => [r.col, r.row].join())).size, 20)
  assert.equal(new Set(rooms.map((r) => r.biome)).size, 5)
  const features = rooms.flatMap((r) => r.items.map((x) => x.kind))
  assert.ok(features.filter((k) => k === 'echo').length >= 2)
  for (const kind of ['anchor', 'electric', 'rock', 'crew', 'chest', 'bell', 'lamp', 'engine', 'drained'] as const)
    assert.ok(features.includes(kind))
  for (const room of rooms) {
    const { level, name } = room
    const fixtures = [level.start, ...room.doors, ...room.items.filter((i) => i.kind !== 'anchor')]
    for (const point of fixtures) {
      assert.ok(
        level.platforms.some(
          (p) =>
            (p.kind === 'ground' || p.kind === 'island') &&
            point.y === p.y &&
            point.x >= p.x + 12 &&
            point.x <= p.x + p.width - 12,
        ),
        [name, point.x, point.y].join(' '),
      )
    }
    for (const a of fixtures.slice(1))
      for (const b of fixtures.slice(1)) {
        if (a !== b && a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= 40, name)
      }
  }
})

const idle = { axis: 0, pressed: false, held: false }
const visit = (id: string) => {
  const save = readBay(null)
  save.visited = rooms.map((r) => r.id)
  save.room = id
  return new BayWorld(save)
}

function stepOn(w: BayWorld, p: { x: number; y: number }) {
  assert.ok(w.run.recall(p))
  w.tick(idle)
  assert.ok(w.run.grounded)
}

test('损坏存档不产生未知房间、越界水果或空降结局', () => {
  const bad = readBay(
    JSON.stringify({
      room: 'constructor',
      visited: ['garden', 'garden', null],
      crew: ['garden'],
      chests: ['garden', 'garden', 'bogus'],
      fruits: { garden: [-1, 2, 2, 999, '4'], bogus: [1] },
      flags: { won: true, engine: 1 },
      broken: 22,
    }),
  )
  assert.deepEqual(bad.visited, ['port', 'garden'])
  assert.deepEqual(bad.chests, ['garden'])
  assert.deepEqual(bad.crew, [])
  assert.deepEqual(bad.fruits, { garden: [2] })
  assert.equal(bad.room, 'port')
  assert.equal(bad.flags.won, false)
  assert.deepEqual(readBay('oops'), readBay(null))
  assert.equal(new BayWorld(bad).canTravel('wharf'), false)
})

test('只有站在门前主动互动才能切换房间；切换、回港、续玩保留收集', () => {
  const w = new BayWorld()
  const first = w.run
  for (let i = 0; i < 320; i++) w.tick({ ...idle, axis: 1 })
  assert.equal(w.room.id, 'port')
  const door = w.room.doors.find((d) => d.to === 'wharf')!
  stepOn(w, door)
  w.tick(idle, { interact: true })
  assert.equal(w.room.id, 'wharf')
  assert.notEqual(first, w.run)
  assert.deepEqual([w.run.x, w.run.y], [32, 224])
  assert.equal(w.canTravel('port'), true)
  assert.equal(w.travel('whale'), false)
  const saved = readBay(JSON.stringify(w.save))
  assert.deepEqual(saved, w.save)
  const next = new BayWorld(saved)
  assert.equal(next.room.id, 'wharf')
  assert.ok(next.travel('port'))
  assert.equal(next.stats.rooms, 2)
})

test('回声板不能由真人单独解开，同时落脚后解锁永久保留', () => {
  for (const id of ['garden', 'choir', 'prism']) {
    const w = visit(id)
    w.save.flags.drained = true
    const left = w.room.items.find((it) => it.kind === 'echo')!
    const right = w.room.items.find((it) => it.kind === 'pad')!
    const seal = [...w.room.doors, ...w.room.items].find((d) => d.lock === 'echo')!
    stepOn(w, left)
    assert.equal(w.active(left), false)
    stepOn(w, right)
    w.tick(idle, { echo: { ...left, grounded: false } })
    assert.ok(w.locked(seal))
    w.tick(idle, { echo: { ...left, grounded: true } })
    assert.ok(!w.locked(seal))
    assert.ok(w.active(left))
    w.retry()
    assert.ok(!w.locked(seal))
  }
})

test('三色水闸按序接通，水位与下层道路联动', () => {
  const w = visit('gate')
  const switches = w.room.items.filter((i) => i.kind === 'switch')
  const sluice = w.room.items.find((i) => i.kind === 'drained')!
  const down = w.room.doors.find((d) => d.to === 'prism')!
  const use = (p: typeof sluice) => {
    stepOn(w, p)
    w.tick(idle, { interact: true })
  }
  const high = w.waterY
  use(switches[2])
  use(sluice)
  assert.ok(!w.save.flags.drained && w.locked(down))
  for (const target of switches) use(target)
  assert.ok(w.locked(down))
  use(sluice)
  assert.ok(w.save.flags.drained && !w.locked(down))
  for (let i = 0; i < 300; i++) w.tick(idle)
  assert.ok(w.waterY > high + 24)
  assert.ok(w.revision > 1)
})

test('首领需要三项任务；重新登岛可在已到过的安全区之间移动', () => {
  const w = visit('eye')
  const door = w.room.doors.find((d) => d.to === 'whale')!
  assert.ok(w.locked(door))
  w.save.flags.lamp = w.save.flags.drained = true
  assert.ok(w.locked(door))
  w.save.flags.engine = true
  assert.ok(!w.locked(door))
  stepOn(w, door)
  w.tick(idle, { interact: true })
  assert.ok(w.inBattle)
  assert.equal(w.whale?.hp, 6)
  assert.ok(w.travel('port'))
  assert.ok(!w.inBattle)
})

test('金环、水果与门锁、古钟、船员和机关的图案分离', () => {
  for (const room of rooms) {
    const hooks = room.items.filter((i) => i.kind === 'anchor')
    const fixtures = [...room.doors, ...room.items.filter((i) => i.kind !== 'anchor')]
    for (const point of [...room.level.fruitSpots, ...hooks]) {
      for (const f of fixtures) {
        const kind = 'kind' in f ? f.kind : 'door'
        const height =
          kind === 'pad' || kind === 'echo'
            ? 6
            : kind === 'switch'
              ? 31
              : 'height' in f && f.height
                ? f.height
                : 42
        const margin = kind === 'electric' ? 16 : kind === 'switch' ? 18 : 22
        assert.ok(
          Math.abs(f.x - point.x) >= margin || point.y < f.y - height - 6 || point.y > f.y + 4,
          [room.id, kind, point.x / 16, point.y / 16].join(' '),
        )
      }
    }
  }
})

test('供能完成后导航引导清场走东线，退潮路段也能就近接近深渊', () => {
  const save = readBay(null)
  save.flags.lamp = save.flags.drained = save.flags.engine = true
  save.solved = ['choir', 'prism', 'engine', 'gate']
  for (const [start, route] of [
    ['engine', ['engine', 'reef']],
    ['basin', ['basin', 'reef']],
    ['eye', ['eye', 'whale']],
  ] as const) {
    const w = new BayWorld({ ...save, room: start })
    assert.deepEqual(w.route, route)
  }
  const w = new BayWorld({ ...save, room: 'reef' })
  assert.deepEqual(w.route, ['reef'])
  assert.match(w.objective, /守卫/)
  for (const e of w.run.enemies) e.hp = 0
  w.tick(idle)
  assert.deepEqual(w.route, ['reef', 'pier', 'whale'])
})

test('鲸歌重现后引导最后的水果收集，全图完成后返回港口', () => {
  const save = readBay(null)
  save.room = 'gate'
  for (const k of Object.keys(save.flags) as Array<keyof typeof save.flags>) save.flags[k] = true
  save.visited = rooms.map((r) => r.id)
  save.solved = save.visited
  save.chests = save.visited
  save.crew = save.visited
  for (const r of rooms) save.fruits[r.id] = r.level.fruitSpots.map((_, n) => n)
  save.fruits.gate.pop()
  const w = new BayWorld(readBay(JSON.stringify(save)))
  assert.equal(w.destination.id, 'gate')
  assert.match(w.objective, /水果/)
  const y = w.room.level.fruitSpots.at(-1)!
  w.run.x = y.x
  w.run.y = y.y + 11
  w.tick(idle)
  assert.equal(w.stats.fruit, w.stats.maxFruit)
  assert.equal(w.destination.id, 'port')
})

test('危险区出现预警前，各地点的门口和落脚点可安全停留两秒', () => {
  for (const r of rooms) {
    const w = new BayWorld({ ...readBay(null), room: r.id })
    for (let i = 0; i < 240; i++) w.tick(idle)
    assert.ok(w.run.grounded && w.run.hearts === 3, r.name)
  }
})

test('门和机关要求同一高度站稳，人在下方、跳跃掠过或脚踩别层时不互动', () => {
  const w = visit('port')
  const door = w.room.doors.find((d) => d.to === 'garden')!
  const goal = w.room.items.find((i) => i.kind === 'chest')!
  for (const p of [door, goal]) {
    stepOn(w, { x: p.x, y: 224 })
    w.tick(idle, { interact: true })
    assert.equal(w.room.id, 'port')
    assert.equal(w.stats.chests, 0)
    stepOn(w, p)
    w.tick({ ...idle, pressed: true, held: true }, { interact: true })
    assert.equal(w.room.id, 'port')
    assert.equal(w.stats.chests, 0)
  }
})

test('已通关的房间重新进入不会重复刷新敌人、珍藏和船员', () => {
  const w = visit('nest')
  for (const enemy of w.run.enemies) enemy.hp = 0
  w.tick(idle)
  const chest = w.room.items.find((i) => i.kind === 'chest')!
  stepOn(w, chest)
  w.tick(idle, { interact: true })
  assert.equal(w.stats.chests, 1)
  w.retry()
  assert.equal(w.run.enemies.length, 0)
  stepOn(w, chest)
  w.tick(idle, { interact: true })
  assert.equal(w.stats.chests, 1)
  assert.ok(w.travel('wharf'))
  const crew = w.room.items.find((i) => i.kind === 'crew')!
  stepOn(w, crew)
  w.tick(idle, { interact: true })
  w.retry()
  stepOn(w, crew)
  w.tick(idle, { interact: true })
  assert.equal(w.stats.crew, 1)
})

test('时序威胁有明确预警，伤害只在亮起期间生效', () => {
  const w = visit('eye')
  let warned = false,
    struck = false
  for (let i = 0; i < 420; i++) {
    w.tick(idle)
    if (w.threats[0]?.warning) {
      warned = true
      assert.equal(w.run.hearts, 3)
    }
    if (w.run.hearts === 2) {
      struck = true
      assert.ok(warned)
      assert.ok(w.threats.some((t) => !t.warning && t.kind === 'bolt'))
      break
    }
  }
  assert.ok(struck)
})

test('巨鲸进场与首个物理帧衔接，开战瞬间无漂移或反向', () => {
  const w = visit('whale')
  const first = { ...w.whale! }
  w.tick(idle)
  const now = w.whale!
  assert.equal(first.x, now.x)
  assert.equal(first.y, now.y)
  assert.equal(first.facing, now.facing)
})

test('普通和风暴重演只在唤醒后开放，重试保留难度，返回其他地点不影响旧存档', () => {
  for (const storm of [false, true]) {
    const save = readBay(null)
    save.room = 'whale'
    save.flags.lamp = save.flags.engine = save.flags.drained = true
    save.flags.bridge = save.flags.lift = save.flags.won = true
    save.visited = rooms.map((r) => r.id)
    const w = new BayWorld(save)
    const bell = w.room.items.find((i) => i.order === (storm ? 3 : 2))!
    assert.ok(w.won && !w.inBattle && !w.rematch)
    stepOn(w, bell)
    assert.equal(w.prompt, storm ? '风暴重演' : '再听鲸歌')
    const old = w.run
    w.tick(idle, { interact: true })
    assert.notEqual(old, w.run)
    assert.equal(w.run.elapsed, 0)
    assert.equal(w.stormMode, storm)
    assert.equal(w.run.level.springs.length, storm ? 0 : 2)
    assert.equal(w.whale?.hp, 6)
    assert.ok(w.inBattle && w.rematch && w.won)
    for (let i = 0; i < 600 && w.run.status !== 'lost'; i++) w.tick(idle)
    w.retry()
    assert.equal(w.stormMode, storm)
    assert.ok(w.inBattle && w.won)
    assert.deepEqual(w.route, ['whale'])
    assert.ok(w.travel('port') && w.travel('whale'))
    assert.ok(!w.rematch && !w.stormMode && !w.inBattle && w.won)
    assert.equal(w.whale?.hp, 0)
  }
})

test('风暴勋章只认合法数值和已通关档，未完成时不会误记', () => {
  const fresh = readBay(null)
  assert.equal(fresh.stormMedal, 0)
  fresh.stormMedal = 2
  assert.equal(readBay(JSON.stringify(fresh)).stormMedal, 0)
  fresh.flags.lamp = fresh.flags.drained = fresh.flags.engine = fresh.flags.won = true
  assert.equal(readBay(JSON.stringify(fresh)).stormMedal, 2)
  assert.equal(readBay(JSON.stringify({ ...fresh, stormMedal: 1 })).stormMedal, 1)
  assert.equal(readBay(JSON.stringify({ ...fresh, stormMedal: 3 })).stormMedal, 0)
})

test('海湾中能从所有门安全进入并向原方向返回，默认出生和快速前往均不会软锁', () => {
  let directions = 0
  for (const room of rooms)
    for (const edge of room.doors) {
      const w = visit(room.id)
      for (const flag of Object.keys(w.save.flags) as Array<keyof typeof w.save.flags>) w.save.flags[flag] = true
      w.save.solved = rooms.map((r) => r.id)
      stepOn(w, edge)
      w.tick(idle, { interact: true })
      assert.equal(w.room.id, edge.to)
      assert.equal(w.run.elapsed, 0)
      for (let j = 0; j < 240; j++) w.tick(idle)
      assert.equal(w.run.hearts, 3, [room.id, edge.to].join(' → '))
      assert.ok(w.run.grounded)
      w.tick(idle, { interact: true })
      assert.equal(w.room.id, room.id)
      directions++
    }
  assert.ok(directions >= 50)
})

test('潮水退去前，提前解开的镜潮双板不会绕过水闸', () => {
  const w = visit('prism')
  w.save.solved.push('prism')
  const door = w.room.doors.find((d) => d.to === 'wreck')!
  stepOn(w, door)
  assert.ok(w.locked(door))
  w.tick(idle, { interact: true })
  assert.equal(w.room.id, 'prism')
  assert.match(w.message, /水闸/)
  w.save.flags.drained = true
  w.tick(idle, { interact: true })
  assert.equal(w.room.id, 'wreck')
})

test('号码按钮不能乱序，重新按错后必须从第一枚开始', () => {
  const w = visit('gate')
  const buttons = w.room.items.filter((i) => i.kind === 'switch')
  for (const n of [0, 2]) {
    stepOn(w, buttons[n])
    w.tick(idle, { interact: true })
  }
  assert.ok(!buttons.some((it) => w.active(it)))
  assert.match(w.hint, /1/)
})

test('仅靠损坏存档的深渊访问标记不能直接开战', () => {
  const bad = readBay(JSON.stringify({ room: 'whale', visited: ['port', 'whale'], flags: { won: true } }))
  assert.equal(bad.room, 'port')
  assert.deepEqual(bad.visited, ['port'])
  assert.ok(!new BayWorld(bad).inBattle)
})

test('门外剧透不会覆盖导航首步，标记只指向下一道可通行门', () => {
  const save = readBay(null)
  save.flags.lamp = save.flags.drained = save.flags.engine = true
  save.solved = ['choir', 'prism', 'gate', 'engine']
  for (const r of rooms) {
    const w = new BayWorld({ ...save, room: r.id })
    if (w.route.length > 1) {
      const next = rooms.find((room) => room.id === w.route[1])!
      const door = w.room.doors.find((d) => d.to === next.id)!
      assert.ok(!w.locked(door))
      assert.ok(w.objective.includes(next.name), w.room.id)
    }
  }
})

test('领航指定下一道门时同步航线和目标文案，换房自动回到探索导航', () => {
  const w = new BayWorld()
  assert.equal(w.route[1], 'wharf')
  w.guideDoor = 'garden'
  assert.deepEqual(w.route, ['port', 'garden'])
  assert.equal(w.objective, '前往 珊瑚苗圃')
  stepOn(
    w,
    w.room.doors.find((d) => d.to === 'garden')!,
  )
  w.tick(idle, { interact: true })
  assert.equal(w.room.id, 'garden')
  assert.equal(w.guideDoor, undefined)
  assert.notEqual(w.route[1], 'garden')
  const choir = visit('choir')
  choir.guideDoor = 'lamp'
  assert.deepEqual(choir.route, ['choir', 'lamp'])
  assert.match(choir.objective, /合鸣|回声/)
  choir.guideDoor = 'nonexistent'
  assert.notEqual(choir.route[1], 'nonexistent')
})

test('雷光只在预警出现时发出一次提示，鸣潮钟进入可敲状态时也有一次清晰反馈', () => {
  const watch = visit('eye')
  for (let i = 0; i < 320; i++) watch.tick(idle)
  assert.equal(watch.run.events.filter((e) => e.type === 'warning').length, 1)
  const whale = visit('whale')
  for (let i = 0; i < 450; i++) whale.tick(idle)
  assert.equal(whale.run.events.filter((e) => e.type === 'warning').length, 1)
  const signal = whale.run.events.filter((e) => e.type === 'key')
  assert.equal(signal.length, 1)
  const first = whale.room.items.find((i) => i.order === 1)!
  assert.equal(signal[0].x, first.x)
})

test('受伤期间按下互动不会在复活帧被门带回上一房间', () => {
  const w = visit('wharf')
  w.run.status = 'hurt'
  w.run.hurtTime = 0.001
  w.tick(idle, { interact: true })
  assert.equal(w.run.status, 'playing')
  assert.equal(w.room.id, 'wharf')
  w.tick(idle, { interact: true })
  assert.equal(w.room.id, 'port')
})
