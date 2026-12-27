import type { Scene } from 'phaser'
import { menuLayout, type Viewport } from '../ui/layout.ts'
import { heroKey, heroes, type Hero } from '../game/heroes.ts'
import { plant, terrain } from './landscape.ts'

export function home(scene: Scene, view: Viewport, hero: Hero) {
  const { width, height } = view
  const { compact, cliffY, rightY, left, right, heroScale: size, positions } = menuLayout(view)
  const scale = compact ? 1 : 2
  const cols = Math.ceil(left / (16 * scale)) + 1
  const rows = Math.ceil((height - rightY) / (16 * scale)) + 2
  const topScale = Math.min(1.25, width / 490)

  plant(scene, 8, 'canopy', 0, 0, topScale).setOrigin(0).setDepth(1)
  plant(scene, 8, 'canopy', width, 0, topScale * 0.86)
    .setOrigin(1, 0)
    .setFlipX(true)
    .setDepth(1)
  plant(scene, 8, 'tree', left - (compact ? 86 : 141), cliffY + 3, compact ? 0.88 : 1.28)
  plant(scene, 8, 'bush', left - 94, cliffY + 4, 1.16)
  plant(scene, 8, 'thicket', left - 116, cliffY + 4)
  plant(scene, 8, 'shrub', right + 101, rightY + 3, 1.55)
  plant(scene, 8, 'bush', right + 138, rightY + 3, 1.36)
  plant(scene, 8, 'fern', right + 114, rightY + 3, 1.3)
  for (let x = left - 290; x > -145; x -= 162) {
    plant(scene, 8, 'hedge', x, cliffY + 40, 1.1)
    plant(scene, 8, 'hedge', width - x, rightY + 48, 1.17)
  }
  for (let x = left - 72; x > -72; x -= 128) {
    plant(scene, 8, 'tufts', x, cliffY + 1)
    plant(scene, 8, 'tufts', width - x, rightY + 1)
  }
  for (const [x, y] of [
    [left - 17, cliffY],
    [left - 107, cliffY],
    [right + 24, rightY],
    [right + 124, rightY],
  ]) {
    plant(scene, 8, 'daisy', x, y + 1)
  }
  plant(scene, 8, 'mushroom', left - 132, cliffY + 2, 1.25)
  plant(scene, 8, 'mushroom', right + 93, rightY + 2)
  plant(scene, 8, 'sprout', right + 68, rightY + 2)
  terrain(scene, 0, left - cols * 16 * scale, cliffY, cols, rows, scale)
  terrain(scene, 0, right, rightY, cols, rows, scale)
  for (const [edge, y, side] of [
    [left, cliffY, -1],
    [right, rightY, 1],
  ]) {
    plant(scene, 8, 'vine', edge + 3 * side, y + 11, 1.1)
      .setOrigin(0.5, 0)
      .setDepth(2)
    plant(scene, 8, 'ivy', edge + 53 * side, y + scale * 12)
      .setOrigin(0.5, 0)
      .setDepth(2)
  }
  plant(scene, 8, 'hedge', left - 168, height + 58).setDepth(4)
  plant(scene, 8, 'hedge', right + 170, height + 60).setDepth(4)

  const party = [hero, ...(Object.keys(heroes) as Hero[]).filter((id) => id !== hero)]
  positions.forEach((x, i) => {
    const y = i < 2 ? cliffY : rightY
    const id = heroKey(party[i], 'idle')
    scene.add.ellipse(x, y, 20 * size, 3 * size, 0x1c2442, 0.38).setDepth(2)
    const member = scene.add
      .sprite(x, y + 1, id)
      .setOrigin(0.5, 1)
      .setDepth(3)
      .setScale(size)
      .setFlipX(i >= 2)
    member.play({ key: id, startFrame: i * 2 })
  })
  const marker = scene.add
    .image(positions[0], cliffY - 33 * size, 'emblem')
    .setScale(size * 0.7)
    .setDepth(4)
  scene.tweens.add({ targets: marker, y: marker.y - 4, duration: 920, ease: 'Sine.inOut', repeat: -1, yoyo: true })
  const wisp = scene.add.graphics().setDepth(-19)
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 4600,
    repeat: -1,
    onUpdate: (tween) => {
      const u = tween.getValue() ?? 0
      wisp.clear()
      if (u > 0.38) return
      const x = width * 0.83 - u * width * 1.4,
        y = 12 + u * height * 0.55
      for (let j = 0; j < 34; j++)
        wisp
          .fillStyle(0xfff0b4, (1 - j / 34) * Math.sin((u * Math.PI) / 0.38))
          .fillRect(Math.round(x + j), Math.round(y - 0.38 * j), 2, j < 4 ? 2 : 1)
    },
  })
}
