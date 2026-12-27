import { DUO_SAVE } from './duo.ts'
import { FLEET_KEY } from './fleet.ts'
import { SAVE_KEY } from './profile.ts'
import { BAY_SAVE, TEAM_SAVE } from './voyage.ts'

type Local = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const progress = new Set([SAVE_KEY, DUO_SAVE, FLEET_KEY, BAY_SAVE, TEAM_SAVE])

// Two windows can be showing different versions of the same save. Compare
// against the version that populated the live game, not an export/preview read.
export class SaveSession implements Local {
  private readonly db: Local
  private readonly seen = new Map<string, string | null>()
  private readonly conflict: () => void
  constructor(db: Local, conflict: () => void) {
    this.db = db
    this.conflict = conflict
  }

  getItem(key: string) {
    const value = this.db.getItem(key)
    if (progress.has(key) && !this.seen.has(key)) this.seen.set(key, value)
    return value
  }

  changed() {
    for (const [key, value] of this.seen) if (this.db.getItem(key) !== value) return true
    return false
  }

  private check(key: string, next: string | null) {
    if (!this.seen.has(key)) return
    const actual = this.db.getItem(key)
    if (actual !== next && actual !== this.seen.get(key)) {
      this.conflict()
      throw new Error('另一窗口已更新进度，请载入最新存档。')
    }
  }

  setItem(key: string, value: string) {
    this.check(key, value)
    this.db.setItem(key, value)
    if (progress.has(key)) this.seen.set(key, value)
  }

  removeItem(key: string) {
    this.check(key, null)
    this.db.removeItem(key)
    if (progress.has(key)) this.seen.set(key, null)
  }
}
