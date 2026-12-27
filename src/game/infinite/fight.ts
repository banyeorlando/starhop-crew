import { levels, routes, timeLimit } from '../levels.ts'
import { Run, type Controls, type RunEvent } from '../run.ts'
import { reward } from './encounter.ts'
import { bonuses } from './relics.ts'
import { skyline } from './skyline.ts'
import { passages, totalFloors, type Bounty, type Trip, type RoomId } from './route.ts'

export function roomFor(t: Trip, id: RoomId, depth = t.cleared) {
  if (id === 'skyline') {
    const room = skyline(t.seed, depth + 1)
    return { ...room, par: Math.ceil((room.route.length / 15) * 1.4 + 2) }
  }
  return { route: routes[id], level: levels[id], par: timeLimit(id) }
}
export function bountyLabel(bounty: Bounty, par: number) {
  switch (bounty) {
    case 'supply':
      return '补给 · 通关回一心'
    case 'elite':
      return '强敌 · 加 10 星砂'
    case 'guard':
      return '无伤 · 加 8 星砂'
    case 'orchard':
      return '全果 · 加 8 星砂'
    case 'speed':
      return par + ' 秒内 · 加 8 星砂'
  }
}
export function embark(t: Trip, fork: number) {
  if (t.phase !== 'route' || !passages(t)[fork]) return
  t.phase = 'battle'
  t.fork = fork
  return new Fight(t)
}

// A trip is saved at room boundaries. A fresh attempt reconstructs this room
// from its entrance state. Nothing gained inside a room can be banked twice.
export class Fight {
  readonly trip: Trip
  readonly index: RoomId
  readonly par: number
  readonly route: string
  readonly bounty: Bounty
  readonly run: Run
  readonly power: ReturnType<typeof bonuses>
  energy: number
  hits = 0
  nectar = 0
  ticks = 0
  message = ''
  private until = 0

  constructor(t: Trip) {
    if (t.phase !== 'battle') throw Error('请先选择航线')
    this.trip = t
    const p = passages(t)[t.fork]
    this.index = p.index
    const room = roomFor(t, p.index)
    this.route = room.route
    this.par = room.par
    this.bounty = p.bounty
    this.power = bonuses(t)
    this.energy = this.power.energy
    this.nectar = t.nectar
    this.run = new Run(room.level, 0, this.power)
  }
  get done() {
    return this.trip.phase !== 'battle'
  }
  private tell(msg: string) {
    this.message = msg
    this.until = this.run.elapsed + 1.1
  }
  cast() {
    const r = this.run
    if (this.done || r.status !== 'playing' || this.energy <= 0 || r.invincible > 0) return false
    this.energy--
    r.invincible = this.power.shield
    r.events.push({ type: 'key', x: r.x, y: r.y - 14 })
    this.tell('星盾展开')
    return true
  }
  private collect(count: number) {
    const { run: r, power } = this
    if (Number.isFinite(power.bite) && ++this.nectar >= power.bite) {
      this.nectar = 0
      if (r.hearts < r.maxHearts) {
        r.hearts++
        this.tell('蜜露 · 回一心')
      }
    }
    if (count % power.charge === 0 && this.energy < 3) {
      this.energy++
      this.tell('星盾充能')
    }
  }
  private empower(event: RunEvent) {
    const r = this.run
    const b = this.trip.bag
    if (event.type === 'hurt') this.hits++
    if (event.type === 'stomp' && b.spur) r.invincible = Math.max(r.invincible, b.spur)
    if (event.reason === 'airJump' && this.power.landing) r.invincible = Math.max(r.invincible, 0.5)
    if ((event.reason === 'token' || event.type === 'flag') && b.bell)
      r.invincible = Math.max(r.invincible, b.bell)
  }
  tick(input: Controls) {
    if (this.done) return
    const r = this.run
    const start = r.events.length
    const shield = r.aids!.guards,
      rope = r.aids!.ropes
    const count = r.collected.size
    r.tick(input)
    this.ticks++
    if (r.elapsed > this.until) this.message = ''
    if (shield > r.aids!.guards) this.tell('护符 · 抵挡')
    else if (rope > r.aids!.ropes) this.tell('救生索 · 免扣心')
    for (let n = count; n < r.collected.size; n++) this.collect(n + 1)
    for (let i = start; i < r.events.length; i++) this.empower(r.events[i])
    if (r.status === 'lost' || r.status === 'finished') this.settle()
  }
  private settle() {
    const { trip: t, run: r, power: p, hits, bounty, ticks } = this
    const won = r.status === 'finished'
    const fruit = r.collected.size
    const full = fruit === r.level.fruitSpots.length
    const quick = r.clockTime <= this.par
    const boss = r.level.mode === 'boss'
    const extra =
      bounty === 'elite'
        ? 10
        : (bounty === 'guard' && !hits) || (bounty === 'orchard' && full) || (bounty === 'speed' && quick)
          ? 8
          : 0
    const bonus = reward(t, fruit, full, quick, !hits)
    const sand = won ? bonus.sand + 5 + Math.min(12, fruit) + 4 * (t.bag.pouch ?? 0) + extra : 0
    const score = won
      ? bonus.score +
        100 +
        fruit * 10 +
        Math.max(0, this.par - Math.ceil(r.clockTime)) * 5 +
        (hits ? 0 : 100 + p.perfectBonus) +
        (full ? 100 : 0) +
        (boss ? 200 : 0) +
        extra * 5
      : 0
    t.last = { index: this.index, ticks, fruit, sand, hits, score }
    if (t.pact && won) t.last.bonus = t.pact
    delete t.pact
    t.hits += hits
    t.hearts = r.hearts
    t.ticks += ticks
    if (!won) {
      t.phase = 'lost'
      return
    }
    t.score += score
    t.sand += sand
    t.fruit += fruit
    t.nectar = this.nectar
    t.hearts = Math.min(p.capacity, t.hearts + bonus.heal + Number(bounty === 'supply'))
    if (boss) {
      t.bosses++
      if (p.bossHeal) t.hearts = p.capacity
    }
    t.cleared++
    t.phase = t.cleared === totalFloors(t.kind) ? 'won' : 'prize'
  }
}
