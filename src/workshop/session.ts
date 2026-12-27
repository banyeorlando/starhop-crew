import { Run, type Controls } from '../game/run.ts'
import { Recorder, decodeTape } from '../game/replay.ts'
import { compile } from './board.ts'
import { type Project, proof } from './project.ts'
import { type Incident } from './overlay.ts'

export class Session {
  readonly run: Run
  readonly project: Project
  readonly replay: boolean
  readonly incidents: Incident[] = []
  private readonly recorder = new Recorder()
  private frames?: Controls[]
  private cursor = 0
  ready: boolean
  paused = false
  speed = 1

  constructor(project: Project, replay: boolean) {
    this.project = project
    this.replay = replay
    if (replay) {
      const frames = decodeTape(project.tape)
      if (!frames || !proof(project)) throw new Error('没有可复现的通关录像')
      this.frames = frames
    }
    this.ready = !replay
    this.run = new Run(compile(project.board))
  }
  get done() {
    return this.run.status === 'lost' || this.run.status === 'finished'
  }
  changeSpeed() {
    this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 2 : 1
  }
  tick(input: Controls) {
    if (this.paused || this.done) return
    if (this.ready && !input.axis && !input.pressed && !input.drop) return
    this.ready = false
    if (this.frames) input = this.frames[this.cursor++]
    else this.recorder.push(input)
    const hearts = this.run.hearts
    this.run.tick(input)
    if (!this.replay && this.run.hearts < hearts) {
      const { x, y, elapsed } = this.run
      this.incidents.push({ x, y, time: elapsed })
    }
  }
  best(): Project | undefined {
    if (this.replay || this.run.status !== 'finished') return
    const candidate = { board: this.project.board, tape: this.recorder.encode() }
    const result = proof(candidate)
    if (!result) return
    const prior = proof(this.project)
    if (prior && (prior.stars > result.stars || (prior.stars === result.stars && prior.seconds <= result.seconds)))
      return
    return candidate
  }
}
