import { decorClock } from '../../game/timing.ts'
import type { GameObjects, Scene } from 'phaser'
import type { BayWorld } from '../../game/bay/index.ts'
import type { Viewport } from '../../ui/layout.ts'
import { beacons, cogs, mills, skyBand, skyTones, whaleArt } from './places.ts'
import { image } from './terrain.ts'
import { harborWorks } from './restoration.ts'
import type { Scenery } from '../../game/devices.ts'
import { background, layers, farBeacon, type Layers } from './scenery.ts'

function backdrop(scene: Scene, world: BayWorld, view: Viewport, mode: Scenery) {
  const { width, height, offsetY } = view
  const { id } = world.room
  const center = world.room.level.width / 2
  const band = skyBand(id)
  const top = skyTones[band]
  const coast = world.whale ? whaleArt(world).back : id
  const sunlit: { object: GameObjects.Image | GameObjects.Graphics; opacity: number }[] = []
  function compose(x: number, flip: boolean, name: string, depth: number, clearing = false) {
    const view = background(mode, name)
    const tile = (key: string, z: number, opacity: number, frame: number) => {
      const object = scene.add
        .image(x, 0, key, frame)
        .setOrigin(0.5, 0)
        .setDepth(z)
        .setFlipX(flip)
        .setDisplaySize(768, 270)
      object.setAlpha(clearing ? 0 : opacity)
      if (clearing) sunlit.push({ object, opacity })
    }
    tile(view.key, depth, 1, view.frame)
    if (view.haze !== undefined) tile('bay/haze', depth + 0.1, 1 - layers(mode, name).detail, view.haze)
  }
  const layer = (x: number, flip: boolean) => {
    compose(x, flip, coast, -19)
    if (world.whale) compose(x, flip, 'calm', -18.5, true)
  }
  for (let x = 0; x < width / 2 + 384; x += 768) {
    const flip = (x / 768) % 2 === 1
    layer(center + x, flip)
    if (x) layer(center - x, flip)
  }
  if (height > 270) {
    const scale = Math.max(1, width / 512, offsetY / 480)
    scene.add
      .image(center, 0, 'bay/rim-' + band)
      .setOrigin(0.5, 1)
      .setScale(scale)
      .setDepth(-20)
    scene.add
      .image(center, 270, 'bay/rim-deep')
      .setOrigin(0.5, 0)
      .setScale(Math.max(1, width / 512, (height - offsetY - 270) / 336))
      .setDepth(-20)
    const fade = scene.add.graphics().setDepth(-18)
    const clearFade = world.whale ? scene.add.graphics().setDepth(-17.9) : undefined
    if (clearFade)
      sunlit.push(
        {
          object: scene.add.image(center, 0, 'bay/rim-harbor').setOrigin(0.5, 1).setScale(scale).setDepth(-19.5),
          opacity: 1,
        },
        { object: clearFade, opacity: 1 },
      )
    for (let j = 0; j < 32; j += 2) {
      fade.fillStyle(top, 1 - j / 32).fillRect(center - width / 2, j, width, 2)
      clearFade?.fillStyle(skyTones.harbor, 1 - j / 32).fillRect(center - width / 2, j, width, 2)
      fade.fillStyle(0x131841, 1 - j / 32).fillRect(center - width / 2, 268 - j, width, 2)
    }
  }
  let since = world.inBattle ? undefined : -Infinity
  return (time: number) => {
    if (!world.whale) return 0
    if (!world.inBattle) since ??= time
    const light = since === undefined ? 0 : Math.min(1, (time - since) / 1.08)
    for (const { object, opacity } of sunlit) object.setAlpha(light * opacity)
    return light
  }
}

export function beamSegments(distance: number) {
  const pieces = []
  for (let i = 0; i < 30; i++) {
    const start = Math.round((i * distance) / 30)
    const end = Math.round(((i + 1) * distance) / 30)
    if (start !== end) pieces.push({ x: Math.min(start, end), width: Math.abs(start - end), i })
  }
  return pieces
}

