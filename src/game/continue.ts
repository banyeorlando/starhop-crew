import { byId } from './bay/rooms.ts'
import { findTrial } from './duo.ts'
import type { Fleet } from './fleet.ts'
import { kinds, styles, kindLabel, type Kind } from './infinite/route.ts'
import { stageIds } from './levels.ts'
import { MAX_FRAMES } from './replay.ts'
import type { Race, SafePoint } from './race.ts'

const LAST = 'starhop-crew.last.1'
const POINT = 'starhop-crew.point.1'
type Local = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Place = 'classic' | 'bay' | 'port' | `sea/${Kind}` | `trial/${string}`
export interface QuickLink {
  destination: 'port' | 'bay' | 'trial' | 'sea'
  label: string
  resumeTrip?: boolean
  kind?: Kind
  trial?: string
}
export function homeTarget(last: string | null, fleet: Fleet, now: number): QuickLink | undefined {
  if (last === 'port') return { destination: 'port', label: '继续 · 晨星港' }
  if (last === 'bay') {
    const room = byId.get(fleet.bay.room)
    if (room) return { destination: 'bay', label: '远征 · ' + room.name }
  }
  if (last?.startsWith('trial/')) {
    const trial = findTrial(last.slice(6))
    if (trial) return { destination: 'trial', trial: trial.id, label: '试炼 · ' + trial.name }
  }
  if (last?.startsWith('sea/')) {
    const kind = last.slice(4) as Kind
    if (!kinds.includes(kind)) return
    const trip = fleet.pending(kind, now)
    return {
      destination: 'sea',
      kind,
      resumeTrip: !!trip,
      label: styles[kind].name + (trip ? ' · 第 ' + (trip.cleared + 1) + ' ' + kindLabel(kind) : ' · 航线'),
    }
  }
}

// Device-local hints only. They never enter exported progress or overwrite a score.
export class ContinueBook {
  private db?: Local
  last: string | null = null
  private temporary = false
  private point?: SafePoint
  private savedAt = 0
  private savedFruits = 0
  private savedFlag = false
  constructor(store?: Local) {
    this.db = store
    this.refresh()
  }
  refresh() {
    if (!this.db || this.temporary) return false
    const previous = this.last
    const stage = this.point?.stage
    try {
      this.last = this.db.getItem(LAST)
      const raw = this.db.getItem(POINT)
      this.point = undefined
      if (raw && raw.length <= MAX_FRAMES * 2 + 1024) {
        const data = JSON.parse(raw)
        if (typeof data?.stage === 'string' && typeof data.tape === 'string' && data.tape.length <= MAX_FRAMES * 2)
          this.point = data
      }
    } catch {
      /* The normal progress keys are independent. */
    }
    return this.last !== previous || this.point?.stage !== stage
  }
  remember(place: Place) {
    if (this.last === place) return
    this.last = place
    try {
      this.db?.setItem(LAST, place)
    } catch {
      this.temporary = true
    }
  }
  lookup(index: number) {
    return this.point?.stage === stageIds[index] ? this.point : undefined
  }
  clear() {
    this.savedAt = 0
    this.savedFruits = 0
    this.savedFlag = false
    if (!this.point) return
    this.point = undefined
    try {
      this.db?.removeItem(POINT)
    } catch {
      this.temporary = true
    }
  }
  capture(race: Race, force = false) {
    const r = race.run
    if (r.limit) return
    if (r.status !== 'playing' || (this.point && this.point.hearts !== r.hearts)) {
      this.clear()
      return
    }
    if (race.length > MAX_FRAMES) return this.clear()
    if (!r.stableFloor || !race.watchable) return
    // Bound synchronous writes on phones, while never missing a newly reached flag.
    const change = r.collected.size !== this.savedFruits
    if (!force && this.savedFlag === r.checkpoint && r.elapsed - this.savedAt < (change ? 0.55 : 2)) return
    const point = race.suspend()
    if (!point) return
    this.savedAt = r.elapsed
    this.savedFruits = r.collected.size
    this.savedFlag = r.checkpoint
    this.point = point
    try {
      this.db?.setItem(POINT, JSON.stringify(point))
    } catch {
      this.temporary = true
    }
  }
}

// A manual pause resumes immediately. A system interruption arms one optional
// countdown, with no wall-clock catch-up if the page freezes again.
export class Countdown {
  private armed = false
  private ms = 0
  get running() {
    return this.ms > 0
  }
  protects(enabled: boolean, sameRun: boolean) {
    return this.running || (this.armed && enabled && sameRun)
  }
  interrupt() {
    this.armed = true
    this.ms = 0
  }
  cancel() {
    this.armed = false
    this.ms = 0
  }
  resume(enabled: boolean) {
    this.ms = enabled && this.armed ? 3000 : 0
    this.armed = false
  }
  tick(dt: number) {
    if (dt >= 0 && dt <= 250) this.ms = Math.max(0, this.ms - dt)
    return Math.ceil(this.ms / 1000)
  }
}
