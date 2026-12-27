import { type Board, enemyNames, fruits } from './board.ts'
import { isMode, type Point } from '../game/levels.ts'
import { hit, remove, place, locked, switchMode } from './edit.ts'
import { type Project, ranges, readProject, writeProject } from './project.ts'

export function line(b: Board, tool: 'fruit' | 'erase', from: Point, to: Point, step: number) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.min(5, step)))
  let index = -1
  for (let t = 0; t <= n; t++) {
    const at = { x: from.x + (dx * t) / n, y: from.y + (dy * t) / n }
    if (at.x < 0 || at.x > b.width || at.y > 256 || at.y < (b.mode === 'tower' ? -2048 : 0)) continue
    if (tool === 'fruit') index = place(b, tool, at, step)
    else remove(b, hit(b, at))
    if (!dx && !dy) break
  }
  return index
}

export function updateField(b: Board, i: number, key: string, value: string) {
  const p = b.pieces[i]
  if (p && locked(b, p)) return
  if (key === 'name') b.name = value.trim().slice(0, 28) || b.name
  else if (key === 'tip') b.tip = value.slice(0, 96)
  else if (key === 'mode' && isMode(value)) switchMode(b, value)
  else if (key === 'fruit' && Object.hasOwn(fruits, value)) b.fruit = value as Board['fruit']
  else if (key === 'enemy' && p?.type === 'enemy' && Object.hasOwn(enemyNames, value))
    p.enemy = value as typeof p.enemy
  else if (key === 'logic' && (value === 'last' || value === 'toggle' || value === 'add')) b.logic = value
  else if (key === 'meteor') b.noMeteor = value !== 'true'
  else if (key === 'consume') b.consume = value === 'true'
  else if (value.trim() && Number.isFinite(Number(value))) {
    if (key === 'columns' && !b.script) {
      b.width = Math.max(24, Math.min(b.mode === 'trail' ? 384 : 48, Math.round(+value))) * 16
    } else if (Object.hasOwn(ranges, key)) {
      const [min, max, step] = ranges[key as keyof typeof ranges]
      const n = Math.min(max, Math.max(min, Math.round(+value / step) * step))
      const target = p ?? b
      if (Object.hasOwn(target, key)) Object.assign(target, { [key]: Number(n.toFixed(2)) })
    }
  }
}

const saveKey = 'starhop.workshop.1'
const backupKey = saveKey + '.previous'
type Store = Pick<Storage, 'getItem' | 'setItem'>
export class Drafts {
  private store?: Store
  constructor(store?: Store) {
    try {
      this.store = store ?? localStorage
    } catch {
      /* Continue without persistent storage. */
    }
  }
  read(backup = false) {
    try {
      const text = this.store?.getItem(backup ? backupKey : saveKey)
      if (text) return readProject(text)
    } catch {
      /* Ignore corrupt or unavailable data. */
    }
  }
  write(project: Project, backup = false) {
    if (!this.store) return false
    try {
      if (backup) {
        const previous = this.store.getItem(saveKey)
        if (previous) this.store.setItem(backupKey, previous)
      }
      this.store.setItem(saveKey, writeProject(project, false))
      return true
    } catch {
      return false
    }
  }
}
