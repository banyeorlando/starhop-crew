import type { Scene } from 'phaser'
import type { BayRoom } from '../../game/bay/types.ts'
import type { Viewport } from '../../ui/layout.ts'
import type { BayObject } from './frames.ts'
import type { Layers } from './scenery.ts'

export function image(scene: Scene, key: BayObject, x: number, y: number, depth = 2) {
  return scene.add.image(x, y, 'bay/objects', key).setOrigin(0.5, 1).setDepth(depth)
}

const stone = new Set(['cave', 'cliff'])
export function platformTops(room: BayRoom) {
  const material =
    room.id === 'sail'
      ? 0
      : room.id === 'engine' || room.id === 'foundry'
        ? 3
        : room.id === 'gate' || room.id === 'arc' || room.biome === 'storm'
          ? 2
          : stone.has(room.biome)
            ? 1
            : 0
  const tiles = []
  for (const p of room.level.platforms) {
    if (p.kind !== 'ground' && p.kind !== 'island') continue
    for (let u = 0; u < p.width; u += 16) {
      const col = u === 0 ? 0 : u === p.width - 16 ? 4 : 1 + ((u / 16 + room.col) % 3)
      tiles.push({ x: p.x + u, y: p.y, frame: material * 8 + col, floor: p.kind === 'ground' })
    }
  }
  return tiles
}

export function bayTerrain(scene: Scene, room: BayRoom, view: Viewport, style: Layers) {
  const bottom = view.height - view.offsetY
  const text = 'bay/terrain'
  const tiles = platformTops(room)
  for (const tile of tiles) {
    const { x, y, frame, floor } = tile
    const start = frame - (frame % 8)
    scene.add.image(x, y, text, frame).setOrigin(0).setDepth(0)
    if (!floor) continue
    // Vertical supports leave the water underneath docks visible at high tide.
    if (start === 0 && x % 48 === 16) {
      if (y < 224)
        scene.add
          .rectangle(x, y + 16, 16, Math.min(270, bottom) - y - 16, 0x432742, 0.92)
          .setOrigin(0)
          .setDepth(-1)
      continue
    }
    for (let level = y + 16; level < Math.min(bottom, 270); level += 16) {
      const v = (x / 16 + level / 16) % 3
      scene.add
        .image(x, level, text, start + 5 + v)
        .setOrigin(0)
        .setDepth(-1)
        .setAlpha(0.94)
    }
  }
  const edgeLight = style.detail < 1 ? scene.add.graphics().setDepth(0.1) : undefined
  const shade = style.detail < 1 ? scene.add.graphics().setDepth(-0.9) : undefined
  for (const [i, p] of room.level.platforms.entries()) {
    if (p.kind === 'ground' || p.kind === 'island') {
      edgeLight?.fillStyle(0xfffadd, style.detail ? 0.72 : 0.97).fillRect(p.x + 1, p.y + 1, p.width - 2, 1)
      if (p.kind === 'island') shade?.fillStyle(0x111738, 0.4).fillRect(p.x, p.y + 3, p.width, 15)
    }
    if (p.kind !== 'island' || !style.decor) continue
    if (p.width >= 64 && i % 2 === 1) {
      for (const x of [p.x + 10, p.x + p.width - 10])
        image(scene, 'rope', x, p.y + 43, -1)
          .setAlpha(0.68 * style.decor)
          .setScale(0.55)
      const left = p.x + 10,
        right = p.x + p.width - 10
      const wire = scene.add
        .graphics()
        .setDepth(-2)
        .fillStyle(0x26204e, 0.85 * style.decor)
      for (let x = left; x <= right; x += 2)
        wire.fillRect(x, p.y + 42 + Math.round(5 * Math.sin((Math.PI * (x - left)) / (right - left))), 2, 1)
    }
  }
  // Edge furniture stays outside the traversable 448-pixel span.
  const left = -Math.ceil((view.width - room.level.width) / 2)
  const warm = room.biome === 'port' || room.biome === 'cliff'
  for (const edge of [0, room.level.width]) {
    const dir = edge ? -1 : 1
    const x = edge - dir * 11
    const roof = -view.offsetY
    scene.add.rectangle(x, roof, 19, view.height, 0x15244e, 0.47).setOrigin(0.5, 0).setDepth(-4)
    for (let y = roof; y < bottom; y += 43)
      image(scene, 'post', x, y + 43, -3)
        .setScale(1.41, 1)
        .setAlpha(0.46 + 0.42 * style.decor)
    if (!style.decor) continue
    for (let y = roof + 59; y < bottom; y += 112) {
      image(scene, 'lantern', x, y, -2).setAlpha(0.4 + 0.6 * style.decor)
      scene.add.ellipse(x, y - 12, 30, 30, 0xffb632, 0.19).setDepth(-3)
    }
    if (left > -20) continue
    const ledgeX = x - dir * 19
    scene.add
      .rectangle(ledgeX, 222, 31, bottom - 222, 0x151b43, 0.7)
      .setOrigin(0.5, 0)
      .setDepth(-4)
    image(scene, 'rope', x - dir * 13, 129, -3)
    image(scene, warm ? 'buoy' : 'coral', x - dir * 13, 142, -2)
    image(scene, warm ? 'keg' : 'kelp', x - dir * 20, 225, -2).setScale(1.6)
    image(scene, warm ? 'gull' : 'coral', x - dir * 18, warm ? 196 : 212, -1)
  }
}