function machinery(scene: Scene, world: BayWorld, style: Layers) {
  if (!style.machinery) return
  const { id } = world.room
  const blades = (mills[id] ?? []).map(([x, y, s]) =>
    scene.add
      .image(x, y, 'bay/rotor')
      .setAlpha(0.64 * style.machinery)
      .setDepth(-17)
      .setScale(s)
      .setTint(id === 'mill' ? 0x9ebee0 : 0xffbc9e),
  )
  const gears = (cogs[id] ?? []).map(([x, y, s]) =>
    scene.add
      .image(x, y, 'bay/gear')
      .setAlpha(0.75 * style.machinery)
      .setDepth(-17)
      .setScale(s)
      .setTint(id === 'engine' ? 0xd48a86 : 0x849ad4),
  )
  const beam = beacons[id] ? scene.add.graphics().setDepth(-16).setAlpha(style.decor) : undefined
  let angle = 0,
    elapsed = 0
  return (t: number) => {
    blades.forEach((b, i) => b.setRotation(t * (0.33 + i * 0.11) + i * 1.18))
    const enabled =
      id === 'engine' ? world.save.flags.engine : id === 'lift' ? world.save.flags.lift : world.save.flags.drained
    if (enabled) angle += Math.max(0, t - elapsed) * 0.6
    elapsed = t
    gears.forEach((gear, i) => gear.setRotation((angle * (i % 2 ? -1 : 1)) / gear.scaleX + 0.2))
    if (!beam) return
    beam.clear()
    if (!world.save.flags.lamp) return
    const [x, y, s] = id === 'port' && style.detail < 1 ? farBeacon : beacons[id]
    const half = Math.round(s * 4)
    const length = Math.round(Math.sin(t * 0.91) * 390)
    for (const { x: u, width, i } of beamSegments(length)) {
      const r = half + Math.round(i * 0.74)
      beam.fillStyle(0xfff4b5, 0.26 - i * 0.008).fillRect(x + u, y - r, width, 2 * r)
    }
    for (let j = 1; j <= 3; j++) beam.fillStyle(0xffde7e, 0.12).fillCircle(x, y, j * half * 2)
    beam.fillStyle(0xfffaac, 1).fillRect(x - half, y - half, half * 2, half * 2)
  }
}

function sea(scene: Scene, world: BayWorld, view: Viewport, style: Layers) {
  const { width, height, offsetY } = view
  const x0 = Math.floor((world.room.level.width - width) / 2)
  const rain = world.room.biome === 'storm'
  const forge = world.room.id === 'foundry'
  const spray = scene.add.graphics().setDepth(-2.5)
  const reflection = scene.add.graphics().setDepth(0.4)
  const blue = forge ? 0x7c253d : rain ? 0x203778 : 0x105c99
  const foam = forge ? 0xffb055 : rain ? 0x94b8fe : 0xb9fff1
  const buoy = image(scene, 'float', 0, 0, -2)
    .setVisible(world.room.id === 'port' && !!style.decor)
    .setAlpha(style.decor)
  const visitor = image(scene, 'crab', 0, 0, -2)
    .setVisible(world.room.id === 'port' && !!style.decor)
    .setAlpha(style.decor)
  return (t: number) => {
    spray.clear()
    reflection.clear()
    const base = forge ? 239 : Math.round(world.waterY)
    spray.fillStyle(blue, 0.78).fillRect(x0, base + 2, width, 268 - base)
    // The tidal ribbon stays behind the player. Its reflection crosses the backs of the piles.
    const level = Math.max(base, 242)
    reflection.fillStyle(blue, 0.24).fillRect(x0, level, width, 270 - level)
    if (height - offsetY > 270) {
      for (let j = 0; j < 30; j += 2) {
        reflection.fillStyle(0x10477e, (j + 2) / 30).fillRect(x0, 240 + j, width, 2)
      }
      reflection.fillStyle(0x10477e).fillRect(x0, 270, width, 2)
    }
    for (let dx = 0; dx < width; dx += 7) {
      const h = Math.round(Math.sin(t * 3 + dx * 0.086) + Math.cos(t * 2 + dx * 0.15))
      spray.fillStyle(blue, 0.77).fillRect(x0 + dx, base + h, 7, 3 - h)
      spray.fillStyle(foam, 0.55 + Math.sin(dx * 0.04 + t) * 0.24).fillRect(x0 + dx, base + h, 7, 1)
    }
    for (let i = 0; i < Math.floor(width / 9); i++) {
      const x = x0 + Math.floor((i * 163 + t * (i % 2 ? 10 : 6)) % width)
      const y = base + 5 + ((i * 23) % 46) + Math.round(2 * Math.sin(t * 1.8 + i))
      spray.fillStyle(foam, 0.26 + 0.22 * Math.sin(i + t * 3)).fillRect(x, y, 2 + (i % 13), 1)
    }
    const x = Math.round(301 + Math.sin(t * 0.72) * 7),
      y = base + Math.round(Math.sin(t * 4))
    buoy.setPosition(x, y + 4)
    visitor.setPosition(x, y - 2)
  }
}

export function rainField(width: number) {
  let seed = 17
  const sample = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: Math.ceil(width / 6) }, () => ({
    x: sample() * width,
    y: sample() * 270,
    fall: 185 + 120 * sample(),
    length: 2 + Math.floor(sample() * 3),
  }))
}

