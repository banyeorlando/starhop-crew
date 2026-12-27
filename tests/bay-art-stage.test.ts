import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { BayWorld, rooms, readBay } from '../src/game/bay/index.ts'
import { fileFor } from '../src/art/resources.ts'

function inRoom(id: string) {
  return new BayWorld({ ...readBay(null), room: id })
}

test('实际房间各有对应远景，加载表里的贴图和帧都可在自制目录中找到', async () => {
  const { bayImages } = await import('../src/art/bay/index.ts')
  for (const key of bayImages)
    assert.ok(existsSync(new URL('../public/' + fileFor('bay/' + key + '.png'), import.meta.url)), key)
  for (const room of rooms) assert.ok(bayImages.includes('coast-' + room.id))
})

test('静态平台覆盖准确，移动浮台、碎板、击破后的岩壁不会被重复绘制', async () => {
  const { platformTops } = await import('../src/art/bay/terrain.ts')
  for (const room of rooms) {
    const pieces = platformTops(room)
    const expected = room.level.platforms.filter((p) => p.kind === 'ground' || p.kind === 'island')
    assert.equal(
      pieces.length,
      expected.reduce((n, p) => n + p.width / 16, 0),
      room.id,
    )
    for (const tile of pieces) {
      assert.ok(
        expected.some(
          (p) =>
            p.y === tile.y &&
            p.x <= tile.x &&
            p.x + p.width >= tile.x + 16 &&
            tile.floor === (p.kind === 'ground'),
        ),
      )
      assert.ok(tile.frame >= 0 && tile.frame < 32 && tile.frame % 8 < 5)
    }
  }
})

test('方向提示始终选择可通行的门，解谜后更新目的地', async () => {
  const { doorState } = await import('../src/art/bay/fixtures.ts')
  for (const room of rooms) {
    const world = inRoom(room.id)
    const doors = room.doors.map((door) => doorState(world, door))
    assert.equal(doors.filter((d) => d.next).length, !world.inBattle && world.route.length > 1 ? 1 : 0)
    assert.ok(!doors.some((d) => d.next && d.shut))
  }
  const world = inRoom('choir')
  const door = world.room.doors.find((d) => d.to === 'lamp')!
  assert.ok(doorState(world, door).shut)
  const pad = world.room.items.find((i) => i.kind === 'pad')!
  const echo = world.room.items.find((i) => i.kind === 'echo')!
  world.run.x = pad.x
  world.run.y = pad.y
  world.tick({ axis: 0, held: false, pressed: false }, { echo: { ...echo, grounded: true } })
  assert.equal(doorState(world, door).shut, false)
})

test('古钟会依次从等待切为可敲，其他钟不会同时出现交互标记', async () => {
  const { bellSignal } = await import('../src/art/bay/fixtures.ts')
  const world = inRoom('whale')
  const lights = () => world.room.items.filter((i) => i.kind === 'bell').map((i) => bellSignal(world, i))
  assert.deepEqual(lights(), ['wait', 'off', 'off'])
  for (let i = 0; i < 370; i++) world.tick({ axis: 0, held: false, pressed: false })
  assert.deepEqual(lights(), ['ring', 'off', 'off'])
  const first = world.room.items.find((i) => i.kind === 'bell' && i.order === 1)!
  world.run.x = first.x
  world.run.y = first.y
  world.tick({ axis: 0, held: false, pressed: false }, { interact: true })
  assert.deepEqual(lights(), ['off', 'wait', 'off'])
})

test('巨鲸攻击会加速摆尾，经过任意长的战斗也始终使用有效帧号', async () => {
  const { whaleFrame } = await import('../src/art/bay/storm.ts')
  const poses = new Set<number>()
  for (let i = 0; i < 10000; i++) {
    const f = Math.floor(whaleFrame(i / 120, i % 3 === 0))
    assert.ok(Number.isInteger(f) && f >= 0 && f < 12)
    poses.add(f)
  }
  assert.equal(poses.size, 12)
  assert.ok(whaleFrame(0.4, true) > whaleFrame(0.4, false))
})

test('人物与门正面重叠时降低门的亮度，离开恢复，战斗期间不指向出口', async () => {
  const { doorState } = await import('../src/art/bay/fixtures.ts')
  const world = inRoom('wharf')
  const door = world.room.doors[0]
  assert.ok(doorState(world, door).behindPlayer)
  world.run.x += 42
  assert.ok(!doorState(world, door).behindPlayer)
  const battle = inRoom('whale')
  assert.ok(battle.room.doors.every((d) => !doorState(battle, d).next))
})

