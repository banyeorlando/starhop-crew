import { Enemy } from './enemies.ts'
import type { Hazard, Level, Platform, Point } from './levels.ts'

export const STEP = 1 / 120
export const FLAG_RADIUS = 11
export const FLAG_HEIGHT = 45
export function terminalRadius(level: Level) {
  return level.mode === 'trail' || (level.mode === 'tower' && !level.tokens.length) ? 20 : 14
}
export const PLAYER_HALF = 7
const GRAVITY = 930
const SPEED = 152
const JUMP = 348
const TAP_JUMP = 252
const BOOST = 478
const FALL_LIMIT = 288

export interface Controls {
  axis: number
  pressed: boolean
  held: boolean
  drop?: boolean
}
// Bonuses are attached to a single adventure room, never to the shared level.
export interface Aids {
  hearts: number
  capacity: number
  magnet: number
  jumps: number
  guards: number
  ropes: number
}
export interface Surface extends Platform {
  homeX: number
  homeY: number
  age: number
}

export type Cue =
  'jump' | 'flip' | 'land' | 'spring' | 'fruit' | 'flag' | 'hurt' | 'finish' | 'stomp' | 'key' | 'open' | 'warning'
export interface RunEvent extends Point {
  type: Cue
  reason?: 'token' | 'airJump'
}

export function sawX(hazard: Hazard & { kind: 'saw' }, time: number) {
  return hazard.x + hazard.travel * Math.sin(time * 2.35)
}

export function firePhase(hazard: Hazard & { kind: 'fire' }, time: number) {
  return (time + hazard.phase) % 2.5
}

function approach(value: number, target: number, amount: number) {
  return value + Math.sign(target - value) * Math.min(Math.abs(target - value), amount)
}

// All positions are world pixels. The player's origin is the centre of its feet.
export class Run {
  readonly custom: Record<string, number> = {}
  readonly level: Level
  readonly platforms: Surface[]
  readonly enemies: Enemy[]
  readonly activated = new Set<number>()
  invincible = 0
  meteor?: Point
  private nextMeteor = 0.9
  readonly collected = new Set<number>()
  readonly events: RunEvent[] = []
  status: 'playing' | 'hurt' | 'lost' | 'finished' = 'playing'
  x: number
  y: number
  vx = 0
  vy = 0
  direction = 1
  readonly maxHearts: number
  readonly limit: number
  timedOut = false
  hearts: number
  checkpoint = false
  elapsed = 0
  flipTime = 0
  hurtTime = 0
  private on?: Surface
  private grace = 0
  private buffer = 0
  private canFlip = true
  private boosted = false
  private extra = 0
  readonly aids?: Aids

  constructor(level: Level, limit = 0, aids?: Aids) {
    this.limit = limit
    this.aids = aids && !limit ? { ...aids } : undefined
    this.maxHearts = limit > 0 ? 1 : (this.aids?.capacity ?? 3)
    this.hearts = this.aids?.hearts ?? this.maxHearts
    this.level = level
    this.enemies = level.enemies.map((spawn) => new Enemy(spawn))
    this.platforms = level.platforms.map((p) => ({ ...p, homeX: p.x, homeY: p.y, age: 0 }))
    this.x = level.start.x
    this.y = level.start.y
    this.on = this.platforms.find((p) => this.over(p) && p.y === this.y)
    level.rules?.prepare?.(this)
  }

  // Integrating STEP introduces sub-tick noise at exact second boundaries.
  // Snap scoring and deadlines to the fixed tick without changing replay physics.
  get clockTime() {
    return Math.round(this.elapsed / STEP) * STEP
  }

  get grounded() {
    return this.on !== undefined
  }
  get stableFloor() {
    return this.on?.kind === 'ground' || this.on?.kind === 'island'
  }

  // Relay abilities change the player's movement, never the room clock,
  // enemies, inventory, or checkpoints.
  launch(vy: number, canFlip = true) {
    this.on = undefined
    this.grace = this.buffer = this.flipTime = 0
    this.canFlip = canFlip
    this.boosted = true
    this.vy = vy
  }

