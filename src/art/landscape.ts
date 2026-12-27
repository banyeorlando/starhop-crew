import { decorClock } from '../game/timing.ts'
import type { Scene } from 'phaser'
import type { Viewport } from '../ui/layout.ts'
import type { Plant } from './frames.ts'
import type { Scenery } from '../game/devices.ts'

export function plant(scene: Scene, theme: number, frame: Plant, x: number, y: number, scale = 1) {
  return scene.add
    .image(Math.round(x), Math.round(y), 'grove-' + theme, frame)
    .setOrigin(0.5, 1)
    .setScale(scale)
    .setDepth(-3)
}

export function terrain(
  scene: Scene,
  theme: number,
  left: number,
  top: number,
  cols: number,
  rows: number,
  zoom = 1,
) {
  const tile = 16 * zoom
  const row = [0, 4, 8, 4, 8, 0, 0, 8, 0][theme]
  const col = theme === 3 ? 17 : 6
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const tx = x === 0 ? 0 : x === cols - 1 ? 2 : 1
      const ty = y === 0 ? 0 : y === rows - 1 ? 2 : 1
      const img = scene.add
        .image(left + x * tile, top + y * tile, 'terrain', (row + ty) * 22 + col + tx)
        .setOrigin(0)
        .setScale(zoom)
        .setDepth(0)
      if (theme === 5) img.setTint(0x99ffee)
      if (theme === 7) img.setTint(0xc08fff)
      if (theme === 6) {
        img.setTint(0xacdfff)
        if (y === 0) {
          scene.add.rectangle(left + x * tile, top, tile, 4, 0xedfbff).setOrigin(0)
          scene.add.rectangle(left + x * tile, top + 4, tile, 2, 0x87cbff).setOrigin(0)
          scene.add.rectangle(left + x * tile + 5, top + 5, 3, 4, 0xc8f6ff).setOrigin(0)
        }
      }
    }
  }
}

export function landscapeDetail(mode: Scenery | undefined, theme: number) {
  // The title scene and editor previews keep the full artwork.
  if (mode === 'full' || !mode || theme === 8) return { castle: 0.48, ambient: 1, particles: 1, parallax: 1 }
  if (mode === 'simple') return { castle: 0, ambient: 0.2, particles: 0, parallax: 0.42 }
  return { castle: 0.16, ambient: 0.68, particles: 0.53, parallax: 0.86 }
}

// The camera moves in world pixels. Parallax positions also snap to pixels to avoid shimmer.
export function landscape(scene: Scene, theme: number, view: Viewport) {
  const { width, height } = view
  const detail = landscapeDetail(scene.registry.get('scenery'), theme)
  const ratio = height / 270
  const span = Math.round(768 * ratio)
  const origin = Math.round((width - span) / 2)
  const strips = [0.035, 0.14, 0.31].map((speed, frame) => {
    const tiles = Array.from({ length: Math.ceil(width / span) + 1 }, () =>
      scene.add
        .image(0, 0, 'valley-' + theme, frame)
        .setOrigin(0)
        .setDisplaySize(span, height)
        .setAlpha(frame ? detail.parallax : 1)
        .setDepth(-20 + frame * 3)
        .setScrollFactor(0),
    )
    return { speed, tiles }
  })
  const streams = Array.from({ length: detail.particles ? 26 : 0 }, (_, i) => ({
    x: [266, 515, 614, 44, 692][i % 5] + ((i * 7) % 14),
    top: [145, 132, 169, 158, 157][i % 5],
    image: scene.add
      .rectangle(0, 0, 1, 3 + (i % 5), 0xffffff, 0.55)
      .setDepth(-13)
      .setScrollFactor(0),
  }))
  const motes = Array.from({ length: detail.particles ? 23 : 0 }, (_, i) => {
    const color = theme === 6 ? 0xeeffff : theme === 2 || theme === 4 ? 0xffe2e5 : 0xfff992
    return scene.add
      .rectangle(0, 0, i % 3 ? 1 : 2, i % 4 ? 1 : 2, color)
      .setScrollFactor(0)
      .setDepth(detail.particles === 1 ? 5 : -9)
  })
  const birds = Array.from({ length: detail.particles ? 5 : 0 }, () =>
    scene.add.graphics().setScrollFactor(0).setDepth(-19),
  )
  const animate = decorClock()
  let simplified = false
  return (time: number, camera: number) => {
    let front = 0
    for (const { speed, tiles } of strips) {
      const x = Math.round((origin - camera * speed) % span)
      front = x > 0 ? x - span : x
      tiles.forEach((tile, i) => tile.setX(front + i * span))
    }
    const saving = scene.registry.get('powerSave') === true
    if (saving !== simplified) {
      simplified = saving
      streams.forEach(({ image }, i) => {
        if (i % 3) image.setVisible(!saving)
      })
      motes.forEach((node, i) => {
        if (i % 3) node.setVisible(!saving)
      })
      birds.forEach((node) => node.setVisible(!saving))
    }
    if (!animate(time, saving)) return
    streams.forEach(({ x, top, image }, i) => {
      if (saving && i % 3) return
      const v = (i * 0.41 + time * 0.92) % 1
      const u = (front + x * ratio + span) % span
      image
        .setPosition(Math.round(u), Math.round((top + v * 46) * ratio))
        .setAlpha(Math.sin(v * Math.PI) * 0.68 * detail.particles)
    })
    motes.forEach((m, i) => {
      if (saving && i % 3) return
      const y = (height + i * 57 - (theme === 6 ? -3 : 1) * ((time * (5 + (i % 5))) % height)) % height
      const x =
        (((i * 173 - camera * 0.48 + time * (6 + (i % 7)) + Math.sin(i + time) * 5) % width) + width) % width
      m.setPosition(Math.round(x), Math.round(y)).setAlpha(
        (0.48 + Math.sin(i * 3 + time * 1.5) * 0.41) * detail.particles,
      )
    })
    if (saving) return
    birds.forEach((bird, i) => {
      const x = ((time * 9 + width * 0.2) % (width + 120)) - 55 + i * 10
      const y = height * 0.25 + Math.sin(time + i) * 2 + Math.abs(i - 2) * 5
      const dy = Math.round(Math.sin(time * 5 + i * 2))
      bird.clear().fillStyle(0x234677, 0.63 * detail.ambient)
      bird.fillRect(-3, dy, 2, 1).fillRect(-1, 1, 2, 1).fillRect(1, dy, 2, 1)
      bird.setPosition(Math.round(x), Math.round(y))
    })
  }
}
