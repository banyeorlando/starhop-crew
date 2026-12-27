import { shadow } from './crew.ts'
import { Guide } from './guide.ts'
import type { Hero } from './heroes.ts'
import { levels, stageIds, timeLimit } from './levels.ts'
import { decodeTape, MAX_FRAMES, type Movie, Recorder, type TapeLibrary } from './replay.ts'
import { type Controls, Run } from './run.ts'

export type ReplayKind = 'last' | 'best' | 'demo'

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
  get watchable() {
    return this.length > 0 && this.length <= MAX_FRAMES
  }
  get shade() {
    if (this.ghost && this.best) return shadow(this.ghost, this.best.clip.actor)
  }

  tick(input: Controls) {
    if (this.run.status === 'finished' || this.run.status === 'lost') return
    if (this.ghost && this.best && this.length < this.best.inputs.length) {
      this.ghost.tick(this.best.inputs[this.length])
      this.ghost.events.length = 0
    }
    this.recorder.push(input)
    this.run.tick(input)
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