  recall(point: Point) {
    const floor = this.platforms.find(
      (p) =>
        (p.kind === 'ground' || p.kind === 'island') &&
        p.y === point.y &&
        point.x + PLAYER_HALF > p.x &&
        point.x - PLAYER_HALF < p.x + p.width,
    )
    if (!floor) return false
    this.x = point.x
    this.y = point.y
    this.launch(0)
    this.vx = 0
    this.on = floor
    this.boosted = false
    return true
  }
  get exitOpen() {
    if (this.limit && this.collected.size !== this.level.fruitSpots.length) return false
    return this.objectiveComplete
  }
  get objectiveComplete() {
    const l = this.level
    if (l.rules?.exitOpen) return l.rules.exitOpen(this)
    if (l.mode === 'survive') return this.clockTime >= l.duration
    if (l.mode === 'arena' || l.mode === 'boss') return this.enemies.every((e) => e.hp === 0)
    return this.activated.size === l.tokens.length
  }

  get stars() {
    if (this.status !== 'finished') return 0
    return (
      1 + Number(this.collected.size === this.level.fruitSpots.length) + Number(this.hearts === this.maxHearts)
    )
  }

  tick(input: Controls, motion?: (run: Run) => void) {
    if (this.status === 'finished' || this.status === 'lost') return
    const wasOpen = this.exitOpen
    this.elapsed += STEP
    if (this.limit > 0 && this.clockTime > this.limit && this.status === 'playing') {
      this.status = 'lost'
      this.timedOut = true
      return
    }
    this.invincible = Math.max(0, this.invincible - STEP)
    for (const enemy of this.enemies) enemy.update(this.elapsed)
    this.updateMeteor()
    this.updatePlatforms()
    if (this.status === 'hurt') {
      this.hurtTime -= STEP
      if (this.hurtTime <= 0) this.respawn()
      return
    }

    this.flipTime = Math.max(0, this.flipTime - STEP)
    if (input.drop && this.on && this.on.kind !== 'ground') {
      this.on = undefined
      this.y += 2
      this.vy = 90
      this.grace = this.buffer = 0
    }
    this.grace = this.on ? 0.09 : Math.max(0, this.grace - STEP)
    this.buffer = input.pressed ? 0.115 : Math.max(0, this.buffer - STEP)
    if (this.on && this.aids) this.extra = this.aids.jumps
    if (this.buffer && (this.grace || this.canFlip || this.extra)) {
      const flip = !this.grace
      if (flip && !this.canFlip) this.extra--
      this.vy = flip ? -JUMP * 0.95 : -JUMP
      this.canFlip = !flip
      this.boosted = false
      this.flipTime = flip ? 0.3 : 0
      this.emit(flip ? 'flip' : 'jump', this, flip ? 'airJump' : undefined)
      this.on = undefined
      this.grace = this.buffer = 0
    }
    if (!this.boosted && !input.held && this.vy < -TAP_JUMP) this.vy = -TAP_JUMP

    if (input.axis) this.direction = Math.sign(input.axis)
    const acceleration = this.on ? 1740 : 1220
    this.vx = approach(this.vx, SPEED * input.axis, acceleration * STEP)
    this.level.rules?.beforeMove?.(this)
    motion?.(this)
    this.moveX()
    const before = this.y
    this.moveY()
    this.interact(before)
    if (!wasOpen && this.exitOpen) this.emit('open', this.level.goal)
  }

  private emit(type: Cue, at: Point = this, reason?: RunEvent['reason']) {
    this.events.push({ type, x: at.x, y: at.y, reason })
  }

  private over(p: Surface) {
    return this.x + PLAYER_HALF > p.x && this.x - PLAYER_HALF < p.x + p.width
  }

  private updatePlatforms() {
    for (const p of this.platforms) {
      if (p.kind === 'lift') {
        const last = p.x
        p.x = p.homeX + ((p.travel ?? 0) * (1 - Math.cos(this.elapsed * 2.2))) / 2
        if (p === this.on) this.x += p.x - last
      }
      if (p.kind === 'crumble' && (p === this.on || p.age)) {
        p.age += STEP
        if (p.age > 0.4) p.y = p.homeY + (p.age - 0.4) ** 2 * 510
        if (p.age > 2) {
          p.y = p.homeY
          p.age = 0
        }
      }
    }
  }

