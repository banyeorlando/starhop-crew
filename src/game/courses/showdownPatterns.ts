import type { Run } from '../run.ts'
import type { Rules } from '../schema.ts'

// The warning, active collider and pixel effects are three views of the same zone.
export interface Zone {
  kind: 'beam' | 'tide' | 'bolt' | 'gate' | 'ice'
  x: number
  y: number
  w: number
  h: number
  charge: number
}

type Attack =
  | 'strike'
  | 'rake'
  | 'cross'
  | 'tide'
  | 'gate'
  | 'barrage'
  | 'ice'
  | 'corridor'
  | 'nova'
  | 'quake'
  | 'rain'
  | 'pincer'
  | 'orbit'
  | 'rows'
  | 'surf'
  | 'corners'
export interface Pattern {
  attack: Attack
  period: number
  delay: number
  strength: number
  late: boolean
}

interface PatternRules extends Rules {
  chart: Pattern[]
}

const width = 384
const floor = 224
const top = 18
const warnings: Partial<Record<Attack, number>> = { corridor: 1.84, cross: 0.95, rows: 1, corners: 1.2 }

/** Delay is measured from the phase transition when late is set. */
export function pulse(attack: Attack, period: number, delay: number, strength: number, late = false): Pattern {
  return { attack, period, delay, strength, late }
}

function phaseTime(r: Run, event: Pattern) {
  return r.elapsed - event.delay - (event.late ? (r.custom.secondPhase ?? Infinity) : 0)
}

function startBeat(r: Run, chart: Pattern[]) {
  if (r.objectiveComplete) return
  const survival = r.level.mode === 'survive'
  if (r.custom.secondPhase === undefined) {
    if (
      survival ? r.elapsed >= r.level.duration / 2 : r.enemies.some((e) => e.hp <= (e.spawn.champion?.hp ?? 1) / 2)
    ) {
      r.custom.secondPhase = r.elapsed
    }
  }
  for (let i = 0; i < chart.length; i++) {
    const pattern = chart[i]
    if (!['strike', 'rake', 'cross'].includes(pattern.attack)) continue
    const n = Math.floor(phaseTime(r, pattern) / pattern.period)
    if (n < 0 || r.custom['beat' + i] === n) continue
    // Locked at the start of the flash. Moving away before it fires always works.
    r.custom['beat' + i] = n
    r.custom['x' + i] = Math.round(r.x)
    r.custom['y' + i] = Math.round(r.y - 11)
    r.events.push({ type: 'warning', x: r.x, y: r.y })
  }
}

