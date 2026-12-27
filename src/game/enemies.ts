import type { Point } from './levels.ts'

// Horizontal half-width and height of the vulnerable body, independent of
// transparent borders and wings. Spawn coordinates refer to an enemy's feet.
export const bodies = {
  mushroom: [10, 16],
  slime: [14, 20],
  snail: [12, 18],
  chicken: [10, 24],
  pig: [12, 22],
  bunny: [10, 26],
  duck: [11, 25],
  radish: [11, 23],
  rino: [18, 24],
  bird: [10, 21],
  bat: [10, 21],
  bee: [10, 22],
  fatBird: [14, 33],
  ghost: [11, 22],
  turtle: [14, 17],
  chameleon: [11, 25],
  plant: [11, 30],
  trunk: [12, 24],
  rock: [15, 25],
  skull: [17, 23],
} as const
export type EnemyKind = keyof typeof bodies
export interface Spawn extends Point {
  kind: EnemyKind
  range: number
  phase: number
  champion?: { hp: number; scale: number; guardOnHit?: number; motion: (enemy: Enemy, time: number) => void }
}
export interface Projectile extends Point {
  sheet: string
  size: number
}

const speeds: Partial<Record<EnemyKind, number>> = {
  mushroom: 26,
  slime: 21,
  snail: 17,
  chicken: 54,
  pig: 41,
  bunny: 37,
  duck: 32,
  radish: 43,
  rino: 87,
  bird: 56,
  bat: 67,
  ghost: 33,
  rock: 25,
}

export class Enemy {
  readonly spawn: Spawn
  readonly kind: EnemyKind
  readonly radius: number
  readonly height: number
  hp: number
  x: number
  y: number
  facing = -1
  pose = 'idle'
  guarded = false
  warning = false
  intangible = false
  stunnedUntil = -1
  counterUntil = -1
  shot?: Projectile

  constructor(spawn: Spawn) {
    this.spawn = spawn
    this.kind = spawn.kind
    this.x = spawn.x
    this.y = spawn.y
    this.hp = spawn.champion?.hp ?? (this.kind === 'skull' ? 3 : 1)
    const scale = spawn.champion?.scale ?? 1
    this.radius = Math.round(bodies[this.kind][0] * scale)
    this.height = Math.round(bodies[this.kind][1] * scale)
    this.update(0)
  }

  get top() {
    return this.y - this.height
  }

  stomp(time: number) {
    if (!this.hp || this.guarded || this.intangible || this.stunnedUntil > time) return false
    this.hp--
    const counter = this.spawn.champion?.guardOnHit
    if (counter && this.hp) this.counterUntil = time + counter
    this.stunnedUntil = time + (this.hp ? (counter ? 1.35 : 1.05) : 0.25)
    this.pose = 'hit'
    this.shot = undefined
    this.warning = false
    return true
  }

  update(time: number) {
    if (!this.hp) return
    const { x, y, range, phase } = this.spawn
    const t = time + phase
    const speed = speeds[this.kind] ?? 0
    this.x = x
    this.y = y
    this.shot = undefined
    this.warning = this.guarded = this.intangible = false
    this.pose = 'idle'
    if (speed && range) {
      const distance = (speed * t + range) % (4 * range)
      this.x = x + Math.abs(distance - range * 2) - range
      this.facing = distance < range * 2 ? -1 : 1
      this.pose = 'run'
    }
    switch (this.kind) {
      case 'duck':
      case 'bunny': {
        const jump = t % (this.kind === 'duck' ? 2.6 : 1.94)
        this.pose = 'idle'
        if (jump < 0.86) {
          this.y -= Math.sin((Math.PI * jump) / 0.86) * (this.kind === 'duck' ? 31 : 45)
          this.pose = jump < 0.43 ? 'jump' : 'fall'
        }
        break
      }
      case 'bird':
      case 'bat':
      case 'ghost':
        this.y += Math.sin(t * (this.kind === 'bat' ? 3 : 2.3)) * (this.kind === 'bird' ? 12 : 26)
        this.intangible = this.kind === 'ghost' && t % 3.8 > 2.42
        this.pose = 'idle'
        break
      case 'fatBird': {
        const stage = t % 3.4
        this.warning = stage > 0.72 && stage < 1.32
        const height = stage < 1.32 ? 1 : stage < 1.7 ? (1.7 - stage) / 0.38 : Math.max(0, stage - 2.4)
        this.y -= height * 95
        this.pose = stage < 1.32 || stage > 2.4 ? 'idle' : stage < 1.7 ? 'fall' : 'ground'
        break
      }
      case 'turtle':
        this.guarded = t % 3.6 < 1.8
        this.pose = this.guarded ? 'spikes' : 'idle'
        this.warning = t % 3.6 > 3.16
        break
      case 'chameleon': {
        const cycle = t % 2.8
        this.warning = cycle < 0.47
        if (cycle > 0.22 && cycle < 0.72) this.pose = 'attack'
        if (cycle > 0.52 && cycle < 0.66) this.shot = { x: x - 39, y: y - 14, sheet: 'tongue', size: 14 }
        break
      }
      case 'plant':
      case 'bee':
      case 'trunk': {
        const cycle = t % (this.kind === 'bee' ? 2.3 : 3.2)
        const down = this.kind === 'bee'
        if (down) this.y += 5 * Math.cos(t * 3)
        this.warning = cycle < 0.62
        if (cycle > 0.38 && cycle < 0.82) this.pose = 'attack'
        if (cycle > 0.62 && cycle < (down ? 1.62 : 1.9)) {
          const distance = (cycle - 0.62) * (down ? 124 : 100)
          this.shot = {
            sheet: this.kind,
            size: 5,
            x: down ? x : x - 19 - distance,
            y: down ? y + distance : y - 16,
          }
        }
        break
      }
      case 'skull': {
        const cycle = t % 4
        this.guarded = cycle < 1.65
        this.warning = cycle > 3.45
        this.pose = this.guarded ? 'shield' : 'idle'
        this.x = x + Math.sin((t * Math.PI) / 2) * range
        this.y -=
          12 + (this.guarded ? 52 : 13) * Math.sin(Math.PI * (this.guarded ? cycle / 1.65 : (cycle - 1.65) / 2.35))
        if (cycle > 0.65 && cycle < 1.65) {
          this.shot = { x: x + range, y: y - 59 + (cycle - 0.65) * 102, sheet: 'ember', size: 6 }
        }
        break
      }
    }
    this.spawn.champion?.motion(this, t)
    if (this.counterUntil > time) {
      this.guarded = true
      if (this.kind === 'skull') this.pose = 'shield'
    }
    if (this.stunnedUntil > time) {
      this.pose = 'hit'
      this.guarded = false
      this.warning = this.counterUntil > time && this.stunnedUntil - time < 0.85
      this.shot = undefined
    }
  }
}
