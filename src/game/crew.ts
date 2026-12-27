import type { BayFrame } from './bay/types.ts'
import { isHero, type Hero } from './heroes.ts'
import type { Point } from './schema.ts'
import { type Controls, type Run, STEP } from './run.ts'

export const ECHO_STEPS = 6 * 120
export type Team = [Hero, Hero]
export type RelayKey = 'skill' | 'swap' | 'echo' | 'interact'
export type Orders = Partial<Record<RelayKey | 'trigger', boolean>>
export const relayBindings: Partial<Record<string, RelayKey>> = {
  KeyX: 'skill',
  KeyJ: 'skill',
  ShiftLeft: 'skill',
  ShiftRight: 'skill',
  KeyQ: 'swap',
  KeyC: 'echo',
  KeyE: 'interact',
}
export const traits = {
  frog: { name: '飞舌', detail: '拉向高处金环，贴墙蹬跳', color: '#b5f26c', wait: 0.6 },
  pink: { name: '弹垫', detail: '放弹垫起跳，按住缓降', color: '#ff90b9', wait: 1.5 },
  virtual: { name: '闪移', detail: '朝面向冲刺，穿越电闸', color: '#7bebff', wait: 0.8 },
  mask: { name: '重击', detail: '向下猛砸，击碎裂岩', color: '#ffc567', wait: 0.55 },
}

export function readTeam(raw: string | null, lead: Hero): Team {
  try {
    const value = JSON.parse(raw ?? 'null')
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      isHero(value[0]) &&
      isHero(value[1]) &&
      value[0] !== value[1]
    )
      return [value[0], value[1]]
  } catch {
    /* Invalid team settings do not affect the world save. */
  }
  return [lead, lead === 'frog' ? 'pink' : 'frog']
}

export class RelayPad {
  private down = new Map<string, RelayKey>()
  private queue: Orders = {}

  press(id: string, key: RelayKey) {
    if (this.down.has(id)) return
    if (![...this.down.values()].includes(key)) this.queue[key === 'skill' ? 'trigger' : key] = true
    this.down.set(id, key)
  }
  release(id: string) {
    this.down.delete(id)
  }
  clear() {
    this.down.clear()
    this.queue = {}
  }
  sample(): Orders {
    const result = this.queue
    if (this.down.size) result.skill = [...this.down.values()].includes('skill')
    this.queue = {}
    return result
  }
}

export type Pose = 'idle' | 'jump' | 'fall' | 'run' | 'double-jump' | 'hit'
export interface Shadow extends Point {
  actor: Hero
  direction: number
  grounded: boolean
  pose: Pose
}

export function poseOf(r: Run): Pose {
  if (r.status === 'lost' || r.status === 'hurt') return 'hit'
  if (r.status === 'finished') return 'idle'
  if (r.grounded) return Math.abs(r.vx) > 9 ? 'run' : 'idle'
  return r.flipTime > 0 ? 'double-jump' : r.vy < 0 ? 'jump' : 'fall'
}

export function shadow(r: Run, actor: Hero): Shadow {
  return { actor, x: r.x, y: r.y, direction: r.direction, grounded: r.grounded, pose: poseOf(r) }
}

type Feedback = 'swap' | 'record' | 'rewind' | 'leap' | 'dash' | 'smash' | 'pad' | 'impact'
export interface Flair extends Point {
  type: Feedback
  actor: Hero
}

// An echo is a six-second trace in room coordinates. Only its feet can
// operate designated plates. It never owns a second Run or duplicates pickups.
export class Crew {
  team: Team
  pad?: Point & { life: number }
  hook?: Point
  echo?: Shadow
  readonly effects: Flair[] = []
  private samples: Shadow[] = []
  private playback = 0
  private recordingNow = false
  private cooldowns = { frog: 0, pink: 0, mask: 0, virtual: 0 }
  private pulse = 0

  private message = ''
  private messageFor = 0
  private dart = 0
  private tether = 0
  gliding = false
  slamming = false

  constructor(team: Team) {
    this.team = [...team]
  }
  get actor() {
    return this.team[0]
  }
  get buddy() {
    return this.team[1]
  }
  get recording() {
    return this.recordingNow
  }
  get recorded() {
    return this.samples.length
  }
  get remaining() {
    return Math.max(0, ECHO_STEPS - this.recorded) * STEP
  }
  get progress() {
    return this.recording ? this.recorded / ECHO_STEPS : this.playback / Math.max(this.recorded, 1)
  }
  get waiting() {
    return this.cooldowns[this.actor]
  }
  get hint() {
    return this.messageFor > 0 ? this.message : ''
  }
  get dashing() {
    return this.pulse > 0
  }
  get parked() {
    return !!this.echo && this.playback >= this.recorded
  }

  clear() {
    this.cancel()
    this.cooldowns = { frog: 0, pink: 0, mask: 0, virtual: 0 }
    this.effects.length = 0
    this.samples = []
    this.playback = 0
    this.recordingNow = false
    this.echo = this.pad = undefined
    this.messageFor = 0
  }

  private cancel() {
    this.hook = undefined
    this.gliding = this.slamming = false
    this.tether = this.pulse = 0
  }

  private effect(r: Run, type: Feedback) {
    this.effects.push({ type, x: r.x, y: r.y, actor: this.actor })
  }

  private tell(msg: string) {
    this.message = msg
    this.messageFor = 1.75
  }