  private moveX() {
    const prev = this.x
    const edge = this.level.mode === 'trail' ? PLAYER_HALF : PLAYER_HALF + 5
    this.x = Math.max(edge, Math.min(this.level.width - edge, prev + this.vx * STEP))
    for (const p of this.platforms) {
      if (p.kind !== 'ground' || this.y <= p.y || !this.over(p)) continue
      if (prev + PLAYER_HALF <= p.x) this.x = p.x - PLAYER_HALF
      else if (prev - PLAYER_HALF >= p.x + p.width) this.x = p.x + p.width + PLAYER_HALF
      this.vx = 0
    }
  }

  private moveY() {
    const prev = this.y
    const wasStanding = this.on
    this.on = undefined
    this.vy = Math.min(490, this.vy + GRAVITY * STEP)
    this.y += this.vy * STEP
    if (this.level.mode !== 'trail' && this.level.mode !== 'tower' && this.y < 34) {
      this.y = 34
      this.vy = 0
    }
    if (this.vy < 0) return
    // Floating ledges can be crossed from below. Only the highest crossed top catches us.
    for (const p of this.platforms) {
      if (prev > p.y || this.y < p.y || !this.over(p) || p.age > 0.4) continue
      this.y = p.y
      this.on = p
    }
    if (this.on) {
      if (!wasStanding && this.vy > 120) this.emit('land')
      this.vy = this.flipTime = 0
      this.boosted = false
      this.canFlip = true
    }
  }

  private updateMeteor() {
    if (this.level.mode !== 'survive' || this.level.noMeteor) return
    if (this.clockTime >= this.level.duration || this.status === 'hurt') {
      this.meteor = undefined
      return
    }
    if (this.elapsed >= this.nextMeteor) {
      this.meteor = { x: this.x, y: -290 }
      this.nextMeteor += this.elapsed < 11 ? 2.15 : 1.56
      this.emit('warning', this.meteor)
    }
    if (this.meteor) {
      this.meteor.y += 395 * STEP
      if (this.meteor.y > 230) this.meteor = undefined
    }
  }

  private enemyContact(previousFeet: number) {
    if (this.level.mode === 'survive' && this.objectiveComplete) return false
    if (this.meteor && Math.hypot(this.meteor.x - this.x, this.meteor.y - this.y + 10) < 15) return true
    for (const enemy of this.enemies) {
      if (!enemy.hp || enemy.stunnedUntil > this.elapsed || enemy.intangible) continue
      const dx = Math.abs(enemy.x - this.x)
      const head = enemy.top - (enemy.guarded && enemy.kind === 'skull' ? 11 : 0)
      const touchingFromBelow = this.grounded && head >= this.y - 5
      if (!touchingFromBelow && dx < enemy.radius + 6 && this.y >= head && this.y < enemy.y + 18) {
        if (this.vy > 0 && previousFeet <= head + 6 && enemy.stomp(this.elapsed)) {
          this.y = head - 1
          this.vy = -294
          this.canFlip = this.boosted = true
          this.on = undefined
          this.buffer = this.grace = this.flipTime = 0
          this.emit('stomp')
          return false
        }
        return true
      }
      const s = enemy.shot
      if (s && Math.abs(this.x - s.x) < s.size + 6 && Math.abs(this.y - 11 - s.y) < 11 + Math.min(s.size, 4))
        return true
    }
    return false
  }

