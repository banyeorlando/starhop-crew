import { trials, type BayTrial } from './bay/index.ts'

export const DUO_SAVE = 'starhop-crew.relay.1'
type Store = Pick<Storage, 'getItem' | 'setItem'>
interface RecordEntry {
  medal: number
  time: number
}
export const medalNames = ['未挑战', '铜章', '银章', '金章']
export const findTrial = (id: string) => trials.find((t) => t.id === id)

export class TrialBook {
  private storage?: Store
  private scores = new Map<string, RecordEntry>()
  private dust?: string
  temporary = false

  constructor(storage?: Store) {
    this.storage = storage
    this.temporary = !storage
    let raw: string | null
    try {
      raw = storage?.getItem(DUO_SAVE) ?? null
    } catch {
      this.temporary = true
      return
    }
    try {
      const saved = JSON.parse(raw ?? 'null')
      for (const trial of trials) {
        const s = saved?.records?.[trial.id]
        if (s && [1, 2, 3].includes(s.medal) && Number.isFinite(s.time) && s.time > 0)
          this.scores.set(trial.id, { medal: s.medal, time: s.time })
      }
      if (this.scores.has(saved?.equipped)) this.dust = saved.equipped
    } catch {
      /* Keep invalid challenge data separate from the campaign. */
    }
  }

  get completed() {
    return this.scores.size
  }
  get equipped() {
    return this.dust ? findTrial(this.dust) : undefined
  }
  read(id: string) {
    return this.scores.get(id)
  }

  private persist() {
    try {
      this.storage?.setItem(
        DUO_SAVE,
        JSON.stringify({ equipped: this.dust, records: Object.fromEntries(this.scores) }),
      )
    } catch {
      this.temporary = true
    }
  }

  choose(id: string) {
    if (!this.scores.has(id)) return false
    this.dust = this.dust === id ? undefined : id
    this.persist()
    return true
  }

  record(trial: BayTrial, medal: number, time: number) {
    if (![1, 2, 3].includes(medal) || !Number.isFinite(time) || time <= 0) return false
    const last = this.scores.get(trial.id)
    if (!this.completed) this.dust = trial.id
    this.scores.set(trial.id, {
      medal: Math.max(last?.medal ?? 0, medal),
      time: Math.min(last?.time ?? time, time),
    })
    this.persist()
    return medal > (last?.medal ?? 0)
  }
}