  private finishEcho(r: Run) {
    const start = this.samples[0]
    this.recordingNow = false
    if (!start || !r.recall(start)) {
      this.samples = []
      this.tell('起点已改变，请回到固定平台再录')
      return
    }
    this.cancel()
    this.echo = start
    this.playback = 0
    r.direction = start.direction
    if (this.actor === start.actor) this.team.reverse()
    this.effect(r, 'rewind')
    this.tell('回声接力 · 停在最后一帧')
  }

  private echoAction(r: Run) {
    if (this.recording) return this.finishEcho(r)
    if (!r.stableFloor) {
      this.tell('站稳在固定平台上再录制')
      return
    }
    this.samples = [shadow(r, this.actor)]
    this.echo = undefined
    this.playback = 0
    this.recordingNow = true
    this.effect(r, 'record')
    this.tell('再次按下回声，返回录制起点')
  }

  private leap(r: Run, anchors: Point[]) {
    let target: Point | undefined
    let best = Infinity
    for (const p of anchors) {
      const distance = Math.hypot(p.x - r.x, p.y - r.y)
      const value = distance + ((p.x - r.x) * r.direction < -8 ? 65 : 0)
      if (p.y <= r.y - 26 && distance <= 186 && value < best) {
        best = value
        target = p
      }
    }
    if (target) {
      this.hook = target
      this.tether = Math.ceil(Math.hypot(target.x - r.x, target.y + 10 - r.y) / 480 / STEP)
      r.launch(0)
      r.direction = Math.sign(target.x - r.x) || r.direction
    } else {
      const left =
        r.x <= 21 ||
        r.platforms.some((p) => p.kind === 'ground' && p.y < r.y && Math.abs(r.x - p.x - p.width) < 13)
      const right =
        r.x >= r.level.width - 21 ||
        r.platforms.some((p) => p.kind === 'ground' && p.y < r.y && Math.abs(p.x - r.x) < 13)
      if (!left && !right) {
        this.tell('靠近金环下方或贴墙使用飞舌')
        return false
      }
      r.direction = left ? 1 : -1
      r.vx = r.direction * 220
      r.launch(-422)
    }
    this.effect(r, 'leap')
    return true
  }

  private cast(r: Run, anchors: Point[]) {
    if (this.waiting > 0) return
    switch (this.actor) {
      case 'frog':
        if (!this.leap(r, anchors)) return
        break
      case 'pink':
        if (!r.grounded) return
        this.pad = { x: r.x, y: r.y, life: 6 }
        r.launch(-468)
        this.effect(r, 'pad')
        break
      case 'virtual':
        this.pulse = 18
        this.dart = r.direction
        this.effect(r, 'dash')
        break
      case 'mask':
        this.slamming = true
        this.effect(r, 'smash')
        break
    }
    this.cooldowns[this.actor] = traits[this.actor].wait
  }

  private physics(r: Run, orders: Orders, frame: BayFrame, anchors: Point[]) {
    if (orders.trigger) this.cast(r, anchors)
    if (this.hook) {
      const steps = Math.max(1, this.tether--)
      const dx = this.hook.x - r.x
      const dy = this.hook.y + 10 - r.y
      const rate = Math.max(steps * STEP, Math.hypot(dx, dy) / 480)
      r.vx = dx / rate
      r.vy = dy / rate
      if (steps === 1) {
        this.hook = undefined
        r.vy = -190
        r.vx *= 0.28
      }
    }
    if (this.pulse) {
      frame.dash = true
      r.vx = this.dart * 470
      r.vy = 0
      r.direction = this.dart
      this.pulse--
    }
    if (this.slamming) {
      frame.slam = true
      r.vx *= 0.35
      r.vy = 490
    }
    this.gliding = !!orders.skill && this.actor === 'pink' && !r.grounded && r.vy > 72
    if (this.gliding) r.vy = 72
  }

  move(r: Run, input: Controls, orders: Orders, frame: BayFrame, anchors: Point[]) {
    this.messageFor -= STEP
    for (const key of Object.keys(this.cooldowns) as Hero[])
      this.cooldowns[key] = Math.max(0, this.cooldowns[key] - STEP)
    if (this.pad && (this.pad.life -= STEP) <= 0) this.pad = undefined
    if (r.status === 'playing') {
      if (orders.swap) {
        if (this.dashing || this.hook) {
          r.vx = Math.sign(r.vx) * Math.min(Math.abs(r.vx), 152)
          r.vy = Math.max(-330, r.vy)
        }
        this.cancel()
        this.team.reverse()
        this.effect(r, 'swap')
      }
      if (orders.echo) this.echoAction(r)
    } else if (this.recordingNow) {
      this.samples = []
      this.recordingNow = false
    }
    if (this.echo && this.playback < this.samples.length) this.echo = this.samples[this.playback++]
    frame.echo = this.echo
    const before = r.y
    r.tick(input, (player) => this.physics(player, orders, frame, anchors))
    if (r.status !== 'playing') {
      this.cancel()
      if (this.recordingNow) {
        this.samples = []
        this.recordingNow = false
      }
      return
    }
    if (frame.dash && !this.pulse) r.vx = 0
    if (this.slamming && (r.grounded || r.vy < 0)) {
      this.slamming = false
      this.effect(r, 'impact')
    }
    if (this.pad && before < this.pad.y && r.y >= this.pad.y && Math.abs(r.x - this.pad.x) <= 17 && r.vy >= 0) {
      this.pad = undefined
      r.launch(-468)
      this.effect(r, 'pad')
    }
    if (this.recordingNow) {
      this.samples.push(shadow(r, this.actor))
      if (this.samples.length >= ECHO_STEPS) this.finishEcho(r)
    }
  }
}
