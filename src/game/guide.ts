import { levels, routes } from './levels.ts'
import { Run } from './run.ts'

export class Guide {
  readonly previous: Run
  readonly previousScreen: 'pause' | 'lost'
  readonly run: Run
  private readonly route: string
  private frame = 0
  private stepTime = 0
  hint = ''
  speed = 1
  paused = false

  changeSpeed() {
    this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 2 : 1
  }

  togglePause() {
    this.paused = !this.paused
  }

  constructor(index: number, previous: Run, previousScreen: 'pause' | 'lost') {
    this.previous = previous
    this.previousScreen = previousScreen
    this.run = new Run(levels[index], previous.limit)
    this.route = routes[index]
  }

  get done() {
    return this.run.status === 'finished' || this.frame >= this.route.length * 8
  }

  advance() {
    if (this.done || this.paused) return
    const key = this.route[Math.floor(this.frame / 8)]
    const held = 'RLI<>^'.includes(key)
    const pressed = this.frame % 8 === 0 && 'RLI'.includes(key)
    const drop = this.frame % 8 === 0 && key === 'd'
    const axis = 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0
    this.run.tick({ held, pressed, axis, drop })
    if (pressed || drop) {
      this.hint = drop ? '下穿' : this.run.flipTime ? '二段跳' : '跳跃'
      this.stepTime = this.frame + 33
    } else if (this.frame > this.stepTime) {
      this.hint = axis > 0 ? '向右' : axis < 0 ? '向左' : '等待'
    }
    this.frame++
    if (this.done) this.hint = '完成'
  }
}