  private interact(previousFeet: number) {
    for (const spring of this.level.springs) {
      if (Math.abs(this.x - spring.x) > 15 || this.y < spring.y - 11 || this.y > spring.y + 1 || this.vy < 0)
        continue
      if (!this.canReach(spring)) continue
      this.y = spring.y - 11
      this.vy = -BOOST
      this.boosted = this.canFlip = true
      this.on = undefined
      this.buffer = this.grace = this.flipTime = 0
      this.emit('spring', spring)
    }
    const contact =
      this.level.rules?.contact?.(this, previousFeet) ||
      this.level.hazards.some((h) => this.hits(h)) ||
      this.enemyContact(previousFeet)
    // Gates and portals can reposition the hero after vertical resolution.
    // A surface left behind is not valid support for a goal or a jump.
    if (this.on && (this.y !== this.on.y || !this.over(this.on))) {
      this.on = this.platforms.find((p) => p.y === this.y && this.over(p) && p.age <= 0.4)
    }
    const fell = this.y > FALL_LIMIT
    if (!fell && !this.invincible && contact && this.aids?.guards) {
      this.aids.guards--
      this.invincible = 1.2
      this.emit('key')
    }
    if (fell || (!this.invincible && contact)) {
      const rescued = fell && this.aids && this.aids.ropes > 0
      if (rescued) this.aids!.ropes--
      else this.hearts--
      this.status = 'hurt'
      this.hurtTime = 0.52
      this.vx = this.vy = 0
      this.on = undefined
      this.emit(rescued ? 'key' : 'hurt')
      return
    }
    const radius = this.aids?.magnet ?? 0
    for (const [index, fruit] of this.level.fruitSpots.entries()) {
      if (this.collected.has(index)) continue
      if (
        Math.abs(this.x - fruit.x) <= 15 + radius &&
        Math.abs(this.y - 11 - fruit.y) <= 18 + radius &&
        this.canReach(fruit)
      ) {
        this.collected.add(index)
        this.emit('fruit', fruit)
      }
    }
    for (const [i, token] of this.level.tokens.entries()) {
      if (this.activated.has(i)) continue
      const allowed =
        this.level.rules?.allowToken?.(this, i) ?? (this.level.mode !== 'runes' || i === this.activated.size)
      if (!allowed) continue
      if (Math.abs(this.x - token.x) <= 15 && Math.abs(this.y - 12 - token.y) <= 18 && this.canReach(token)) {
        this.activated.add(i)
        this.level.rules?.onToken?.(this, i)
        this.emit('key', token, 'token')
      }
    }
    const { flag, goal } = this.level
    // Flags extend upward from their pole. Never trigger from underneath the ledge.
    if (
      flag &&
      !this.checkpoint &&
      Math.abs(this.x - flag.x) <= FLAG_RADIUS &&
      this.y <= flag.y &&
      this.y > flag.y - FLAG_HEIGHT &&
      this.canReach(flag)
    ) {
      this.checkpoint = true
      this.emit('flag', flag)
    }
    // The end of a stage is on the floor of the target platform, not in the
    // transparent border of its sprite. Check the actual support surface.
    const onGoal =
      this.on &&
      this.y === goal.y &&
      this.on.y === goal.y &&
      goal.x >= this.on.x &&
      goal.x <= this.on.x + this.on.width
    if (
      this.exitOpen &&
      onGoal &&
      Math.abs(this.x - goal.x) <= terminalRadius(this.level) &&
      this.canReach(goal)
    ) {
      this.status = 'finished'
      this.emit('finish', goal)
    }
  }

  canReach(point: Point) {
    return this.level.rules?.canReach?.(this, point) ?? true
  }

  private hits(hazard: Hazard) {
    switch (hazard.kind) {
      case 'spikes':
        return (
          this.x + 4 > hazard.x &&
          this.x - 4 < hazard.x + hazard.width &&
          this.y > hazard.y - 6 &&
          this.y < hazard.y + 18
        )
      case 'saw':
        return Math.hypot(this.x - sawX(hazard, this.elapsed), this.y - 11 - hazard.y) < 21
      case 'fire':
        return (
          firePhase(hazard, this.elapsed) < 1.35 &&
          Math.abs(this.x - hazard.x) < 12 &&
          this.y > hazard.y - 28 &&
          this.y < hazard.y + 16
        )
    }
  }

  private respawn() {
    if (!this.hearts) {
      this.status = 'lost'
      return
    }
    this.invincible = 1.2
    const back = this.checkpoint && this.level.flag ? this.level.flag : this.level.start
    this.x = back.x
    this.y = back.y
    this.direction = 1
    this.on = this.platforms.find((p) => this.over(p) && p.y === this.y)
    this.canFlip = true
    this.boosted = false
    this.buffer = this.grace = this.flipTime = 0
    this.status = 'playing'
  }
}
