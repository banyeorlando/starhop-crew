import type { Point } from '../schema.ts'
import type { Run } from '../run.ts'
import type { BayFrame, BayTrial } from './types.ts'

// An ability counts where its effect actually lands, never on the button edge.
export class TrialProgress {
  readonly spec: BayTrial
  count = 0
  private launched?: Point
  private gliding = 0
  private approach = 0

  constructor(spec: BayTrial) {
    this.spec = spec
  }

  get target() {
    return this.spec.goals[this.count]
  }
  get ready() {
    return this.count === this.spec.goals.length
  }

  medal(run: Run): 0 | 1 | 2 | 3 {
    if (run.status !== 'finished') return 0
    const full = run.collected.size === run.level.fruitSpots.length
    const safe = run.hearts === run.maxHearts
    if (full && safe && run.elapsed <= this.spec.gold + 1e-6) return 3
    return full || safe ? 2 : 1
  }

  advance(r: Run, frame: BayFrame, previousX: number, solved: boolean, broken: boolean) {
    if (this.ready) return false
    if (r.status !== 'playing') {
      this.launched = undefined
      this.approach = 0
      this.gliding = 0
      return false
    }
    const { crew } = frame
    if (!crew || !this.spec.team.every((actor) => crew.team.includes(actor))) return false
    const mark = this.target
    const dx = r.x - mark.x
    const dy = r.y - mark.y
    switch (mark.kind) {
      case 'hook':
        if (crew.actor !== 'frog' || crew.hook?.x !== mark.x || crew.hook.y !== mark.y || Math.hypot(dx, dy) > 20)
          return false
        break
      case 'launch': {
        const pad = crew.pad
        if (!pad || pad.y !== mark.y || Math.abs(pad.x - mark.x) > 18 || r.grounded) {
          this.launched = undefined
          return false
        }
        if (crew.actor === 'pink' && r.vy < -420 && dy >= -8) this.launched = pad
        if (this.launched !== pad || dy > -72) return false
        break
      }
      case 'glide':
        this.gliding = crew.gliding && crew.actor === 'pink' && !r.grounded ? this.gliding + 1 : 0
        if (this.gliding < 10 || Math.hypot(dx, dy - 11) > 18 || (mark.direction && r.vx * mark.direction <= 0))
          return false
        break
      case 'dash': {
        const wall = this.spec.room.items.find((i) => i.kind === 'electric')!
        if (dy <= -wall.height! || dy > 0) {
          this.approach = 0
          return false
        }
        // A dash can stop inside the field. The opening lasts until the
        // player leaves the barrier, so credit the same crossing interval.
        if (Math.abs(dx) < 15) {
          if (frame.dash && crew.actor === 'virtual' && Math.abs(previousX - mark.x) >= 15)
            this.approach = Math.sign(previousX - mark.x)
          return false
        }
        const direction = -this.approach
        this.approach = 0
        if (direction * dx <= 0 || (mark.direction && direction !== mark.direction)) return false
        break
      }
      case 'smash':
        if (!broken || !frame.slam || crew.actor !== 'mask') return false
        break
      case 'echo':
        if (!solved) return false
        break
    }
    this.count++
    return true
  }
}