function patternZones(r: Run, pattern: Pattern, i: number, out: Zone[]) {
  const t = phaseTime(r, pattern)
  if (t < 0) return
  const wave = Math.floor(t / pattern.period)
  const age = t - wave * pattern.period
  const s = pattern.strength
  const right = wave % 2 === 0
  const warning = warnings[pattern.attack] ?? 0.78
  const dt = age - warning
  const charge = Math.min(1, age / warning)
  const add = (kind: Zone['kind'], x: number, y: number, w: number, h: number) => {
    if (w > 0 && h > 0)
      out.push({ kind, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), charge })
  }
  switch (pattern.attack) {
    case 'strike':
    case 'rake':
    case 'cross':
      if (dt > 0.27 || r.custom['beat' + i] !== wave) break
      if (pattern.attack !== 'rake') add('beam', r.custom['x' + i] - s / 2, top, s, floor - top)
      if (pattern.attack !== 'strike') add('beam', 0, r.custom['y' + i] - s / 2, width, s)
      break
    case 'tide': {
      if (dt > 2.75) break
      // Telegraph the highest waterline before the water rises.
      const h = dt < 0 ? s : s * Math.min(1, dt / 0.65, (2.75 - dt) / 0.68)
      add('tide', 0, floor - h, width, h)
      break
    }
    case 'barrage': {
      // Traversing fireballs have different elevations on alternate passes.
      if (dt > 2.2) break
      const u = Math.max(0, dt) / 2.1
      const x = right ? u * width : width - u * width
      const y = right ? floor - 14 : floor - 76
      add('bolt', x - s / 2, y - s / 2, s, s)
      if (s >= 19) add('bolt', x - s / 2, y - 64 - s / 2, s, s)
      break
    }
    case 'gate': {
      if (dt > 2.6) break
      const u = Math.max(0, dt) / 2.6
      const x = right ? width * u - 8 : width * (1 - u) - 8
      const centre = right ? floor - 31 : floor - 113
      add('gate', x, top, 16, centre - s / 2 - top)
      add('gate', x, centre + s / 2, 16, floor - centre - s / 2)
      break
    }
    case 'ice': {
      if (dt > 1.08) break
      for (let j = 0; j < 4; j++) add('ice', 96 * j + (right ? 0 : 96 - s), top, s, floor - top)
      break
    }
    case 'corridor': {
      if (dt > 2.76) break
      const u = 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, dt)) / 2.76)
      const x = width / 2 + (right ? 1 : -1) * (u - 0.5) * 202
      add('ice', 0, top, x - s / 2, floor - top)
      add('ice', x + s / 2, top, width - x - s / 2, floor - top)
      break
    }
    case 'nova': {
      if (dt > 1.95) break
      const radius = Math.max(0, dt) * 111 + 12
      for (let j = 0; j < s; j++) {
        const angle = ((j + (right ? 0.5 : 0)) * Math.PI * 2) / s
        const x = 192 + Math.cos(angle) * radius
        const y = 126 + Math.sin(angle) * radius
        if (x >= 0 && x <= width && y >= top && y <= floor) add('bolt', x - 7, y - 7, 14, 14)
      }
      break
    }
    case 'quake': {
      if (dt > 1.33) break
      const delta = Math.max(0, dt) * 155
      for (const side of [-1, 1]) add('bolt', width / 2 + side * delta - s / 2, floor - s, s, s)
      break
    }
    case 'rain': {
      // Two interleaved sets of lanes. The preview stays at the top of each drop.
      if (dt > 1.8) break
      for (let j = 0; j < 6; j++) {
        const t = Math.max(0, dt - (j % 2) * 0.24)
        const y = top + 8 + t * t * 95
        if (y <= floor) add('bolt', 64 * j + (right ? 16 : 48) - s / 2, y - s / 2, s, s)
      }
      break
    }
    case 'pincer': {
      if (dt > 2.16) break
      const x = Math.max(0, dt) * 178
      for (const side of [true, false]) {
        const y = side === right ? 136 : 209
        add('bolt', (side ? x : width - x) - s / 2, y - s / 2, s, s)
      }
      break
    }
    case 'orbit': {
      if (dt > 3.2) break
      const angle = ((right ? 1 : -1) * Math.max(dt, 0) * Math.PI) / 1.6
      for (const sign of [-1, 1]) {
        const x = 192 + sign * 130 * Math.cos(angle)
        const y = 128 + sign * 76 * Math.sin(angle)
        add('bolt', x - s / 2, y - s / 2, s, s)
      }
      break
    }
    case 'rows':
      if (dt <= 0.63) {
        for (const y of right ? [62, 161] : [112, 211]) add('beam', 0, y - s / 2, width, s)
      }
      break
    case 'surf': {
      if (dt > 2.5) break
      const h = dt < 0 ? s : s * Math.min(1, dt / 0.75, (2.5 - dt) / 0.75)
      add('tide', right ? 0 : width / 2, floor - h, width / 2, h)
      break
    }
    case 'corners':
      if (dt <= 0.94) {
        // Keep a central seam wide enough to stand in between the frozen corners.
        add('ice', right ? 0 : 205, top, 179, s)
        add('ice', right ? 205 : 0, floor - s, 179, s)
      }
      break
  }
}

export function zones(r: Run): Zone[] {
  const fields: Zone[] = []
  const chart = (r.level.rules as PatternRules | undefined)?.chart
  if (!chart || r.objectiveComplete || r.status === 'hurt' || r.status === 'lost') return fields
  for (let i = 0; i < chart.length; i++) patternZones(r, chart[i], i, fields)
  return fields
}

export function hitsZone(zone: Zone, x: number, y: number) {
  if (zone.charge < 1) return false
  return x + 5 > zone.x && x - 5 < zone.x + zone.w && y > zone.y && y - 19 < zone.y + zone.h
}

export function encounter(...chart: Pattern[]): PatternRules {
  return {
    chart,
    beforeMove(run) {
      startBeat(run, chart)
    },
    contact(run) {
      return zones(run).some((f) => hitsZone(f, run.x, run.y))
    },
    mission(run) {
      if (run.exitOpen) return ['进入星门', 1]
      if (run.objectiveComplete) return ['集齐水果', run.collected.size / run.level.fruitSpots.length]
      if (run.level.mode === 'survive') {
        return ['生存 ' + Math.ceil(run.level.duration - run.clockTime) + ' 秒', run.elapsed / run.level.duration]
      }
      const life = run.enemies.reduce((sum, e) => sum + e.hp, 0)
      const max = run.enemies.reduce((sum, e) => sum + (e.spawn.champion?.hp ?? 1), 0)
      const countering = run.enemies.some(
        (e) => e.hp && e.counterUntil > run.elapsed && e.stunnedUntil > run.elapsed,
      )
      const exposed = run.enemies.some((e) => e.hp && !e.guarded && !e.intangible && e.stunnedUntil <= run.elapsed)
      return [(exposed ? '快踩 ' : countering ? '闪开 ' : '护盾 ') + life + '/' + max, life / max]
    },
  }
}
