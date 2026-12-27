import type { Run } from '../run.ts'
import type { BaySave, BayThreat, Whale } from './types.ts'

const bells = [1, 2, 3, 1, 3, 2]

export function newWhale(won: boolean): Whale {
  return {
    x: 346,
    y: 84,
    facing: -1,
    hp: won ? 0 : bells.length,
    hit: false,
    attack: false,
    bell: won ? 0 : bells[0],
    phase: won ? 3 : 1,
    open: false,
  }
}

export function soundBell(run: Run, whale: Whale) {
  whale.hp--
  whale.bell = bells[bells.length - whale.hp] ?? 0
  whale.phase = Math.min(3, 1 + Math.floor((bells.length - whale.hp) / 2))
  whale.hit = true
  whale.open = false
  run.custom.struck = run.elapsed
  run.custom.boltStart = 0
}

export function tickStorm(run: Run, save: BaySave, out: BayThreat[], whale?: Whale, storm = false) {
  out.length = 0
  const t = run.elapsed
  function jet(x: number, phase: number) {
    if (phase < 0 || phase > 1.24) return
    out.push({ kind: 'jet', x: x - 14, y: 63, width: 28, height: 195, warning: phase < 0.82 })
  }
  function bolt(time: number) {
    if (time < 0 || time >= 1.35) {
      run.custom.boltStart = 0
      return
    }
    if (!run.custom.boltStart) {
      run.custom.boltStart = t
      run.custom.boltX = run.x
    }
    out.push({ kind: 'bolt', x: run.custom.boltX - 18, y: 34, width: 36, height: 202, warning: time < 1.03 })
  }
  function wave(time: number, dir: number) {
    if (time < 0 || time > 3.12) return
    const u = Math.max(0, (time - 0.62) / 2.5)
    const left = dir > 0 ? 8 : 400
    const x = time < 0.62 ? left : dir > 0 ? -40 + u * 488 : 448 - u * 488
    out.push({ kind: 'wave', x, y: 197, width: 40, height: 29, warning: time < 0.62, direction: dir })
  }
  if (save.room === 'wind') jet(216, (t % 3.9) - 1.6)
  if (save.room === 'eye') bolt((t % 4.4) - 1.85)
  if (save.room === 'reef') wave((t % 6.7) - 2.5, -1)
  if (save.room === 'rifts') {
    bolt((t % 4.7) - 1.3)
    wave((t % 6.6) - 3.4, 1)
  }
  if (!whale) return
  const since = t - (run.custom.struck || 0)
  const angle = t * 0.68
  whale.x = 224 + 122 * Math.cos(angle)
  whale.y = 84 + 25 * Math.sin(t * 1.31) - (whale.hit ? 7 : 0)
  whale.facing = Math.sin(angle) >= 0 ? -1 : 1
  whale.hit = !!run.custom.struck && since < 0.65
  if (!whale.hp) {
    whale.attack = false
    return
  }
  const phase = whale.phase
  const period = phase === 1 ? 5.6 : phase === 2 ? 5.1 : 4.65
  const pace = storm ? 1.16 : 1
  const clock = (since * pace) % period
  const repeat = since * pace >= period
  // A missed bell stays available, even when a new attack begins.
  whale.open = since >= (phase === 1 ? 2.95 : phase === 2 ? 3.4 : 3.8)
  const goalX = [0, 80, 224, 368][whale.bell]
  jet(goalX, clock - 1.1)
  if (phase > 1 || storm) {
    if (!save.flags.bridge || storm) wave(clock - 0.25, whale.hp % 2 === 0 ? -1 : 1)
    if (phase === 2 || !save.flags.bridge || repeat || storm) jet(goalX === 224 ? 80 : 448 - goalX, clock - 1.78)
  }
  if (phase === 3 || storm) bolt(clock - 2.12)
  if (storm && phase > 1) jet(whale.bell === 1 ? 224 : 368, clock - 2.86)
  whale.attack = out.some((a) => !a.warning)
}

export function inStorm(run: Run, threats: BayThreat[]) {
  return threats.some(
    (a) =>
      !a.warning && run.x + 5 > a.x && run.x - 5 < a.x + a.width && run.y > a.y && run.y - 20 < a.y + a.height,
  )
}
