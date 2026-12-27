import { at, type Point, type Rules } from '../schema.ts'
import { STEP, type Run } from '../run.ts'

interface Gust extends Point {
  height: number
}
interface Fence extends Gust {
  phase: number
}
export interface Weather {
  gusts?: Gust[]
  gates?: Fence[]
  // Speed of the approaching storm in world pixels per second.
  storm?: number
}
export interface TravelRules extends Rules {
  weather: Weather
}

export const wind = (x: number, y: number, height: number): Gust => ({ ...at(x, y), height: 16 * height })
export const fence = (x: number, y: number, height: number, phase: number): Fence => ({
  ...wind(x, y, height),
  phase,
})

// The simulation and effects both use this clock, including after a pause.
export function power(gate: Fence, time: number) {
  const t = (time + gate.phase) % 2.8
  return t < 0.86 ? 'open' : t < 1.32 ? 'warn' : 'live'
}

function distance(run: Run) {
  return run.level.mode === 'trail' ? run.x : -run.y
}

function advanceStorm(run: Run, speed: number) {
  const { custom, level } = run
  // A respawn cancels the old wave. It starts again only on leaving the flag.
  if (run.invincible) {
    delete custom.storm
    return
  }
  if (custom.storm === undefined) {
    const origin = run.checkpoint && level.flag ? level.flag : level.start
    const start = level.mode === 'trail' ? origin.x : -origin.y
    if (distance(run) < start + 48) return
    custom.storm = start - 85
    run.events.push({ type: 'warning', x: run.x, y: run.y })
  }
  custom.storm += speed * STEP
}

export function weather(config: Weather): TravelRules {
  const { gusts = [], gates = [], storm } = config
  return {
    weather: config,
    beforeMove(run) {
      if (storm) advanceStorm(run, storm)
      for (const gust of gusts) {
        if (Math.abs(run.x - gust.x) > 23 || run.y > gust.y + 6 || run.y < gust.y - gust.height) continue
        if (run.vy >= 0) run.events.push({ type: 'jump', x: run.x, y: run.y })
        run.vy = Math.min(run.vy, -231)
      }
    },
    contact(run) {
      if (storm && run.custom.storm !== undefined && distance(run) <= run.custom.storm) return true
      return gates.some(
        (gate) =>
          Math.abs(run.x - gate.x) < 9 &&
          run.y > gate.y - gate.height &&
          run.y < gate.y + 15 &&
          power(gate, run.elapsed) === 'live',
      )
    },
    mission: storm
      ? (run) => {
          const { level, custom } = run
          const horizontal = level.mode === 'trail'
          const progress = horizontal
            ? run.x / (level.goal.x - 24)
            : (level.start.y - run.y) / (level.start.y - level.goal.y)
          if (custom.storm === undefined) return ['出发后追击', progress]
          const gap = Math.max(0, Math.ceil((distance(run) - custom.storm) / storm))
          return ['领先 ' + gap + ' 秒', progress]
        }
      : undefined,
  }
}
