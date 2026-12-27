import type { GameObjects, Scene } from 'phaser'
import { zones, type Zone } from '../game/courses/showdownPatterns.ts'
import type { Enemy } from '../game/enemies.ts'
import type { Run } from '../game/run.ts'

type Pen = GameObjects.Graphics
const navy = 0x29234d,
  danger = 0xff3c59,
  honey = 0xffde6d,
  light = 0xffffdd

function box(g: Pen, color: number, x: number, y: number, w: number, h: number, alpha = 1) {
  if (w > 0 && h > 0)
    g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function star(g: Pen, x: number, y: number, color: number) {
  box(g, color, x - 2, y, 5, 1)
  box(g, color, x, y - 2, 1, 5)
  box(g, light, x, y, 1, 1)
}

// Solid lines and bright cores mean damage. Dashed, translucent markers are safe
// until they fill. Bounds and progress come from the same clock as collisions.
function hazard(g: Pen, zone: Zone, t: number) {
  const { x, y, w, h, kind, charge } = zone
  if (kind === 'bolt') {
    const size = charge < 1 ? Math.round(3 + (w / 2 - 3) * charge) : w / 2
    const cx = x + w / 2,
      cy = y + h / 2
    // The outline remains visible on bright sky and dark sunset stages.
    for (let i = 0; i < 3; i++) {
      const r = size - i * 2
      const color = [navy, charge < 1 ? honey : danger, charge < 1 ? navy : 0xff9624][i]
      box(g, color, cx - r, cy - r / 2, r * 2, r)
      box(g, color, cx - r / 2, cy - r, r, r * 2)
      box(g, color, cx - r + 2, cy - r + 2, r * 2 - 4, r * 2 - 4)
    }
    if (charge >= 1) star(g, cx + Math.sin(20 * t), cy, honey)
    else box(g, honey, cx - 1, cy - 1, 2, 2)
    return
  }
  const vertical = h > w
  const color = kind === 'ice' ? 0x50caff : kind === 'tide' ? 0x08ded6 : danger
  if (charge < 1) {
    const flash = 0.5 + 0.5 * Math.sin(t * 22)
    box(g, color, x, y, w, h, 0.12 + 0.16 * charge)
    const pulseColor = flash < 0.45 ? honey : light
    const length = vertical ? h : w
    for (let i = Math.floor(28 * t) % 10; i < length; i += 10) {
      for (const side of [0, 1]) {
        const xx = vertical ? x + side * (w - 2) : x + i
        const yy = vertical ? y + i : y + side * (h - 2)
        box(g, navy, xx, yy, vertical ? 3 : 6, vertical ? 6 : 3, 0.84)
        box(g, pulseColor, xx, yy, vertical ? 2 : 5, vertical ? 5 : 2)
      }
    }
    if (kind === 'beam' || kind === 'ice') {
      const u = vertical ? x + w / 2 : 23
      const v = vertical ? 55 : y + h / 2
      box(g, navy, u - 3, v - 6, 7, 13)
      box(g, pulseColor, u - 1, v - 4, 3, 5)
      box(g, danger, u - 1, v + 3, 3, 2)
    }
    return
  }
  if (kind === 'tide') {
    box(g, 0x1268ab, x, y, w, h, 0.73)
    box(g, color, x, y, w, 5, 0.9)
    for (let i = 0; i < w; i += 8) {
      const ripple = Math.sin(i * 0.1 + t * 9) * 2
      box(g, light, x + i, y + ripple, 8, 2)
      if (h > 12) box(g, color, x + i, y + 6 + ((((i * 17 - t * 28) % h) + h) % h), 3, 1, 0.66)
    }
    return
  }
  box(g, navy, x, y, w, h, 0.48)
  box(g, color, x + 1, y + 1, w - 2, h - 2, 0.65)
  if (kind === 'ice') {
    box(g, light, x + 1, y, 2, h)
    box(g, light, x + w - 3, y, 2, h)
    for (let i = 0; i < h; i += 12) {
      box(g, 0xb3fffb, x + 3, y + i, 3, 5, 0.82)
      box(g, 0xb3fffb, x + w - 6, y + i + 5, 3, 4, 0.82)
      if (w >= 24) star(g, x + 8 + ((i * 13) % (w - 16)), y + ((i + t * 37) % h), 0xaefffb)
    }
    return
  }
  // Alternate wide energy poles and a thin white centre.
  if (vertical) {
    box(g, honey, x + w * 0.25, y, w * 0.5, h, 0.92)
    box(g, light, x + w * 0.5 - 1, y, 3, h)
  } else {
    box(g, honey, x, y + h * 0.25, w, h * 0.5, 0.92)
    box(g, light, x, y + h * 0.5 - 1, w, 3)
  }
}

function shield(g: Pen, enemy: Enemy, t: number) {
  const rx = enemy.radius + 6,
    ry = enemy.height * 0.5 + 6
  const cx = Math.round(enemy.x),
    cy = Math.round(enemy.y - enemy.height * 0.5)
  // A pixel-stepped shell is easier to read than a tinted sprite on a red stage.
  for (let i = -Math.round(ry); i <= ry; i += 2) {
    const edge = Math.round(rx * Math.sqrt(Math.max(0, 1 - (i / ry) ** 2)))
    box(g, danger, cx - edge, cy + i, edge * 2 + 1, 2, 0.24)
    for (const side of [-1, 1]) {
      const u = cx + edge * side
      box(g, navy, u - 2, cy + i, 5, 3, 0.85)
      box(g, danger, u - 1, cy + i, 3, 2)
      if ((i + Math.floor(t * 30)) % 18 === 0) star(g, u, cy + i, honey)
    }
  }
  for (const side of [-1, 1]) box(g, danger, cx - rx * 0.38, cy + side * ry - 1, rx * 0.76, 3)
}

export function attachShowdowns(scene: Scene, run: Run): (t: number) => void {
  if (!run.level.rules || !['boss', 'survive'].includes(run.level.mode)) return () => {}
  const fields = scene.add.graphics().setDepth(3.5)
  const crowns = scene.add.graphics().setDepth(4.6)
  const leaders = run.enemies
    .filter((e) => e.spawn.champion)
    .map((enemy) => ({
      enemy,
      badge: enemy.kind === 'skull' ? undefined : scene.add.image(0, 0, 'tokens', 7).setScale(0.92).setDepth(4.8),
    }))
  return (t: number) => {
    fields.clear()
    crowns.clear()
    for (const area of zones(run)) hazard(fields, area, t)
    for (const { enemy, badge } of leaders) {
      const cap = enemy.spawn.champion!.hp
      const visible = enemy.hp > 0 && !enemy.intangible
      const x = Math.round(enemy.x),
        y = Math.round(enemy.top)
      badge
        ?.setVisible(visible && !enemy.warning)
        .setPosition(x, y - (enemy.guarded ? 17 : 11) + Math.round(Math.sin(4 * t)))
      if (!visible) continue
      // A broken guard stays harmless for 1.35 s. Sparks draw inwards
      // before the solid shell returns, even if the player is still airborne.
      if (enemy.counterUntil > t && enemy.stunnedUntil > t) {
        const left = enemy.stunnedUntil - t
        for (let i = 0; i < 12; i++) {
          const angle = t * 2 + (Math.PI * i) / 6
          const u = x + Math.cos(angle) * (enemy.radius + 6 + left * 8)
          const v = y + enemy.height / 2 + Math.sin(angle) * (enemy.height / 2 + 7 + left * 8)
          star(crowns, u, v, left < 0.85 ? danger : honey)
        }
      }
      if (enemy.guarded && enemy.kind !== 'skull') shield(crowns, enemy, t)
      const left = x - Math.floor((cap * 5) / 2)
      const rowY = y - (enemy.guarded || enemy.warning ? 29 : 23)
      box(crowns, navy, left - 1, rowY - 1, cap * 5 + 1, 5)
      for (let j = 0; j < cap; j++) {
        box(crowns, j < enemy.hp ? (enemy.guarded ? danger : honey) : 0x495074, left + 5 * j, rowY, 4, 3)
      }
    }
  }
}
