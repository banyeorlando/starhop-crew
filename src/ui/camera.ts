import { PLAYER_HALF, type Run } from '../game/run.ts'
import type { Point } from '../game/schema.ts'
import type { TravelRules } from '../game/courses/travelRules.ts'
import { circuitFor, gateOpen, power } from '../game/courses/puzzleRules.ts'
import { frameCamera, type Viewport } from './layout.ts'

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const ease = (from: number, to: number, dt: number, speed: number) => to + (from - to) * Math.exp(-dt * speed)

// Critically damped tracking, with a bounded response to changes of target.
// The time constants are per second so a frame cap never changes the lead.
class Axis {
  value = 0
  speed = 0
  move(target: number, dt: number, cut: boolean, pace: number) {
    if (cut) {
      this.speed = 0
      this.value = target
      return
    }
    const span = (2 * 520) / pace
    const shift = clamp(this.value - target, -span, span)
    const decay = Math.exp(-dt * pace)
    const drift = (this.speed + pace * shift) * dt
    this.value += (shift + drift) * decay - shift
    this.speed = (this.speed - drift * pace) * decay
  }
}

// Look where the player can land shortly after the apex. This is a framing
// hint only: use current surfaces, never run the game or a guide ahead.
function nearbyFloor(run: Run, p: Point) {
  let floor = Infinity
  for (const block of run.platforms) {
    const drop = block.y - p.y
    if (drop < 0 || drop > 110 || block.y >= floor || block.age > 0.4) continue
    const x = p.x + run.vx * Math.min(0.3, drop / Math.max(145, run.vy))
    if (x > block.x - PLAYER_HALF && x < block.x + block.width + PLAYER_HALF) floor = block.y
  }
  return floor
}

function roomFocus(run: Run) {
  const { level } = run
  if (level.mode === 'boss') {
    const b = run.enemies.find((e) => e.hp > 0)
    if (b) return { x: b.x, top: b.top - 18, bottom: b.y + 5, radius: b.radius + 5 }
  } else if (level.mode !== 'runes' && level.mode !== 'keys') return
  if (run.exitOpen && level.goal.x >= 0)
    return { x: level.goal.x, top: level.goal.y - 54, bottom: level.goal.y, radius: 20 }
  const plan = circuitFor(run)
  let target: Point | undefined
  let mask = plan?.exitMask ?? 0
  let nearest = Infinity
  for (let i = 0; i < level.tokens.length; i++) {
    if (run.activated.has(i)) continue
    const p = level.tokens[i]
    const distance = (p.x - run.x) ** 2 + (p.y - run.y) ** 2
    if (distance < nearest) {
      nearest = distance
      target = p
      mask = plan?.locks?.[i] ?? 0
    }
    if (level.mode === 'runes') break
  }
  if (plan) {
    const gate = plan.gates?.find((g) => target && (target.x - g.x) * (run.x - g.x) <= 0 && !gateOpen(run, g))
    const needed = (mask | (gate?.mask ?? 0)) & ~power(run)
    const plate = plan.pads?.find((p) => (p.mask & needed) !== 0 && run.canReach(p))
    if (plate) target = plate
    else if (gate && plan.portals) {
      for (const [a, b] of plan.portals) {
        if ((a.x - gate.x) * (b.x - gate.x) >= 0) continue
        const entry = (a.x - gate.x) * (run.x - gate.x) > 0 ? a : b
        if (run.canReach(entry)) {
          target = entry
          break
        }
      }
    }
  }
  if (target) return { x: target.x, top: target.y - 12, bottom: target.y + 12, radius: 12 }
}

function launching(run: Run) {
  if (run.vy < -365) return true
  const jets = (run.level.rules as TravelRules | undefined)?.weather?.gusts
  // In a tower the next updraft can begin a full jump above the player.
  const tower = run.level.mode === 'tower'
  return jets?.some(
    (g) =>
      Math.abs(run.x - g.x) <= (tower ? 158 : 28) && run.y <= g.y + (tower ? 128 : 6) && run.y > g.y - g.height,
  )
}

// Positions here refer to the upper left of the visible world. Only Stage
// converts them to Phaser's centre-based zoom and integer camera scroll.
export class CameraTrack {
  private readonly x = new Axis()
  private readonly y = new Axis()
  private lastX = NaN
  private lastY = NaN
  private perchY?: number
  private lead = 1
  private scale = 1
  private wide = 0

