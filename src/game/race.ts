import { shadow } from './crew.ts'
import { Guide } from './guide.ts'
import type { Hero } from './heroes.ts'
import { levels, stageIds, timeLimit } from './levels.ts'
import { decodeTape, MAX_FRAMES, type Movie, Recorder, type TapeLibrary } from './replay.ts'
import { type Controls, Run } from './run.ts'

export interface SafePoint {
  stage: string
  tape: string
  x: number
  y: number
  hearts: number
  fruit: number
  checkpoint: boolean
}

export type ReplayKind = 'last' | 'best' | 'demo'

const lookAhead = 24 // 200 ms of neutral input at 120 Hz
const lookBack = 4 * 120
const idle = { axis: 0, pressed: false, held: false }

// Only copy simulation state produced locally by the game. The immutable
// level and enemy spawns contain callbacks. Keep their prototypes and clone
// the remaining data together to preserve the player's platform reference.
function fork(run: Run) {
  const { level, enemies, ...state } = run
  const copy = new Run(level)
  Object.assign(copy, structuredClone(state))
  for (const [i, enemy] of enemies.entries()) {
    Object.assign(copy.enemies[i], enemy, { shot: enemy.shot && { ...enemy.shot } })
  }
  return copy
}

function safe(run: Run) {
  const probe = fork(run)
  // Coasting off an edge can be harmless. Only extend the probe if the
  // player is still falling, stopping on the first landing or rebound.
  for (let i = 0; i < lookAhead * 4; i++) {
    probe.tick(idle)
    if (probe.status === 'hurt' || probe.status === 'lost' || probe.hearts < run.hearts) return false
    if (probe.status === 'finished') return true
    if (i + 1 >= lookAhead && (probe.grounded || probe.vy <= 0 || probe.y <= run.y + 8)) return true
  }
  return false
}

// From the same input history prefer the newest safe landing with the same
// puzzle state. Later prefixes always contain at least as much fruit. Never
// roll a player back across a flag or restore a heart lost before pausing.
function saferPrefix(base: Run, end: Run, inputs: Controls[], from: number) {
  if (safe(end)) return inputs.length
  const probe = fork(base)
  let keep = inputs.length,
    matched = false
  const active = [...end.activated]
  let grounded = false
  for (let frame = from; frame < inputs.length; frame++) {
    if (frame > from) {
      probe.tick(inputs[frame - 1])
      probe.events.length = 0
    }
    const landed = !grounded && probe.stableFloor
    grounded = probe.stableFloor
    if (
      !grounded ||
      probe.status !== 'playing' ||
      probe.hearts !== end.hearts ||
      probe.checkpoint !== end.checkpoint
    )
      continue
    // Check each landing, every frame of the last 200 ms and one frame
    // per 1/30 s in between. This also catches very short stops.
    const left = inputs.length - frame
    if (!landed && left > lookAhead && left % 4) continue
    const same =
      probe.activated.size === active.length &&
      active.every((k) => probe.activated.has(k)) &&
      (probe.custom.energy ?? 0) === (end.custom.energy ?? 0)
    if ((same || !matched) && safe(probe)) {
      keep = frame
      matched = same
    }
  }
  return keep
}

// All classic attempts come through here. Demonstrations and practice forks
// are entirely separate Runs and never enter the recorder or the score path.
export class Race {
  readonly run: Run
  readonly best?: Movie
  readonly ghost?: Run
  private readonly index: number
  private readonly actor: Hero
  private readonly library: TapeLibrary
  private readonly recorder = new Recorder()
  private rewound = false
  saved = false
  constructor(index: number, trial: boolean, actor: Hero, library: TapeLibrary) {
    this.index = index
    this.actor = actor
    this.library = library
    this.run = new Run(levels[index], trial ? timeLimit(index) : 0)
    this.best = library.read(index, trial)
    if (this.best) this.ghost = new Run(this.run.level, this.run.limit)
  }
  get length() {
    return this.recorder.length
  }
  get recoveredEarlier() {
    return this.rewound
  }
  get watchable() {
    return this.length > 0 && this.length <= MAX_FRAMES
  }
  get shade() {
    if (this.ghost && this.best) return shadow(this.ghost, this.best.clip.actor)
  }

