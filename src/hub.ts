import type { Fleet } from './game/fleet.ts'
import { buildings, climates, requests, sites, type Site, type Climate } from './game/harbor.ts'
import { resolve } from './game/infinite/encounter.ts'
import { embark, Fight } from './game/infinite/fight.ts'
import {
  type Choice,
  type Relic,
  equip,
  isRelic,
  itemIds,
  relics,
  repair,
  reroll,
  upgrade,
  activeCombos,
} from './game/infinite/relics.ts'
import { newTrip, kinds, type Kind, type Trip } from './game/infinite/route.ts'
import { Guide } from './game/guide.ts'
import type { Controls } from './game/run.ts'
import type { PortPage } from './ui/harbor.ts'
import type { SeaPage } from './ui/infinite.ts'

export type Entry = 'port' | 'lobby'
export type Destination = 'exit' | 'quest' | 'bay' | 'classic'
type Page = SeaPage['page'] | PortPage['page'] | 'play' | 'guide'

// The same session handles keyboard, touch and gamepad. Only the play page is
// allowed to advance simulation. No other page can affect a live room's inventory.
export class Hub {
  readonly fleet: Fleet
  page: Page
  site: Site = 'dock'
  task = 0
  kind: Kind = 'rogue'
  trip?: Trip
  fight?: Fight
  guide?: Guide
  selected?: Relic
  message = ''
  private returnPage: Page = 'lobby'
  constructor(fleet: Fleet, entry: Entry) {
    this.fleet = fleet
    this.page = entry
    const active = requests.findIndex((q) => q === fleet.tracked)
    if (active >= 0) this.task = active
    else
      this.task = Math.max(
        0,
        requests.findIndex((q) => {
          const { ready, paid, done } = fleet.progress(q)
          return ready && !paid && done
        }),
      )
    this.site = sites.find((k) => !fleet.save.sites[k]) ?? 'dock'
  }
  private continue(t: Trip) {
    this.trip = t
    this.fleet.store(t)
    this.fight = undefined
    if (t.phase === 'battle') {
      this.fight = new Fight(t)
      this.page = 'play'
    } else if (t.phase === 'prize' || t.phase === 'draft') this.page = 'draft'
    else if (t.phase === 'encounter') this.page = 'encounter'
    else if (t.phase === 'route') this.page = 'route'
    else this.page = 'result'
  }
  private leaveTrip() {
    this.trip = undefined
    this.fight = undefined
    this.page = 'lobby'
  }
  private back(): Destination | undefined {
    switch (this.page) {
      case 'port':
      case 'lobby':
        return 'exit'
      case 'log':
      case 'jobs':
        this.page = 'port'
        break
      case 'guide':
        this.guide = undefined
        this.page = 'resume'
        break
      case 'play':
        this.page = 'resume'
        break
      case 'resume':
        this.page = 'play'
        break
      case 'gear':
      case 'catalog':
        this.page = this.returnPage
        break
      default:
        this.leaveTrip()
    }
  }
  // Defer changes to the tracked destination until all voyage art is ready.
  needsBay(action: string) {
    if (action === 'rescue' || action === 'go-bay') return true
    const q = requests[this.task]
    return action === 'go-job' && (!!q.stops || q.target === 'crew' || q.target === 'chests')
  }
  act(action: string, now = Date.now(), seed?: number): Destination | undefined {
    this.message = ''
    const f = this.fleet
    const t = this.trip
    const q = requests[this.task]
    if (action === 'back') return this.back()
    if (this.guide) {
      if (action === 'speed') this.guide.changeSpeed()
      if (action === 'hold') {
        if (this.guide.done) {
          this.guide.seek(0)
          this.guide.paused = false
        } else this.guide.togglePause()
      }
      return
    }
    if (this.page === 'play') {
      if (action === 'pause') this.page = 'resume'
      return
    }
    switch (action) {
      case 'port':
        this.leaveTrip()
        this.page = 'port'
        return
      case 'jobs':
      case 'log':
        this.page = action
        return
      case 'go-bay':
        return 'bay'
      case 'rescue':
        if (q.owner && f.guideRescue(q.owner)) return 'quest'
        return
      case 'go-job':
        if (q.stops && !f.progress(q).paid) {
          f.track(q.id)
          return 'quest'
        }
        if (q.target === 'classic') return 'classic'
        if (q.target === 'crew' || q.target === 'chests') return 'bay'
        this.kind = q.target && q.target !== 'any' ? q.target : 'rogue'
        this.leaveTrip()
        return
      case 'track':
        if (f.track(q.id)) this.message = '正在追踪 · ' + q.name
        return
      case 'untrack':
        f.track('')
        return
      case 'claim':
        if (f.claim(q.id)) this.message = '委托交付　木料 ＋' + q.wood
        return
      case 'build':
        if (f.build(this.site))
          this.message = buildings[this.site].name + ' ' + f.save.sites[this.site] + ' 级 · 建设完成'
        return
      case 'lobby':
        this.leaveTrip()
        return
      case 'instructions':
        this.page = 'instructions'
        return
      case 'begin':
      case 'again': {
        const pending = action === 'begin' ? f.pending(this.kind, now) : undefined
        this.continue(
          pending ?? newTrip(this.kind, now, seed ?? Math.floor(Math.random() * 4294967296), f.save.sites.dock),
        )
        return
      }
      case 'reset':
        this.page = 'reset'
        return
      case 'safe':
      case 'pact':
        if (t && resolve(t, action)) this.continue(t)
        return
      case 'show-guide': {
        if (this.page === 'resume' && this.fight) {
          const { run, route } = this.fight
          this.guide = new Guide({ level: run.level, route }, run, 'pause')
          this.page = 'guide'
        }
        return
      }
      case 'resume':
        if (this.fight) this.page = 'play'
        return
      case 'catalog':
      case 'gear': {
        this.selected = itemIds.find((k) => t?.bag[k])
        this.returnPage = this.page
        this.page = action
        return
      }
      case 'heal':
        if (t && repair(t)) {
          f.store(t)
          this.message = '补给完成 · 生命 ＋1'
        }
        return
      case 'upgrade': {
        const id = this.selected
        if (t && id && upgrade(t, id)) {
          f.store(t)
          this.message = relics[id].name + ' · 强化至 ' + t.bag[id] + ' 级'
        }
        return
      }
      case 'reroll':
        if (t && reroll(t)) f.store(t)
        else this.message = '没有更多新宝物'
        return
    }
    if (action.startsWith('site-')) {
      const id = action.slice(5) as Site
      if (sites.includes(id)) this.site = id
    } else if (action.startsWith('climate-')) {
      const id = action.slice(8) as Climate
      if (f.weather(id))
        this.message = id === 'wind' ? '顺风 · 晨星港、鱼市、风筝崖、灯塔开启气流' : '露天区域 · ' + climates[id]
    } else if (action.startsWith('view-job-')) {
      const i = requests.findIndex((job) => job.id === action.slice(9))
      if (i >= 0) {
        this.task = i
        this.page = 'jobs'
      }
    } else if (action.startsWith('job-')) {
      const i = Number(action.slice(4))
      if (requests[i]) this.task = i
    } else if (action.startsWith('kind-')) {
      const id = action.slice(5) as Kind
      if (kinds.includes(id)) this.kind = id
    } else if (action.startsWith('inspect-')) {
      const id = action.slice(8)
      if (isRelic(id)) this.selected = id
    } else if (action.startsWith('take-') && t) {
      const n = activeCombos(t.bag).length
      const offer = action.slice(5) as Choice
      if (equip(t, offer)) {
        this.continue(t)
        const combos = activeCombos(t.bag)
        if (combos.length > n)
          this.message = '新组合 · ' + combos.find((c) => c.pair.some((id) => id === offer))!.name
      }
    } else if (action.startsWith('sail-') && t) {
      const fight = embark(t, Number(action.slice(5)))
      if (fight) {
        this.fight = fight
        f.store(t)
        this.page = 'play'
      }
    }
  }
  tick(input: Controls) {
    if (this.guide) {
      this.guide.advance()
      if (this.guide.done) this.guide.paused = true
      return
    }
    if (this.page !== 'play' || !this.fight) return
    const fight = this.fight
    fight.tick(input)
    if (fight.done) {
      this.fleet.store(fight.trip)
      this.page = fight.trip.phase === 'prize' ? 'draft' : 'result'
    }
  }
}