  update(view: Viewport, run: Run, dt: number, p: Point = run) {
    const { level } = run
    const track = view.tracking
    const cut = !Number.isFinite(this.lastX) || Math.abs(p.x - this.lastX) > 64 || Math.abs(p.y - this.lastY) > 80
    this.lastX = p.x
    this.lastY = p.y
    // Keep the last look direction at rest. A tap in the opposite direction
    // steers the camera gradually, while a warp cuts to the destination.
    if (cut) this.lead = run.direction
    else if (level.mode === 'trail' && Math.abs(run.vx) > 28) this.lead = ease(this.lead, Math.sign(run.vx), dt, 6)
    if (!track) {
      const target = frameCamera(view, level, p, this.lead)
      if (view.touch && level.mode === 'trail') {
        this.x.move(target.x, dt, cut, 28)
        // Extra-large controls can make the whole level edge visible.
        // Reserve a little space at either end for the landscape sensor cutout.
        this.x.value = clamp(this.x.value, p.x - view.width * 0.91, p.x - view.width * 0.09)
      } else this.x.value = cut ? target.x : ease(this.x.value, target.x, dt, 10)
      this.y.value = cut ? target.y : ease(this.y.value, target.y, dt, target.y < this.y.value ? 20 : 9)
      return {
        x: Math.round(this.x.value),
        y: Math.round(this.y.value),
        width: view.width,
        height: view.height,
        zoom: 1,
      }
    }

    // One pull-back per launch. Keep the wider framing until after landing
    // so a double jump or a chain of fans cannot pump the camera.
    if (track.normal) {
      if (cut) this.wide = 0
      if (launching(run)) this.wide = 0.3
      else if (run.grounded || this.wide < 0.3) this.wide = Math.max(0, this.wide - dt)
      const next = this.wide ? 1 : track.normal
      const zoom = cut ? next : ease(this.scale, next, dt, this.wide ? 7 : 4)
      this.scale = Math.abs(next - zoom) < 0.001 ? next : zoom
    } else {
      this.wide = 0
      this.scale = 1
    }
    const zoom = this.scale
    const width = view.width / zoom
    const height = view.height / zoom
    const feet = (track.feet + 10) / zoom - 10
    const side = track.side / zoom
    const trail = level.mode === 'trail'
    const tower = level.mode === 'tower'
    const forward = trail ? clamp(324 - width / 2, width * 0.18, width * 0.3) : 0
    let x = level.width <= width ? (level.width - width) / 2 : p.x - width / 2 + this.lead * forward
    const top = -view.offsetY
    const ground = Math.max(top, 224 - feet)
    let y: number
    if (tower) {
      // A normal jump rises about 64 pixels. Hold the take-off platform
      // until the player climbs higher or drops below it, then track again.
      if (run.grounded) this.perchY = p.y
      else if (cut || (this.perchY !== undefined && (p.y < this.perchY - 68 || p.y > this.perchY))) {
        this.perchY = undefined
      }
      const head = clamp(feet * 0.32, 45, 68)
      const perch = Math.min(feet - 7, Math.max(214, feet * 0.69))
      y = (this.perchY ?? p.y) - perch
      if (this.perchY === undefined) {
        const rise = Math.min(26, Math.max(0, this.y.value - y))
        const fall = clamp((run.vy + 135) / 180, 0, 1)
        const depth = fall ? Math.min(76, nearbyFloor(run, p) - p.y) : 0
        y += rise + (depth - rise) * fall
      }
      y = Math.min(p.y - head, Math.max(level.goal.y - 92 + top, y))
    } else if (trail) {
      // Hold the frame until the player reaches a screen edge. Keep the
      // low route in sight even when landing on an elevated platform.
      const floor = Math.max(top, 224 - height)
      y = cut ? floor : Math.max(this.y.value, floor)
    } else {
      const focus = roomFocus(run)
      y = ground
      if (focus) {
        x = clamp(x, focus.x + focus.radius + side - width, focus.x - focus.radius - side)
        y = clamp(y, focus.bottom - feet, focus.top)
      }
      y = Math.max(top, y)
    }
    // A room may fit the display but still extend under the notch.
    x = level.width + 2 * side <= width ? (level.width - width) / 2 : clamp(x, -side, level.width + side - width)
    const border = Math.min(width * 0.3, side + 12)
    const lower = Math.min(p.y, 224) - feet
    const upper = Math.min(ground, p.y - 33)
    this.x.move(clamp(x, p.x - width + border, p.x - border), dt, cut, 28)
    if (trail) this.y.value = y
    else this.y.move(clamp(y, lower, upper), dt, cut, 32)
    this.x.value = clamp(this.x.value, p.x - width + border, p.x - border)
    this.y.value = clamp(this.y.value, lower, upper)
    return { x: Math.round(this.x.value), y: Math.round(this.y.value), width, height, zoom }
  }
}
