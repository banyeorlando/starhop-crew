import type { Scene } from 'phaser'
import type { PictureTarget } from './assets.ts'
import type { BayWorld } from '../game/bay/index.ts'
import { sites } from '../game/harbor.ts'
import type { Fight } from '../game/infinite/fight.ts'
import { asset } from './resources.ts'
import type { Scenery } from '../game/devices.ts'

export function preloadFleet(scene: PictureTarget) {
  for (const name of ['parcel', 'boat']) scene.load.image('fleet/' + name, asset('fleet/' + name + '.png'))
  scene.load.spritesheet('fleet/sites', asset('fleet/sites.png'), { frameWidth: 120, frameHeight: 112 })
}

export function harborLayout(mode: Scenery) {
  if (mode === 'full')
    return {
      plots: [
        [38, 213],
        [162, 215],
        [271, 212],
        [393, 213],
      ],
      scale: 0.8,
      alpha: 0.92,
      boat: { x: 242, y: 167, drift: 52, scale: 0.82, alpha: 1 },
    }
  // Keep the town on the far shore. Leave the dock free for the crew and their signs.
  return {
    plots: [
      [136, 163],
      [179, 163],
      [222, 163],
      [265, 163],
    ],
    scale: 0.4,
    alpha: mode === 'simple' ? 0 : 0.44,
    boat: { x: 334, y: 181, drift: 24, scale: 0.43, alpha: 0.43 },
  }
}
export function portArt(scene: Scene, w: BayWorld, mode: Scenery) {
  const f = w.harbor
  if (!f) return
  const dock = w.room.id === 'port'
  const { plots, scale, alpha, boat } = harborLayout(mode)
  const enabled = dock && f.rank > 0 && alpha > 0
  if (enabled) {
    if (mode === 'soft') {
      const shore = scene.add.graphics().setDepth(-15.5)
      for (let x = 107; x < 295; x += 3) {
        const edge = Math.max(0, Math.abs(x - 201) - 77)
        const y = 160 + Math.round(Math.sin(x * 0.13) + Math.cos(x * 0.21) + edge * 0.45)
        shore.fillStyle(0x436e92, 0.42).fillRect(x, y, 3, Math.max(1, 169 - y))
        shore.fillStyle(0x558790, 0.52).fillRect(x, y, 3, 2)
      }
    }
    for (const [i, key] of sites.entries()) {
      const level = f.save.sites[key]
      const [x, y] = plots[i]
      if (level)
        scene.add
          .image(x, y, 'fleet/sites', i * 3 + level)
          .setOrigin(0.5, 1)
          .setDepth(-12)
          .setScale(scale)
          .setAlpha(alpha)
    }
  }
  const ship =
    enabled && f.save.sites.dock === 2
      ? scene.add
          .image(boat.x, boat.y, 'fleet/boat')
          .setScale(boat.scale)
          .setAlpha(boat.alpha)
          .setDepth(-15)
          .setOrigin(0.5, 1)
      : undefined
  const target = w.marker
  const parcel = target
    ? scene.add.image(target.x, target.y, 'fleet/parcel').setOrigin(0.5, 1).setDepth(4.6).setScale(0.84)
    : undefined
  const wind = w.updraft
  const fx = scene.add.graphics().setDepth(4.5)
  return (t: number) => {
    fx.clear()
    if (ship)
      ship.setPosition(
        boat.x + Math.round(Math.sin(t * 0.28) * boat.drift),
        boat.y + Math.round(Math.sin(t * 2) * 2),
      )
    if (target && parcel) {
      parcel.setVisible(!!w.marker)
      if (w.marker) {
        const y = target.y + Math.round(Math.sin(t * 5) * 2)
        parcel.setY(y - 3)
        fx.fillStyle(0xffde45, 0.19).fillCircle(target.x, y - 13, 19)
        fx.fillStyle(0xfff5b7, 1)
          .fillRect(target.x - 1, y - 37, 3, 7)
          .fillRect(target.x - 1, y - 28, 3, 3)
        for (let i = 0; i < 5; i++) {
          const a = t * 2 + i * 1.2566
          fx.fillRect(target.x + Math.round(Math.cos(a) * 17), y - 14 + Math.round(Math.sin(a) * 12), 2, 2)
        }
      }
    }
    if (wind) {
      fx.fillStyle(0xa9fff4, 0.14).fillRect(wind.x - 18, wind.y - 136, 36, 136)
      for (let i = 0; i < 10; i++) {
        const y = wind.y - Math.floor((t * 83 + i * 14) % 131)
        const x = wind.x + Math.round(Math.sin(i * 17 + t) * 10)
        fx.fillStyle(0xdbffff, 0.92)
        for (let j = -3; j <= 3; j++) fx.fillRect(x + j, y + Math.abs(j), 1, 2)
      }
    }
    if (w.run.aids?.guards && w.run.status === 'playing') {
      const x = Math.round(w.run.x),
        y = Math.round(w.run.y) - 14
      fx.lineStyle(1, 0xffdc72, 0.7).strokeCircle(x, y, 18)
    }
  }
}

export function fortification(scene: Scene, fight: Fight) {
  const g = scene.add.graphics().setDepth(6.1)
  const r = fight.run
  return () => {
    g.clear()
    if (r.status !== 'playing') return
    const t = r.elapsed
    const x = Math.round(r.x),
      y = Math.round(r.y - 13)
    if (r.invincible) {
      g.fillStyle(0x58ffff, 0.22).fillCircle(x, y, 20)
      g.lineStyle(1, 0xbefff2, 0.86).strokeCircle(x, y, 20)
      for (let i = 0; i < 8; i++) {
        const q = t * 2 + (i * Math.PI) / 4
        g.fillStyle(0xfffeab, 1).fillRect(x + Math.round(20 * Math.cos(q)), y + Math.round(20 * Math.sin(q)), 2, 2)
      }
    }
    for (let j = 0; j < (r.aids?.guards ?? 0); j++) {
      const a = t * 3 + j * Math.PI
      const u = x + Math.round(Math.cos(a) * 17),
        v = y + Math.round(Math.sin(a) * 12)
      g.fillStyle(0x181a50)
        .fillRect(u - 3, v - 3, 7, 7)
        .fillStyle(0xffd455)
        .fillRect(u - 2, v - 2, 5, 5)
      g.fillStyle(0xfffada).fillRect(u - 1, v - 1, 2, 2)
    }
    if (fight.power.magnet) {
      for (const [i, f] of r.level.fruitSpots.entries()) {
        if (r.collected.has(i) || Math.abs(f.x - x) > 52 || Math.abs(f.y - y) > 52 || !r.canReach(f)) continue
        const a = (t * 4) % 1
        g.fillStyle(0xfff7b7, 0.85).fillRect(
          Math.round(f.x * (1 - a) + x * a),
          Math.round(f.y * (1 - a) + y * a),
          2,
          2,
        )
      }
    }
  }
}
