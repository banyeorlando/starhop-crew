import type { Run } from '../run.ts'
import type { Point, Rules } from '../schema.ts'

// Each bit is a colour and a distinct symbol on the corresponding switch.
export const GATE_HALF = 11
export const SKY = 1
export const SUN = 2
export const ROSE = 4
export const lights = [SKY, SUN, ROSE] as const
export interface Plate extends Point {
  mask: number
  seconds?: number
}
export interface Gate {
  x: number
  mask: number
}
export interface Circuit {
  pads?: Plate[]
  gates?: Gate[]
  portals?: [Point, Point][]
  locks?: number[]
  logic?: 'last' | 'toggle'
  consume?: boolean
  relaySeconds?: number
  exitMask?: number
}

interface PuzzleRules extends Rules {
  circuit: Circuit
}
export function circuitFor(r: Run) {
  return (r.level.rules as PuzzleRules | undefined)?.circuit
}

export function power(r: Run) {
  return r.custom.energy || 0
}

export function lit(r: Run, mask: number) {
  return (power(r) & mask) === mask
}

export function gateOpen(r: Run, gate: Gate) {
  return gate.mask !== 0 && (r.objectiveComplete || lit(r, gate.mask))
}

function touchPlate(r: Run, plan: Circuit) {
  const c = r.custom
  const pads = plan.pads
  if (!pads) return
  for (const color of lights) {
    const timer = 'timer' + color
    if (c[timer] && c[timer] <= r.elapsed) {
      c.energy = power(r) & ~color
      c[timer] = 0
    }
  }
  // Releasing a plate is mandatory before it can charge the room again.
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i]
    if (!r.grounded || Math.abs(r.x - pad.x) > 12 || Math.abs(r.y - pad.y) > 1 || !r.canReach(pad)) continue
    if (c.plate === i + 1) return
    c.plate = i + 1
    const before = power(r)
    c.energy = plan.logic === 'last' ? pad.mask : plan.logic === 'toggle' ? before ^ pad.mask : before | pad.mask
    if (pad.seconds) {
      for (const color of lights) if (pad.mask & color) c['timer' + color] = r.elapsed + pad.seconds
    }
    if (pad.seconds || before !== c.energy) r.events.push({ type: 'key', x: pad.x, y: pad.y - 5 })
    return
  }
  c.plate = 0
}

function warp(r: Run, links: [Point, Point][]) {
  for (const ends of links) {
    for (let i = 0; i < 2; i++) {
      const from = ends[i]
      if (Math.abs(r.x - from.x) > 11 || Math.abs(r.y - from.y) > 18 || !r.canReach(from)) continue
      if (!r.grounded || r.custom.warp) return
      const dest = ends[1 - i]
      r.custom.warp = 1
      r.x = dest.x
      r.y = dest.y
      r.vx = r.vy = 0
      r.events.push({ type: 'flip', x: dest.x, y: dest.y - 8 })
      return
    }
  }
  r.custom.warp = 0
}

export function puzzleRules(circuit: Circuit): PuzzleRules {
  const { locks = [], exitMask = 0 } = circuit
  return {
    circuit,
    canReach(r, point) {
      return !circuit.gates?.some((gate) => (point.x - gate.x) * (r.x - gate.x) <= 0 && !gateOpen(r, gate))
    },
    contact(r) {
      // Keys may be picked up in any order. Only the last pickup is on a timer.
      if (circuit.relaySeconds && r.custom.relayEnd) {
        const last = r.level.tokens[r.custom.relayIndex]
        if (Math.abs(r.x - last.x) <= 15 && Math.abs(r.y - 12 - last.y) <= 18 && r.canReach(last)) {
          r.custom.relayEnd = r.elapsed + circuit.relaySeconds
        } else if (r.elapsed > r.custom.relayEnd) {
          r.activated.delete(r.custom.relayIndex)
          r.custom.relayEnd = 0
        }
      }

      if (circuit.gates) {
        for (const gate of circuit.gates) {
          if (gateOpen(r, gate) || Math.abs(r.x - gate.x) >= GATE_HALF) continue
          r.x = gate.x + (r.x < gate.x ? -GATE_HALF : GATE_HALF)
          r.vx = 0
        }
      }
      if (!r.objectiveComplete) touchPlate(r, circuit)
      if (circuit.portals) warp(r, circuit.portals)
      return false
    },
    allowToken(r, i) {
      if (r.level.mode === 'runes' && i !== r.activated.size) return false
      return lit(r, locks[i] || 0)
    },
    onToken(r, i) {
      if (circuit.relaySeconds) {
        r.custom.relayIndex = i
        r.custom.relayEnd = r.activated.size < r.level.tokens.length ? r.elapsed + circuit.relaySeconds : 0
      }
      if (circuit.consume && locks[i]) {
        r.custom.energy = power(r) & ~locks[i]
        const timer = 'timer' + locks[i]
        if (r.custom[timer]) r.custom[timer] = 0
      }
    },
    exitOpen(r) {
      return r.activated.size === r.level.tokens.length && lit(r, exitMask)
    },
    mission(r) {
      if (r.exitOpen) return ['进入星门', 1]
      if (r.objectiveComplete) return ['集齐水果', r.collected.size / r.level.fruitSpots.length]
      const n = r.activated.size
      const total = r.level.tokens.length
      if (n === total) return ['点亮门顶灯', total / (total + 1)]
      const label = r.level.mode === 'runes' ? '符文' + (n + 1) + '号' : '钥匙' + n + '/' + total
      // Timed plates have their own bars. While a relay runs, show its deadline here.
      const deadline =
        r.custom.relayEnd || Math.max(r.custom.timer1 || 0, r.custom.timer2 || 0, r.custom.timer4 || 0)
      const remaining = deadline - r.elapsed
      return [
        label + (remaining > 0 ? ' ' + (Math.ceil(remaining * 10 - 1e-7) / 10).toFixed(1) + 's' : ''),
        n / (exitMask ? total + 1 : total),
      ]
    },
  }
}
