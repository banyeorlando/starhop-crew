import type { Scene } from 'phaser'
import { shipmates, type BayWorld, type BayItem, type BayDoor } from '../../game/bay/index.ts'
import { itemFrame, treasures, type BayObject } from './frames.ts'
import { image } from './terrain.ts'
import { training } from './training.ts'
import { occlusion } from './scenery.ts'
import type { Scenery } from '../../game/devices.ts'

export function doorState(world: BayWorld, door: BayDoor) {
  const shut = world.locked(door)
  const behindPlayer =
    Math.abs(world.run.x - door.x) < 22 && world.run.y > door.y - 42 && world.run.y < door.y + 15
  const next = door.to === 'finish' ? world.trialReady : world.route[1] === door.to
  return { shut, behindPlayer, next: !world.inBattle && !shut && next }
}
export function bellSignal(world: BayWorld, item: BayItem) {
  if (world.whale && !world.inBattle) return item.order === 2 ? 'song' : item.order === 3 ? 'tempest' : 'off'
  if (world.whale?.bell !== item.order) return 'off'
  return world.active(item) ? 'ring' : 'wait'
}

const crew: Record<string, BayObject> = {
  wharf: 'navigator',
  basin: 'mechanic',
  wind: 'watcher',
  wreck: 'bellMaker',
}
type Motion = (t: number) => void

export function treasurePose(item: BayItem, dt: number) {
  const rise = 1 - Math.pow(1 - Math.min(1, dt / 0.43), 3)
  const x = item.x + (item.y < 126 ? (item.x < 224 ? 1 : -1) * 28 : 0) * rise
  const y = Math.max(44, item.y - 18 - rise * 37 - Math.sin(dt * 7) * 2)
  return { x: Math.round(x), y: Math.round(y), alpha: Math.min(1, Math.max(0, (1.47 - dt) / 0.31)) }
}

function prize(scene: Scene, world: BayWorld, chest: BayItem): Motion {
  const frame = treasures.findIndex((id) => id === world.room.id)
  const gem = scene.add.image(chest.x, chest.y, 'bay/treasures', frame).setVisible(false).setDepth(7.5)
  const halo = scene.add.graphics().setDepth(7.4)
  let opened = world.active(chest)
  let since: number | undefined
  return (t) => {
    if (!opened && world.active(chest)) {
      opened = true
      since = t
    }
    if (since === undefined) return
    const dt = t - since
    const { x, y, alpha } = treasurePose(chest, dt)
    halo.clear()
    if (alpha <= 0) {
      gem.setVisible(false)
      since = undefined
      return
    }
    gem
      .setPosition(x, y)
      .setVisible(true)
      .setAlpha(alpha)
      .setScale(Math.min(1, 0.3 + dt * 2))
    halo.fillStyle(0x23224a, 0.65 * alpha).fillCircle(x, y, 19)
    halo.lineStyle(1, 0xffdf76, 0.92 * alpha).strokeCircle(x, y, 19)
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3 + dt
      const u = x + Math.round(Math.cos(a) * 23),
        v = y + Math.round(Math.sin(a) * 23)
      halo
        .fillStyle(0xffdc5f, alpha)
        .fillRect(u - 1, v, 3, 1)
        .fillRect(u, v - 2, 1, 5)
    }
  }
}

export function relaySignals(world: BayWorld) {
  const ghost = world.room.items.find((i) => i.kind === 'echo')
  const body = world.room.items.find((i) => i.kind === 'pad')
  if (!ghost || !body) return
  return [world.active(ghost), world.active(body)]
}

// Two matching sockets show which half of a relay is still missing.
function relay(scene: Scene, world: BayWorld, target: BayDoor | BayItem): Motion {
  const lamps = scene.add.graphics().setDepth(3)
  const y = target.y - ('to' in target ? 31 : 10)
  return () => {
    lamps.clear()
    const lights = relaySignals(world)
    if (!lights || lights.every(Boolean)) return
    for (const [i, on] of lights.entries()) {
      const x = target.x + (i ? 1 : -1) * ('to' in target ? 12 : 10)
      const color = i ? 0xffdf4c : 0x5df4ff
      lamps.fillStyle(0x191938).fillRect(x - 4, y - 4, 9, 9)
      lamps.fillStyle(color).fillRect(x - 3, y - 3, 7, 7)
      if (on) lamps.fillStyle(0xfffdea).fillRect(x - 1, y - 1, 3, 3)
      else lamps.fillStyle(0x333453).fillRect(x - 2, y - 2, 5, 5)
    }
  }
}

