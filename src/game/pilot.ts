import { encores, runAction, tour, type Leg } from './bay/tour.ts'
import type { BayTrial } from './bay/types.ts'
import { Voyage } from './voyage.ts'
import type { Team } from './crew.ts'

export class Pilot {
  private readonly team: Team
  private step = 0
  speed = 1
  paused = false
  voyage: Voyage
  index = 0
  readonly total: number
  private readonly legs: Leg[]
  private readonly trial?: BayTrial
  private readonly rematch?: keyof typeof encores
  hint = ''
  private ttl = 0

  constructor(team: Team, trial?: BayTrial, rematch?: keyof typeof encores) {
    this.trial = trial
    this.rematch = rematch
    this.team = [...(trial?.team ?? team)]
    this.legs = trial
      ? [{ id: trial.id, route: trial.route }]
      : rematch
        ? [{ id: 'whale', route: encores[rematch].route }]
        : tour
    if (trial) this.speed = 0.5
    this.total = this.legs.length
    this.voyage = this.start()
  }

  private start() {
    if (this.rematch) {
      const initial = new Pilot(this.team)
      while (!initial.done) initial.advance()
      const v = initial.voyage
      const run = v.world.run
      for (const key of encores[this.rematch].approach)
        for (let n = 0; n < 8; n++) {
          const { input, orders } = runAction(key, n)
          v.tick(input, orders)
          if (v.world.run !== run) return v
        }
      throw new Error('The pilot did not reach the replay bell')
    }
    const result = new Voyage(this.team[0], undefined, this.trial)
    result.team = [...this.team]
    result.embark()
    result.world.guideDoor = this.legs[0].to
    return result
  }

  get done() {
    return (
      this.index === this.total - 1 &&
      (this.step >= this.legs[this.index].route.length * 8 || this.voyage.world.run.status === 'finished')
    )
  }

  advance() {
    if (this.paused || this.done) return
    const leg = this.legs[this.index]
    const { input, orders } = runAction(leg.route[Math.floor(this.step / 8)], this.step)
    const room = this.voyage.world.run
    this.voyage.tick(input, orders)
    const edge = orders.echo
      ? 'C 回声'
      : orders.swap
        ? 'Q 换人'
        : orders.trigger
          ? 'X 技能'
          : orders.interact
            ? 'E 互动'
            : input.pressed
              ? '跳跃'
              : input.drop
                ? '下穿'
                : ''
    if (edge) {
      this.hint = edge
      this.ttl = 38
    } else if (--this.ttl <= 0)
      this.hint = orders.skill ? '按住 X' : input.axis > 0 ? '向右' : input.axis < 0 ? '向左' : '等待'
    this.step++
    if (room !== this.voyage.world.run) {
      this.index++
      this.step = 0
      this.voyage.world.guideDoor = this.legs[this.index]?.to
    } else if (this.step >= leg.route.length * 8 && leg.to) {
      throw new Error('Lost the course in ' + leg.id)
    }
  }

  changeSpeed() {
    this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 2 : 1
  }

  seekRoom(id: string) {
    const found = this.legs.findIndex((leg) => leg.id === id)
    if (found >= 0) this.seek(found)
  }

  seek(index: number) {
    const stop = Math.min(Math.max(index, 0), this.total - 1)
    if (this.index >= stop) {
      this.voyage = this.start()
      this.index = this.step = 0
      this.hint = ''
      this.ttl = 0
    }
    const held = this.paused
    this.paused = false
    while (this.index < stop && !this.done) {
      this.advance()
      this.voyage.crew.effects.length = 0
      this.voyage.world.run.events.length = 0
    }
    this.paused = held
  }
}
