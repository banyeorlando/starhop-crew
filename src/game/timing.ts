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

// Observe whole seconds of active play. Reduce decoration first, then
// constrain rendering. Recovery probes are deliberately rare to avoid jumps.
export class FrameBudget {
  cap: 0 | 30 | 60 = 0
  reduced = false
  private peak = 60
  private strained = 0
  private steady = 0

  reset() {
    this.peak = 60
    this.cap = 0
    this.reduced = false
    this.strained = this.steady = 0
  }
  observe(fps: number, stalls: number) {
    if (!this.cap) this.peak = Math.max(this.peak, Math.min(165, fps))
    const target = this.cap || this.peak
    const slow = fps < target * 0.76 || stalls >= 3 || (this.cap !== 30 && fps < 49)
    if (slow) {
      this.steady = 0
      this.strained++
      if (this.strained >= 2) this.reduced = true
      if (this.strained >= 4) {
        this.cap = this.cap === 0 && fps >= 46 ? 60 : 30
        this.strained = 0
      }
    } else {
      this.strained = 0
      if (fps >= target * 0.91 && stalls === 0) this.steady++
      else this.steady = 0
      if (this.cap && this.steady >= 28) {
        this.cap = this.cap === 30 ? 60 : 0
        this.peak = 60
        this.steady = 0
      } else if (!this.cap && this.steady >= 6) this.reduced = false
    }
  }
}

export function renderLimit(limit: number, idle: boolean) {
  return idle ? 30 : limit
}

// Optional background animation only. Collision geometry, hints, warnings
// and the player always update at the normal simulation and presentation rate.
export function decorClock() {
  let last = -Infinity
  return (time: number, reduced: boolean) => {
    if (reduced && time >= last && time - last < 1 / 15 - 1e-6) return false
    last = time
    return true
  }
}

type Activity = 'home' | 'waiting' | 'playing' | 'preview' | 'menu'
export function idleRendering(activity: Activity, quietMs: number) {
  return activity === 'menu' || ((activity === 'home' || activity === 'waiting') && quietMs >= 12000)
}