function doorAt(scene: Scene, world: BayWorld, door: BayDoor, mode: Scenery): Motion {
  const { x, y } = door
  const gate = image(scene, 'door', x, y, 1)
  const glow = scene.add.ellipse(x, y - 21, 39, 44, 0x19ffcf, 0.2).setDepth(-1)
  const guide = image(scene, 'arrow', x, y - 49, 5)
  if (y < 102) guide.setOrigin(0.5, 42 / 48).setAngle(x > 224 ? -90 : 90)
  return (t) => {
    const { next, shut, behindPlayer } = doorState(world, door)
    gate
      .setFrame(shut ? 'shut' : 'door')
      .setTint(behindPlayer ? 0x839bd4 : 0xffffff)
      .setAlpha(occlusion(world.run, x, y, mode))
    glow.setVisible(!shut && !behindPlayer).setAlpha(0.17 + 0.06 * Math.sin(t * 5))
    const bob = Math.round(2 * Math.sin(t * 5))
    guide.setVisible(next)
    if (y < 102) guide.setPosition(x + (x > 224 ? -1 : 1) * (28 + bob), y - 35)
    else guide.setY(y - 51 + bob)
  }
}

function barrier(scene: Scene, world: BayWorld, item: BayItem): Motion {
  const { x, y, height = 16 } = item
  const top = y - height
  if (item.kind === 'rock') {
    const pieces: ReturnType<typeof image>[] = []
    for (let j = 0; j < height; j += 16) pieces.push(image(scene, j ? 'rock' : 'slab', x, top + j + 16))
    return () => {
      for (const piece of pieces) piece.setVisible(!world.active(item))
    }
  }
  image(scene, 'electric', x, y, 3)
  image(scene, 'electric', x, top + 12, 3)
    .setFlipY(true)
    .setOrigin(0.5, 12 / 48)
  const arc = scene.add.graphics().setDepth(2)
  return (t) => {
    arc.clear()
    if (world.active(item)) return
    arc.fillStyle(0x0a2447, 0.89).fillRect(x - 8, top + 4, 16, height - 8)
    arc.fillStyle(0x4282fa, 0.88).fillRect(x - 6, top + 5, 12, height - 10)
    for (let i = 4; i < height - 4; i++) {
      const d = Math.round(Math.sin(i * 0.35 + Math.floor(t * 13)) * 2) + ((i % 9) - 5) * 0.5
      arc.fillStyle(0xaafdff, 1).fillRect(x + Math.round(d) - 1, top + i, 3, 1)
    }
    for (const side of [-1, 1]) {
      const offset = Math.floor(t * 10) % 6
      for (let i = top + 7 + offset; i < y - 9; i += 7)
        arc.fillStyle(0x96edff, 0.9).fillRect(x + side * 7, i, 1, 3)
    }
  }
}

function numbered(scene: Scene, world: BayWorld, item: BayItem): Motion {
  const { x, y } = item
  const bell = item.kind === 'bell'
  const sign = image(scene, bell ? 'bell' : 'switch', x, y)
  const rune = scene.add
    .image(x, y - (bell ? 46 : 23), 'runes', (item.order ?? 1) - 1)
    .setScale(0.83)
    .setDepth(4)
  const glow = scene.add.ellipse(x, y - (bell ? 20 : 10), 40, 40, 0xffdd66, 0.22).setDepth(-1)
  const guide = image(scene, 'arrow', x, y - 60, 5)
  const cue = bell ? scene.add.graphics().setDepth(4) : undefined
  const replay = bell && item.order !== 1 ? scene.add.graphics().setDepth(4) : undefined
  if (replay) {
    const cy = y - 48
    const hard = item.order === 3
    replay.fillStyle(0x151838).fillCircle(x, cy, 10)
    replay.lineStyle(1, hard ? 0xff8e42 : 0x80effc).strokeCircle(x, cy, 9)
    if (hard) {
      replay.fillStyle(0xffc129)
      for (let i = 0; i < 7; i++) {
        replay.fillRect(x + 1 - i, cy - 7 + i, 5, 1)
        replay.fillRect(x + 1 - i, cy + i, 4, 1)
      }
      replay.fillStyle(0xfff2aa).fillRect(x - 5, cy - 1, 10, 2)
    } else {
      replay.fillStyle(0x52e6ff)
      for (let i = -6; i <= 6; i++) {
        const r = Math.floor(6 / (Math.abs(i) + 1))
        replay.fillRect(x - r, cy + i, r * 2 + 1, 1)
      }
      replay.fillStyle(0xf6ffef).fillRect(x - 1, cy - 2, 3, 5)
    }
  }
  return (t) => {
    const active = world.active(item)
    const signal = bell ? bellSignal(world, item) : 'off'
    const next = bell
      ? signal === 'ring' || signal === 'wait'
      : !active && item.order === (world.run.custom.order || 0) + 1
    replay?.setVisible(signal === 'song' || signal === 'tempest')
    const ready = bell ? signal === 'ring' : next
    if (cue) {
      cue.clear()
      if (signal === 'wait') {
        const cy = y - 61
        cue.fillStyle(0x141b3c, 0.88).fillRect(x - 10, cy - 3, 21, 7)
        for (let i = 0; i < 3; i++) {
          cue.fillStyle(i === Math.floor(t * 5) % 3 ? 0xffffff : 0x6f9bd6).fillRect(x - 7 + i * 6, cy - 1, 3, 3)
        }
      }
    }
    glow.setVisible(ready).setAlpha(0.27 + 0.1 * Math.sin(t * 8))
    sign.setFrame(itemFrame(item.kind, active, 0))
    if (bell) sign.setAngle(ready ? Math.sin(t * 8) * 9 : 0)
    rune
      .setVisible(!bell || world.inBattle)
      .setTint(ready ? 0xffe8a1 : next ? 0xc7e3ff : 0x92accb)
      .setAlpha(ready || next ? 1 : 0.76)
    guide.setVisible(ready).setY(y - (bell ? 58 : 34) + Math.round(2 * Math.sin(t * 6)))
  }
}

