import { firePhase, sawX, FLAG_HEIGHT, FLAG_RADIUS, PLAYER_HALF, terminalRadius, type Run } from '../game/run.ts'
import { circuitFor, gateOpen, GATE_HALF } from '../game/courses/puzzleRules.ts'
import { type Point } from '../game/levels.ts'
import { type Rect } from './edit.ts'

export interface Incident extends Point {
  time: number
}
const colors = {
  goal: '#ffd840',
  floor: '#63fff6',
  flag: '#fdde71',
  fruit: '#b8ff80',
  token: '#a9fcff',
  spring: '#91effc',
  spikes: '#ff485d',
  saw: '#ff485d',
  fire: '#ff485d',
  enemy: '#ff794d',
  shot: '#ff485d',
}
interface Zone extends Rect {
  type: keyof typeof colors
}

// Project interactions onto the player's feet. A zero-height rule is a line,
// not a volume; standing under a trophy must never look like a valid finish.
export function contactZones(r: Run) {
  const zones: Zone[] = []
  const { goal, flag, fruitSpots, tokens, springs, hazards } = r.level
  const barriers = circuitFor(r)?.gates?.filter((gate) => !gateOpen(r, gate)) ?? []
  const edge = PLAYER_HALF + (r.level.mode === 'trail' ? 0 : 5)
  function contact(
    type: Zone['type'],
    target: Point,
    radius: number,
    y: number,
    h: number,
    from = edge,
    to = r.level.width - edge,
  ) {
    let left = Math.max(edge, from, target.x - radius)
    let right = Math.min(r.level.width - edge, to, target.x + radius)
    for (const gate of barriers) {
      if (target.x === gate.x) return
      if (target.x < gate.x) right = Math.min(right, gate.x - GATE_HALF)
      else left = Math.max(left, gate.x + GATE_HALF)
    }
    if (left <= right) zones.push({ type, x: left, y, w: right - left, h })
  }
  // A platform-edge touch with zero overlap is airborne. Use an inward
  // rounding margin so a continuous sub-pixel landing still counts.
  const inset = Number.EPSILON * r.level.width * 2
  let left = Infinity,
    right = -Infinity
  for (const p of r.platforms) {
    if (p.age > 0.4) continue
    zones.push({ type: 'floor', x: p.x, y: p.y, w: p.width, h: 0 })
    if (p.y !== goal.y) continue
    // Like Run.moveY, the last overlapping surface wins on a shared row.
    if (p.x > goal.x) right = Math.min(right, p.x - PLAYER_HALF)
    else if (p.x + p.width < goal.x) left = Math.max(left, p.x + p.width + PLAYER_HALF)
    else {
      left = Math.min(left, p.x - PLAYER_HALF + inset)
      right = Math.max(right, p.x + p.width + PLAYER_HALF - inset)
    }
  }
  contact('goal', goal, terminalRadius(r.level), goal.y, 0, left, right)
  if (flag && !r.checkpoint) contact('flag', flag, FLAG_RADIUS, flag.y - FLAG_HEIGHT, FLAG_HEIGHT)
  fruitSpots.forEach((p, i) => {
    if (!r.collected.has(i)) contact('fruit', p, 15, p.y - 7, 36)
  })
  tokens.forEach((p, i) => {
    if (!r.activated.has(i)) contact('token', p, 15, p.y - 6, 36)
  })
  for (const s of springs) contact('spring', s, 15, s.y - 11, 12)
  for (const h of hazards) {
    if (h.kind === 'spikes') zones.push({ type: h.kind, x: h.x - 4, y: h.y - 6, w: h.width + 8, h: 24 })
    else if (h.kind === 'saw') zones.push({ type: h.kind, x: sawX(h, r.elapsed) - 21, y: h.y - 10, w: 42, h: 42 })
    else if (firePhase(h, r.elapsed) < 1.35) zones.push({ type: h.kind, x: h.x - 12, y: h.y - 28, w: 24, h: 44 })
  }
  for (const e of r.enemies) {
    if (!e.hp || e.stunnedUntil > r.elapsed || e.intangible || (r.level.mode === 'survive' && r.objectiveComplete))
      continue
    const head = e.top - (e.guarded && e.kind === 'skull' ? 11 : 0)
    zones.push({ type: 'enemy', x: e.x - e.radius - 6, y: head, w: (e.radius + 6) * 2, h: e.y + 18 - head })
    if (e.shot) {
      const { x, y, size } = e.shot
      const ry = 11 + Math.min(size, 4)
      zones.push({ type: 'shot', x: x - size - 6, y: y + 11 - ry, w: 2 * (size + 6), h: 2 * ry })
    }
  }
  return zones
}

type Pen = CanvasRenderingContext2D
export function drawZones(c: Pen, run: Run, scale = 1) {
  const unit = 1 / scale
  c.save()
  for (const { x, y, w, h, type } of contactZones(run)) {
    c.beginPath()
    if (type === 'saw') c.arc(x + 21, y + 21, 21, 0, Math.PI * 2)
    else if (h === 0) {
      c.moveTo(x, y)
      c.lineTo(x + w, y)
    } else c.rect(x, y, w, h)
    c.strokeStyle = '#1c2249bc'
    c.lineWidth = type === 'goal' ? 6 * unit : 3 * unit
    c.stroke()
    c.strokeStyle = colors[type]
    c.fillStyle = colors[type] + '30'
    c.lineWidth = type === 'goal' ? 4 * unit : 1.5 * unit
    c.stroke()
    c.fill()
  }
  const { x, y } = run
  c.fillStyle = '#16203c'
  c.fillRect(x - 4 * unit, y - 4 * unit, 8 * unit, 8 * unit)
  c.fillStyle = '#fff'
  c.fillRect(x - 2 * unit, y - 2 * unit, 4 * unit, 4 * unit)
  c.restore()
}

export function drawIncidents(c: Pen, points: Incident[], scale: number) {
  c.save()
  const size = 8 / scale
  for (const p of points) {
    const { x } = p
    const y = Math.min(262, p.y)
    c.beginPath()
    c.moveTo(x - size, y - size)
    c.lineTo(x + size, y + size)
    c.moveTo(x - size, y + size)
    c.lineTo(x + size, y - size)
    c.lineWidth = 7 / scale
    c.strokeStyle = '#49223c'
    c.stroke()
    c.lineWidth = 4 / scale
    c.strokeStyle = '#ff5e6a'
    c.stroke()
  }
  c.restore()
}
