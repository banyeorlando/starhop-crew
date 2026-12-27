import type { Scene } from 'phaser'
import { pulseAt } from '../game/courses/arena.ts'
import type { Run } from '../game/run.ts'

/** The warning, shield and sweep all read the same simulation clock as the hit tests. */
export function attachArena(scene: Scene, r: Run) {
  const g = scene.add.graphics().setDepth(5)
  const marker = scene.add.image(0, 0, 'tokens', 7).setDepth(5)
  return (time: number) => {
    g.clear()
    marker.setVisible(false)
    if (!r.level.rules || r.exitOpen) return
    const state = r.custom
    for (const [index, e] of r.enemies.entries()) {
      if (!e.hp || index < state.first || index >= state.last) continue
      const x = Math.round(e.x),
        y = Math.round(e.top - 9)
      if (state.enterAt > time) {
        const weight = 0.54 + Math.cos(time * 16) * 0.27
        g.fillStyle(0xa2fffc, weight)
        g.fillRect(x - 14, e.y - 1, 28, 2)
        for (let j = 0; j < 5; j++) g.fillRect(x - 12 + 6 * j, y + Math.round((time * 31 + j * 17) % 26), 2, 4)
      } else if (index === state.marked) {
        marker.setVisible(true).setPosition(x, y - 3 + Math.round(2 * Math.sin(time * 7)))
        if (state.turnAt > time) {
          const remaining = (state.turnAt - time) / state.turnPeriod
          g.fillStyle(0x241738, 1).fillRect(x - 12, Math.round(e.y), 24, 5)
          g.fillStyle(remaining < 0.25 ? 0xff825e : 0xffe548, 1).fillRect(
            x - 11,
            Math.round(e.y) + 1,
            Math.ceil(22 * remaining),
            3,
          )
        } else g.fillStyle(0xffe548, 0.94).fillRect(x - 10, Math.round(e.y), 20, 2)
      } else if (state.marked >= 0) {
        const w = e.radius + 6,
          h = e.height + 6
        g.fillStyle(0x793ad9, 0.3).fillRoundedRect(x - w, y + 5, w * 2, h, 6)
        g.lineStyle(1.5, 0xc595ff, 0.93).strokeRoundedRect(x - w, y + 5, w * 2, h, 6)
        g.fillStyle(0xe8d2ff, 0.85).fillRect(x - w + 3, y + 10, 5, 2)
        if (index === state.turnNext && state.turnAt > time && state.turnAt - time <= 0.8) {
          // The next enemy still has its shield. Flashes at the feet preview
          // the landing point while the gold marker stays on the current one.
          const dx = 4 + Math.round(Math.sin(time * 17) * 2)
          g.fillStyle(0xffed82, 1)
          for (const side of [-1, 1]) {
            for (let n = 0; n < 4; n++) {
              g.fillRect(x + side * (dx + n) - 1, Math.round(e.y) - n, 2, 2)
            }
          }
        }
      } else if (state.reviveAt > time) {
        const hurry = state.reviveAt - time < 1
        g.fillStyle(hurry ? 0xff6749 : 0x68ffe8, 1)
          .fillRect(x - 8, y, 16, 2)
          .fillRect(x - 3, y + 2, 6, 2)
      }
    }
    if (!state.pulse) return
    const { left, right, y, warning, active } = pulseAt(time, state.pulse)
    if (!warning && !active) return
    if (active) {
      g.fillStyle(0xff492b, 0.42).fillRect(left, y - 6, right - left, 13)
      g.fillStyle(0xff4f58, 1).fillRect(left, y - 2, right - left, 5)
      g.fillStyle(0xfffada, 1).fillRect(left, y - 1, right - left, 2)
    } else {
      g.fillStyle(0x89214e, 0.48).fillRect(left, y - 1, right - left, 3)
      g.fillStyle(0xffc559, 0.9)
      for (let x = left; x < right; x += 12) g.fillRect(x, y, 7, 1)
    }
    for (const end of [left, right]) {
      g.fillStyle(0x2a1939, 1).fillRect(end - 5, y - 8, 10, 17)
      g.fillStyle(active ? 0xfffe90 : 0xff4763, 1).fillRect(end - 3, y - 6, 6, 13)
    }
  }
}