function itemAt(scene: Scene, world: BayWorld, it: BayItem): Motion {
  const { kind, x, y } = it
  if (kind === 'rock' || kind === 'electric') return barrier(scene, world, it)
  if (kind === 'bell' || kind === 'switch') return numbered(scene, world, it)
  if (kind === 'anchor') {
    const ring = image(scene, 'anchor', x, y + 11, 3)
    const glow = scene.add.ellipse(x, y, 24, 24, 0xffda46, 0.19).setDepth(1)
    return (t) => {
      ring.setAlpha(0.93 + 0.07 * Math.sin(t * 6))
      glow.setAlpha(0.19 + 0.11 * Math.sin(t * 4))
    }
  }
  const pad = kind === 'pad' || kind === 'echo'
  const npc = kind === 'crew'
  const sign = image(scene, npc ? crew[world.room.id] : itemFrame(kind, false, 0), x, y)
  const badge = image(scene, 'lock', x, y - 27, 4)
  const glow = scene.add
    .ellipse(x, y - 12, 35, 31, pad && kind === 'echo' ? 0x59edff : 0xffdb59, 0.19)
    .setDepth(-1)
  const guide = image(scene, 'arrow', x, y - 37, 4)
  const arrow = kind === 'lamp' || kind === 'drained' || kind === 'engine' || kind === 'lift' || kind === 'bridge'
  return (t) => {
    const active = world.active(it)
    const locked = world.locked(it)
    if (npc) {
      sign.setVisible(!active).setY(y - Math.round((1 + Math.sin(t * 5)) * 1.4))
    } else sign.setFrame(itemFrame(kind, active, 0))
    const shown = active && !pad && !npc && kind !== 'chest'
    badge
      .setVisible(locked || shown)
      .setFrame(shown ? 'done' : 'lock')
      .setY(y - (kind === 'chest' ? 21 : 39))
    guide.setVisible(!active && !locked && (arrow || npc)).setY(y - 42 + Math.round(2 * Math.sin(t * 5)))
    glow.setVisible(pad ? active : !locked && !active).setAlpha(0.2 + 0.1 * Math.sin(t * 5))
  }
}

export function fixtures(scene: Scene, world: BayWorld, mode: Scenery): Motion {
  const motions = [
    ...world.room.doors.map((d) => doorAt(scene, world, d, mode)),
    ...world.room.items.map((it) => itemAt(scene, world, it)),
  ]
  const target = [...world.room.items, ...world.room.doors].find((it) => it.lock === 'echo')
  if (target) motions.push(relay(scene, world, target))
  if (world.trial) motions.push(training(scene, world))
  const chest = world.room.items.find((it) => it.kind === 'chest')
  if (chest) motions.push(prize(scene, world, chest))
  if (world.room.id === 'port') {
    shipmates(world.save).forEach(({ id, x, y }, i) => {
      const npc = image(scene, crew[id], x, y, 1).setScale(0.82)
      const work = world.harbor?.jobFor(id)
      const sign = work
        ? image(scene, world.harbor!.progress(work).done ? 'done' : 'alert', x, y - 34, 4).setScale(0.8)
        : undefined
      motions.push((t) => {
        const greet = Math.abs(world.run.x - x) < 48
        sign?.setY(y - 31 - Math.round(Math.sin(t * 4 + i) * 2))
        npc
          .setAlpha(occlusion(world.run, x, y, mode))
          .setY(y - Math.round(Math.max(0, Math.sin(t * (greet ? 7 : 3) + i)) * (greet ? 7 : 1)))
      })
    })
  }
  return (t) => {
    for (const motion of motions) motion(t)
  }
}