  // An input tape restores enemy clocks, collectibles, the flag and the front
  // half of the movie without trusting a snapshot of mutable world objects.
  suspend(): SafePoint | undefined {
    const r = this.run
    if (r.limit || !this.watchable || r.status !== 'playing' || !r.stableFloor) return
    return {
      stage: stageIds[this.index],
      tape: this.recorder.encode(),
      x: r.x,
      y: r.y,
      hearts: r.hearts,
      fruit: r.collected.size,
      checkpoint: r.checkpoint,
    }
  }

  static recover(index: number, actor: Hero, library: TapeLibrary, point: unknown) {
    if (!point || typeof point !== 'object' || !levels[index]) return
    const p = point as Partial<SafePoint>
    if (p.stage !== stageIds[index]) return
    const inputs = decodeTape(p.tape)
    if (!inputs) return
    const race = new Race(index, false, actor, library)
    // Play the long prefix just once. Inspect only the last four seconds
    // before letting the recorder and ghost advance to the chosen frame.
    // Browsers without a state copier can still validate the exact tape.
    const canProbe = typeof structuredClone === 'function'
    const start = canProbe ? Math.max(0, inputs.length - lookBack) : inputs.length
    if (!race.replay(inputs, start)) return
    const r = canProbe ? fork(race.run) : race.run
    for (let i = start; i < inputs.length; i++) {
      r.tick(inputs[i])
      if (r.status === 'finished' || r.status === 'lost') return
      r.events.length = 0
    }
    if (
      r.status !== 'playing' ||
      !r.stableFloor ||
      typeof p.x !== 'number' ||
      !Number.isFinite(p.x) ||
      Math.abs(r.x - p.x) > 0.001 ||
      r.y !== p.y ||
      r.hearts !== p.hearts ||
      r.collected.size !== p.fruit ||
      r.checkpoint !== p.checkpoint
    )
      return
    if (!canProbe) return race
    const keep = saferPrefix(race.run, r, inputs, start)
    if (!race.replay(inputs, keep)) return
    race.rewound = keep < inputs.length
    return race
  }

  private replay(inputs: Controls[], until: number) {
    while (this.length < until) {
      // Never run the scoring side effects of a completed clip.
      this.advance(inputs[this.length])
      if (this.run.status === 'finished' || this.run.status === 'lost') return false
      this.run.events.length = 0
    }
    return true
  }

  private advance(input: Controls) {
    if (this.ghost && this.best && this.length < this.best.inputs.length) {
      this.ghost.tick(this.best.inputs[this.length])
      this.ghost.events.length = 0
    }
    this.recorder.push(input)
    this.run.tick(input)
  }
  tick(input: Controls) {
    if (this.run.status === 'finished' || this.run.status === 'lost') return
    this.advance(input)
    if (this.run.stars && this.watchable) {
      this.saved = this.library.save(this.index, {
        stage: stageIds[this.index],
        trial: !!this.run.limit,
        actor: this.actor,
        tape: this.recorder.encode(),
      })
    }
  }

  movie(kind: ReplayKind, previous: Guide['previousScreen']) {
    if (kind === 'demo') return new Guide(this.index, this.run, previous)
    const pb = kind === 'best' ? this.library.read(this.index, !!this.run.limit) : undefined
    const inputs = kind === 'best' ? pb?.inputs : decodeTape(this.recorder.encode())
    if (!inputs) return
    const fall = kind === 'last' && previous === 'lost'
    const tape = new Guide(this.index, this.run, previous, {
      inputs,
      actor: pb?.clip.actor ?? this.actor,
      label: kind === 'best' ? '最佳录像' : fall ? '失误回放' : '本局回放',
    })
    if (fall) tape.seek(Math.max(0, inputs.length - 720))
    return tape
  }
}
