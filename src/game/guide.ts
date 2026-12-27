import type { Hero } from './heroes.ts'
import { levels, routes, type CourseEntry } from './levels.ts'
import { playRoute } from './replay.ts'
import { Run, type Controls } from './run.ts'

interface Review {
  inputs: Controls[]
  actor: Hero
  label: string
}

export class Guide {
  readonly previous: Run
  readonly previousScreen: 'pause' | 'lost' | 'finished'
  readonly actor?: Hero
  readonly label: string
  readonly length: number
  run: Run
  private readonly route: string
  private readonly inputs?: Controls[]
  private stepTime = 0
  frame = 0
  hint = ''
  speed = 1
  paused = false

  changeSpeed() {
    this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 2 : 1
  }

  togglePause() {
    this.paused = !this.paused
  }

  constructor(
    index: number | CourseEntry,
    previous: Run,
    previousScreen: Guide['previousScreen'],
    review?: Review,
  ) {
    this.previous = previous
    this.previousScreen = previousScreen
    const room = typeof index === 'number' ? { level: levels[index], route: routes[index] } : index
    this.run = new Run(room.level, previous.limit)
    this.route = room.route
    this.actor = review?.actor
    this.label = review?.label ?? '通关示范'
    this.inputs = review?.inputs
    this.length = this.inputs?.length ?? this.route.length * 8
  }

  get done() {
    return this.run.status === 'finished' || this.run.status === 'lost' || this.frame >= this.length
  }

  advance() {
    if (this.done || this.paused) return
    const input = this.inputs?.[this.frame] ?? playRoute(this.route, this.frame)
    this.run.tick(input)
    const { pressed, drop, axis } = input
    if (pressed || drop) {
      this.hint = drop ? '下穿' : this.run.flipTime ? '二段跳' : '跳跃'
      this.stepTime = this.frame + 33
    } else if (this.frame >= this.stepTime) {
      this.hint = axis > 0 ? '向右' : axis < 0 ? '向左' : '等待'
    }
    this.frame++
    if (this.done) this.hint = this.run.status === 'finished' ? '完成' : '结束'
  }

  // Re-simulate from tick zero, including hazards and enemy clocks. Skipped
  // frames do not enqueue sound or animation events in the destination frame.
  seek(tick: number) {
    const paused = this.paused
    this.paused = false
    this.run = new Run(this.run.level, this.previous.limit)
    this.frame = this.stepTime = 0
    this.hint = ''
    while (this.frame < tick && !this.done) {
      this.advance()
      this.run.events.length = 0
    }
    this.paused = paused
  }

  fork() {
    if (this.run.status !== 'playing' || this.done) return
    const copy = new Run(this.run.level, this.previous.limit)
    for (let i = 0; i < this.frame; i++) {
      copy.tick(this.inputs?.[i] ?? playRoute(this.route, i))
      copy.events.length = 0
    }
    return copy
  }
}