test('灯塔探照灯往返扫动时光束没有重复条纹或漏光', async () => {
  const { beamSegments } = await import('../src/art/bay/weather.ts')
  for (const distance of [-390, -33, -2, -1, 0, 3, 80, 281, 390]) {
    const pieces = beamSegments(distance)
    const covered = new Set<number>()
    for (const { x, width } of pieces) {
      assert.ok(width > 0)
      for (let i = x; i < x + width; i++) {
        assert.ok(!covered.has(i))
        covered.add(i)
      }
    }
    assert.equal(covered.size, Math.abs(distance))
    if (distance !== 0) assert.equal(Math.min(...covered), Math.min(0, distance))
  }
})

test('横竖屏使用相同密度的雨滴，打开房间时零帧不聚成雨带', async () => {
  const { rainField } = await import('../src/art/bay/weather.ts')
  const drops = rainField(512)
  assert.deepEqual(drops, rainField(512))
  assert.ok(drops.length >= 52 && drops.length <= 115)
  const cells = new Set(drops.map(({ x, y }) => Math.floor(x / 64) + ',' + Math.floor(y / 54)))
  assert.ok(cells.size >= 33, '雨滴只覆盖 ' + cells.size + ' / 40 个区块')
})

test('开箱珍藏先升起再平稳收起，高台上的图标避开顶栏', async () => {
  const { treasurePose } = await import('../src/art/bay/fixtures.ts')
  for (const room of rooms) {
    const chest = room.items.find((i) => i.kind === 'chest')
    if (!chest) continue
    const first = treasurePose(chest, 0)
    const high = treasurePose(chest, 0.45)
    const rest = treasurePose(chest, 0.82)
    assert.ok(high.y < first.y)
    assert.ok(high.y >= 44)
    assert.ok(rest.alpha >= 0.9)
    assert.ok(Math.abs(rest.x - chest.x) <= 35)
    assert.equal(treasurePose(chest, 2).alpha, 0)
  }
})

test('双板锁只为回声与本人各点亮一个信号灯', async () => {
  const { relaySignals } = await import('../src/art/bay/fixtures.ts')
  const garden = inRoom('garden')
  const ghost = garden.room.items.find((item) => item.kind === 'echo')!
  const human = garden.room.items.find((item) => item.kind === 'pad')!
  const input = { axis: 0, held: false, pressed: false }
  assert.deepEqual(relaySignals(garden), [false, false])
  garden.tick(input, { echo: { ...ghost, grounded: true } })
  assert.deepEqual(relaySignals(garden), [true, false])
  garden.run.x = human.x
  garden.run.y = human.y
  garden.tick(input, { echo: { ...ghost, grounded: true } })
  assert.deepEqual(relaySignals(garden), [true, true])
  assert.equal(relaySignals(inRoom('port')), undefined)
})

test('巨鲸苏醒时第二口钟提示重温，第三口钟提示高难，重演进入战斗状态', async () => {
  const { bellSignal } = await import('../src/art/bay/fixtures.ts')
  const flags = { lamp: true, drained: true, engine: true, bridge: false, lift: false, won: true }
  const world = new BayWorld({ ...readBay(null), room: 'whale', flags })
  const lights = () => world.room.items.filter((i) => i.kind === 'bell').map((i) => bellSignal(world, i))
  assert.deepEqual(lights(), ['off', 'song', 'tempest'])
  const gong = world.room.items.find((item) => item.kind === 'bell' && item.order === 3)!
  world.run.x = gong.x
  world.run.y = gong.y
  world.tick({ axis: 0, pressed: false, held: false }, { interact: true })
  assert.equal(world.stormMode, true)
  assert.deepEqual(lights(), ['wait', 'off', 'off'])
  const { whaleArt } = await import('../src/art/bay/places.ts')
  assert.deepEqual(whaleArt(world), { back: 'tempest', body: 'leviathan' })
  assert.deepEqual(whaleArt(inRoom('whale')), { back: 'whale', body: 'whale' })
})

test('最后一击即使冻结游戏时钟，演出仍可平稳转晴，关卡计时不变', async () => {
  const { postlude } = await import('../src/art/bay/index.ts')
  const sample = postlude()
  assert.equal(sample(0, 0.02, false), 0)
  assert.equal(sample(0, 0.02, false), 0)
  assert.equal(sample(20, 0.02, true), 20)
  for (let i = 0; i < 63; i++) sample(20, 1 / 60, true)
  const finished = sample(20, 1 / 60, true)
  assert.ok(finished > 21)
  assert.ok(Math.abs(sample(21, 1 / 60, true) - finished - 1) < 0.00001)
})