export function atmosphere(scene: Scene, world: BayWorld, view: Viewport, mode: Scenery) {
  const style = layers(mode, world.room.id)
  const afterStorm = backdrop(scene, world, view, mode)
  const turn = machinery(scene, world, style)
  const works = style.decor ? harborWorks(scene, world, style.decor) : undefined
  const tide = sea(scene, world, view, style)
  const { id, biome } = world.room
  const weather = world.weather
  const below = id === 'wreck' || biome === 'cave'
  const boiler = id === 'engine' || id === 'foundry'
  const { width, height, offsetY } = view
  const left = Math.floor((world.room.level.width - width) / 2)
  const rain = weather === 'rain' ? rainField(width) : []
  const gust = scene.add.graphics().setDepth(-9).setAlpha(style.weather)
  const specks = scene.add
    .graphics()
    .setDepth(mode === 'full' ? 3 : -8)
    .setAlpha(style.decor)
  const animate = decorClock()
  return (t: number) => {
    const light = afterStorm(t)
    tide(t)
    const saving = scene.registry?.get('powerSave') === true
    if (!animate(t, saving)) return
    turn?.(t)
    works?.(t)
    gust.clear()
    specks.clear()
    for (let n = 0; n < rain.length; n += saving ? 3 : 1) {
      const drop = rain[n]
      if (light === 1) break
      const y = Math.floor((drop.y + t * drop.fall) % 270)
      const x = left + Math.round((width + drop.x - y * 0.21) % width)
      gust.fillStyle(0xcbebff, drop.length * 0.1 * (1 - light))
      for (let j = 0; j < drop.length; j++) gust.fillRect(x - j, y + j * 3, 1, 3)
    }
    if (weather === 'wind' || weather === 'mist') {
      for (let i = 0; i < 18; i++) {
        const length = weather === 'wind' ? 21 : 76
        const x = left + Math.floor((i * 171 + t * (weather === 'wind' ? 161 : 18)) % (width + length)) - length
        const y = Math.round(-offsetY / 2 + ((i * 73) % (270 + offsetY / 2)) + Math.sin(t + i) * 5)
        gust.fillStyle(0xfafefa, weather === 'wind' ? 0.42 : 0.15).fillRect(x, y, length, 1)
        gust.fillStyle(0xfafefa, 0.1).fillRect(x + 8, y + 1, length, weather === 'wind' ? 1 : 4)
      }
    }
    if (saving || !style.decor) return
    if (!below && !boiler && (biome !== 'storm' || light === 1)) {
      for (let i = 0; i < 6; i++) {
        const x = left + Math.round((t * 12 + 150) % (width + 90)) + i * 12 - 76
        const y = Math.round(52 + Math.sin(i + t * 0.9) * 3 + Math.abs(i - 2) * 4)
        const v = Math.round(Math.sin(t * 5 + i) * 1.4)
        gust
          .fillStyle(0x253767, 0.65)
          .fillRect(x - 3, y + v, 2, 1)
          .fillRect(x + 1, y + v, 2, 1)
          .fillRect(x - 1, y, 2, 1)
      }
    }
    for (let i = 0; i < 25; i++) {
      const x = left + Math.floor((i * 137 + Math.sin(i + t) * 6 + width) % width)
      const y = Math.floor(height - offsetY - ((i * 79 + t * (7 + (i % 9))) % height))
      if (below && i % 3 === 0) {
        specks.lineStyle(1, 0x9bfaff, 0.36).strokeCircle(x, y, 1 + (i % 4))
        specks.fillStyle(0xd2fff9, 0.7).fillRect(x - 1, y - 1, 1, 1)
      } else if (weather !== 'rain') {
        specks
          .fillStyle(boiler ? 0xffad3d : below ? 0x6bfcff : 0xfff9bf, 0.42 + 0.3 * Math.sin(t * 2 + i))
          .fillRect(x, y, i % 3 ? 1 : 2, boiler ? 3 : 1)
      }
    }
    if (id === 'canopy') {
      for (let i = 0; i < 24; i++) {
        const x = Math.round((i * 147 + Math.sin(t * 1.2 + i) * 17 + 448) % 448)
        const y = Math.round((i * 29 + t * (15 + (i % 13))) % 270)
        gust.fillStyle(i % 3 ? 0xffc7ae : 0xff8dac, 0.9).fillRect(x, y, 3, 2)
        gust.fillStyle(0xffeee8, 0.88).fillRect(x + Math.round(Math.sin(t * 2 + i)), y, 2, 1)
      }
    } else if (id === 'arc') {
      for (let i = 0; i < 24; i++) {
        const x = (i * 32 + Math.floor(t * 53)) % 768
        const y = Math.round(61 + 70 * Math.sin(((x % 252) * Math.PI) / 252))
        gust.fillStyle(0x90ffff, 0.56).fillRect(x - 158, y - 1, 4, 3)
      }
    } else if (id === 'rifts') {
      for (let i = 0; i < 16; i++) {
        const a = t * 0.7 + (i * Math.PI) / 8
        const r = 101 - (i % 3) * 21
        const x = 224 + Math.round(Math.cos(a) * r),
          y = 133 + Math.round(Math.sin(a) * r)
        gust
          .fillStyle(0xbfb6ff, 0.55)
          .fillRect(x - 2, y, 5, 1)
          .fillRect(x, y - 2, 1, 5)
      }
    }
  }
}
