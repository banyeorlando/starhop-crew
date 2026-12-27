import type { Enemy, EnemyKind, Spawn } from '../enemies.ts'
import { foe } from '../schema.ts'

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const arc = (progress: number) => Math.sin(Math.PI * progress)

// A rival crosses between two perches and then rests. The opening lasts
// slightly less than the counter guard, so chain stomps need a second target.
function advance(e: Enemy, t: number, period: number) {
  const { x, y, range } = e.spawn
  const attack = period - 1.84
  // Derive both from the same cycle. At a decimal period boundary, % can
  // otherwise report the previous phase for one frame after direction flips.
  const cycle = Math.floor(t / period)
  const phase = Math.max(0, t - cycle * period)
  const direction = cycle % 2 === 0 ? 1 : -1
  const u = Math.min(phase / attack, 1)
  const rest = phase - attack
  const crossing = (progress: number) => x - direction * range * Math.cos(Math.PI * progress)
  e.guarded = rest < 0
  e.warning = phase > period - 0.5
  e.intangible = false
  e.pose = 'idle'
  e.facing = e.guarded ? direction : -direction
  e.shot = undefined
  e.x = crossing(u)
  e.y = y

  switch (e.kind) {
    case 'pig':
    case 'rino':
      e.x = crossing(clamp((u - 0.28) / 0.64))
      if (u < 0.28) e.warning = true
      if (u > 0.28 && u < 0.92) e.pose = 'run'
      break
    case 'mushroom':
    case 'slime':
    case 'bunny':
    case 'duck': {
      const jump = (u * 2) % 1
      const highFirst = e.kind === 'bunny' || e.kind === 'duck'
      const highJump = highFirst ? u < 0.5 : u >= 0.5
      e.y -= arc(jump) * (highJump ? 93 : 49)
      if (e.guarded) e.pose = highFirst ? (jump < 0.5 ? 'jump' : 'fall') : 'run'
      break
    }
    case 'snail':
    case 'turtle':
      // Three passes finish on the opposite side, just like a single pass.
      e.x = crossing(u * 3)
      if (u > 1 / 3 && u < 2 / 3) e.facing = -direction
      if (e.guarded) e.pose = e.kind === 'snail' ? 'run' : 'spikes'
      break
    case 'chicken':
    case 'radish':
      e.y -= arc(u) * 109
      if (e.guarded) e.pose = 'run'
      break
    case 'fatBird':
    case 'rock': {
      const height = Math.min(1, u / 0.34, (1 - u) / 0.22)
      e.y -= height * 103
      e.x = crossing(Math.min(1, u / 0.6))
      if (u > 0.55 && u < 0.78) e.warning = true
      if (e.kind === 'fatBird') e.pose = !e.guarded ? 'ground' : u > 0.78 ? 'fall' : 'idle'
      else if (e.guarded) e.pose = 'run'
      break
    }
    case 'ghost':
    case 'chameleon':
      e.intangible = u > 0.08 && u < 0.62
      e.y -= arc(u) * 64
      if (u >= 0.62 && u < 0.86) e.warning = true
      break
    case 'trunk':
    case 'plant': {
      e.x = crossing(Math.min(1, u / 0.7))
      e.y -= arc(Math.min(1, u / 0.7)) * 59
      if (u >= 0.7) e.facing = -direction
      if (u >= 0.7 && e.guarded) e.warning = true
      if (u >= 0.88 && rest < 0.36) e.pose = 'attack'
      if (rest >= 0 && rest < 1.8) {
        e.shot = { sheet: e.kind, size: 6, x: e.x - direction * (21 + rest * 160), y: y - 18 }
      }
      break
    }
    case 'bat':
    case 'bird':
      e.y -= arc(u * 2) * 48
      if (!e.guarded) e.y += arc(rest / 1.84) * 38
      break
    case 'skull':
    case 'bee': {
      e.y -= arc(u) * 59
      if (!e.guarded) e.y += arc(rest / 1.84) * 25
      if (u > 0.39 && u < 0.72) e.warning = true
      if (e.kind === 'skull' && e.guarded) e.pose = 'shield'
      if (e.kind === 'bee' && u >= 0.54 && u < 0.87) e.pose = 'attack'
      const flight = phase - attack * 0.72
      if (flight >= 0 && flight < 1.05) {
        e.shot = {
          sheet: e.kind === 'bee' ? 'bee' : 'ember',
          size: 6,
          x: crossing(0.72),
          y: y - arc(0.72) * 59 + flight * 158,
        }
      }
    }
  }
  if (e.shot && (e.shot.x < 0 || e.shot.x > 384 || e.shot.y > 224)) e.shot = undefined
}

export function rival(
  kind: EnemyKind,
  hp: number,
  x: number,
  y: number,
  range: number,
  period: number,
  phase = 0,
  scale = 1.5,
): Spawn {
  return {
    ...foe(kind, x, y, range, phase),
    champion: {
      hp,
      scale,
      guardOnHit: 1.88,
      motion: (enemy, t) => advance(enemy, t, period),
    },
  }
}
