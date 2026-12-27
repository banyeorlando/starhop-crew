import { STEP } from './run.ts'
import type { Point } from './schema.ts'

// requestAnimationFrame schedules rendering. Simulation always consumes the
// original 120 fixed steps per second, including for demos and input tapes.
export const gameFps = { target: 120, limit: 0, forceSetTimeOut: false, smoothStep: false }
export const frameSeconds = (ms: number) => Math.max(0, Math.min(1 / 15, ms / 1000))

export class FixedClock {
  private fraction = 0
  private target?: Point
  private x = 0
  private y = 0

  clear() {
    this.fraction = 0
    this.target = undefined
  }

  advance(seconds: number) {
    const total = this.fraction + seconds / STEP
    const ticks = Math.floor(total + 1e-8)
    this.fraction = Math.max(0, total - ticks)
    return ticks
  }

  capture(player: Point) {
    this.target = player
    this.x = player.x
    this.y = player.y
  }

  // Interpolate only a continuous movement of the same character. A jump
  // through a portal, respawn, seek or room change must snap immediately.
  position(player: Point): Point {
    const dx = player.x - this.x
    const dy = player.y - this.y
    if (player !== this.target || Math.abs(dx) > 8 || Math.abs(dy) > 8) return player
    return { x: this.x + dx * this.fraction, y: this.y + dy * this.fraction }
  }
}

// Phaser's raw rAF estimate includes callbacks skipped by its frame limiter.
// Sample the game updates actually presented instead.
export class FrameRate {
  private start = -1
  private last = 0
  private count = 0

  reset() {
    this.start = -1
    this.count = 0
  }

  sample(ms: number) {
    if (this.start < 0 || ms - this.last > 500 || ms < this.last) {
      this.start = this.last = ms
      this.count = 0
      return
    }
    this.last = ms
    this.count++
    const elapsed = ms - this.start
    if (elapsed < 999) return
    const fps = Math.round((1000 * this.count) / elapsed)
    this.start = ms
    this.count = 0
    return fps
  }
}

export function renderLimit(limit: number, idle: boolean) {
  return idle ? 30 : limit
}
