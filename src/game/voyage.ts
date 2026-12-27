import { BayWorld, readBay, type BayFrame, type BayTrial } from './bay/index.ts'
import { Crew, readTeam, type Team, type Orders } from './crew.ts'
import type { Hero } from './heroes.ts'
import type { Controls } from './run.ts'

export const BAY_SAVE = 'starhop-crew.bay.1'
export const TEAM_SAVE = 'starhop-crew.team.1'
type Local = Pick<Storage, 'getItem' | 'setItem'>

export class Voyage {
  readonly world: BayWorld
  readonly crew: Crew
  private readonly storage?: Local
  private revision = 0
  private captain?: Hero
  team: Team
  started = false
  temporary = false

  constructor(lead: Hero, storage?: Local, trial?: BayTrial) {
    if (trial) {
      this.world = new BayWorld(undefined, trial)
      this.team = [...trial.team]
      this.crew = new Crew(this.team)
      return
    }
    this.storage = storage
    let data = null,
      team = null
    try {
      data = storage?.getItem(BAY_SAVE) ?? null
      team = storage?.getItem(TEAM_SAVE) ?? null
    } catch {
      this.temporary = true
    }
    this.started = !!data
    this.team = readTeam(team, lead)
    this.world = new BayWorld(readBay(data))
    this.crew = new Crew(this.team)
    this.temporary ||= !storage
  }

  pick(actor: Hero) {
    if (!this.world.trial && actor !== this.team[0]) this.team = [actor, this.team[0]]
  }

  embark() {
    this.started = true
    if (this.team[0] !== this.crew.actor || this.team[1] !== this.crew.buddy) {
      this.crew.clear()
      this.crew.team = [...this.team]
      this.captain = undefined
    }
    this.save()
  }

  private save() {
    if (!this.started || this.world.trial) return
    if (this.captain === this.crew.actor && this.world.revision === this.revision) return
    this.team = [...this.crew.team]
    try {
      if (this.revision !== this.world.revision) this.storage?.setItem(BAY_SAVE, JSON.stringify(this.world.save))
      if (this.captain !== this.crew.actor) this.storage?.setItem(TEAM_SAVE, JSON.stringify(this.team))
    } catch {
      this.temporary = true
    }
    this.captain = this.crew.actor
    this.revision = this.world.revision
  }

  travel(id: string) {
    if (!this.world.travel(id)) return false
    this.crew.clear()
    this.save()
    return true
  }

  retry() {
    this.world.retry()
    this.crew.clear()
    if (this.world.trial) this.crew.team = [...this.world.trial.team]
    this.save()
  }

  tick(input: Controls, orders: Orders) {
    const run = this.world.run
    const frame: BayFrame = { interact: orders.interact, echo: this.crew.echo, crew: this.crew }
    frame.move = (r, i) => this.crew.move(r, i, orders, frame, this.world.anchors)
    this.world.tick(input, frame)
    if (this.world.run !== run) this.crew.clear()
    this.save()
  }
}
