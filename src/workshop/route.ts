import { type Point } from '../game/levels.ts'
import { Run, type Controls } from '../game/run.ts'
import { decodeTape, playRoute } from '../game/replay.ts'
import { type Project } from './project.ts'
import { compile } from './board.ts'

export interface Proof {
  stars: number
  seconds: number
  fruit: number
  trace: Point[]
}

export function proof(project: Project): Proof | undefined {
  const frames = decodeTape(project.tape)
  if (!frames) return
  let run: Run
  try {
    run = new Run(compile(project.board))
  } catch {
    return
  }
  const trace: Point[] = []
  const sample = () => trace.push({ x: run.x, y: run.y })
  for (let i = 0; i < frames.length; i++) {
    if (run.status === 'lost' || run.status === 'finished') return
    if (i % 6 === 0 && run.status === 'playing') sample()
    run.tick(frames[i])
    run.events.length = 0
  }
  if (run.status !== 'finished' || !run.grounded || run.y !== run.level.goal.y || !run.exitOpen) return
  sample()
  return { trace, stars: run.stars, fruit: run.collected.size, seconds: run.elapsed }
}

// A classic course encodes eight physics frames per character. Preserve button
// edges even when a tap starts between two samples, then verify the result.
function resample(frames: Controls[], phase: number) {
  let route = ''
  let start = 0
  while (start < frames.length) {
    const end = Math.min(frames.length, route.length * 8 + 8 - phase)
    const edge = frames.slice(start, end).find((f) => f.pressed || f.drop)
    const reference = edge ?? frames[start]
    const dir = reference.axis + 1
    route += reference.drop ? 'd' : reference.pressed ? 'LIR'[dir] : reference.held ? '<^>'[dir] : 'lir'[dir]
    start = end
  }
  return route
}

export function verifiedRoute(project: Project): string | undefined {
  if (proof(project)?.stars !== 3) return
  const frames = decodeTape(project.tape)!
  const level = compile(project.board)
  const tried = new Set<string>()
  for (const phase of [0, 4, 2, 6, 1, 3, 5, 7]) {
    const route = resample(frames, phase)
    if (tried.has(route)) continue
    tried.add(route)
    const run = new Run(level)
    for (let t = 0; t < route.length * 8; t++) {
      run.tick(playRoute(route, t))
      run.events.length = 0
      if (run.status === 'finished' && run.stars === 3 && (!level.flag || run.checkpoint))
        return route.slice(0, Math.floor(t / 8) + 1)
      if (run.status !== 'playing' || run.hearts < run.maxHearts) break
    }
  }
}