test('试炼的天空色、机关纹理和关卡主图都在远征加载表内', async () => {
  const { bayImages } = await import('../src/art/bay/index.ts')
  const { skyBand } = await import('../src/art/bay/places.ts')
  assert.ok(bayImages.includes('launch') && bayImages.includes('glide'))
  for (const [id, tone] of Object.entries({
    canopy: 'harbor',
    arc: 'night',
    quarry: 'vault',
    sail: 'harbor',
    foundry: 'furnace',
    rifts: 'night',
  })) {
    assert.equal(skyBand(id), tone)
    assert.ok(bayImages.includes('coast-' + id))
  }
})

test('搭档试炼按实际碰撞点描边，回声站稳后指向黄板，提示不挡顶部栏', async () => {
  const { trialFocus, trialCursor } = await import('../src/art/bay/training.ts')
  const { trials } = await import('../src/game/bay/index.ts')
  for (const trial of trials) {
    const world = new BayWorld(readBay(null), trial)
    for (const goal of trial.goals) {
      const box = trialFocus(world.room, goal, false)
      const cursor = trialCursor(box, goal, 2)
      assert.ok(cursor.y - 7 >= 35, trial.id + ' 目标过高')
      if (goal.direction) {
        assert.equal(Math.sign(cursor.x - goal.x), -goal.direction)
        assert.equal(cursor.angle, -goal.direction * 90)
      }
      assert.equal(box.x, goal.x)
      if (goal.kind === 'glide') assert.equal(box.y, goal.y)
      if (goal.kind === 'launch') assert.equal(box.y + 6, goal.y)
      if (goal.kind === 'smash') {
        const rock = trial.room.items.find((i) => i.kind === 'rock')!
        assert.equal(box.y - 8, rock.y - rock.height!)
      }
      if (goal.kind === 'echo') {
        assert.equal(trialFocus(world.room, goal, true).x, world.room.items.find((i) => i.kind === 'pad')?.x)
      }
    }
  }
})

test('海湾资源清单与独立美术目录一致，不遗漏攻击或搭档试炼帧', async () => {
  const { readdirSync } = await import('node:fs')
  const { bayResources } = await import('../src/art/bay/index.ts')
  const files = readdirSync(new URL('../public/assets/original/bay/', import.meta.url)).filter((name) =>
    name.endsWith('.png'),
  )
  assert.deepEqual(bayResources.map((id) => id + '.png').sort(), files.sort())
})

test('连续穿圈时当前目标最明显，重复点位不会叠加轮廓', async () => {
  const { trainingOpacity } = await import('../src/art/bay/training.ts')
  const { trials } = await import('../src/game/bay/index.ts')
  const ring = trials.find((t) => t.id === 'sail')!.goals[0]
  const other = { ...ring, x: ring.x + 39 }
  const route = [ring, other, ring]
  assert.equal(trainingOpacity(route, 0, 0), 1)
  assert.equal(trainingOpacity(route, 0, 2), 0)
  assert.ok(trainingOpacity(route, 1, 0) < 0.2)
  assert.equal(trainingOpacity(route, 2, 2), 1)
  assert.equal(trainingOpacity(route, 2, 0), 0)
})

test('水闸和吊桥首次修复平滑展开，暂停不变，重访时直接显示修复结果', async () => {
  const { restoration } = await import('../src/art/bay/restoration.ts')
  const first = restoration(false)
  assert.equal(first(5, false), 0)
  assert.equal(first(10, true), 0)
  const mid = first(10.63, true)
  assert.ok(mid > 0 && mid < 1)
  assert.equal(first(10.63, true), mid)
  assert.equal(first(12, true), 1)
  assert.equal(restoration(true)(0, true), 1)
})

test('修复后的缆车贴着绳索行进，悬挂点与场景的下层索道一致', async () => {
  const { cabinPosition } = await import('../src/art/bay/restoration.ts')
  const start = cabinPosition(0)
  const points = []
  for (let i = 0; i < 120; i++) {
    const p = cabinPosition(i / 6)
    assert.ok(p.x >= 115 && p.x <= 375)
    assert.ok(Math.abs(p.y - 122 + ((p.x + 144) * 37) / 707) < 1)
    points.push(p.x)
  }
  assert.ok(Math.max(...points) - Math.min(...points) > 150)
  assert.equal(start.x, 246)
})
