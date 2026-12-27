import type { Action, Settings } from './devices.ts'

export type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
export type Rail = {
  left: Box
  right: Box
  jump?: Box
  assist?: boolean
  movement?: Settings['movement']
}
type Spot = { x: number; y: number }
type Knob = Spot & { shift: number }
const arrow = (key: Action) => key === 'left' || key === 'right'
const inside = (box: Box, x: number, y: number, margin = 0) =>
  x >= box.left - margin && x <= box.right + margin && y >= box.top - margin && y <= box.bottom + margin

// Only bridge adjacent horizontal arrows. A custom layout can put the two
// halves on opposite sides of the screen, or another action between them.
export function railBounds({ left, right, movement }: Rail) {
  if (movement !== 'slide' && movement !== 'stick') return
  const gap = right.left - left.right
  const top = Math.max(left.top, right.top)
  const bottom = Math.min(left.bottom, right.bottom)
  const size = Math.min(left.bottom - left.top, right.bottom - right.top)
  if (gap < 0 || gap > 32 || bottom - top < size * 0.65) return
  return { left: left.left, top, right: right.right, bottom }
}

// Called only for empty space. An actual button always wins, including a
// skill or an interaction placed very close to the jump key.
export function nearbyKey(rail: Rail, x: number, y: number) {
  const strip = railBounds(rail)
  if (strip && inside(strip, x, y)) return x < (rail.left.right + rail.right.left) / 2 ? 'left' : 'right'
  if (!rail.assist) return
  let nearest: Action | undefined
  let distance = Infinity
  for (const key of ['left', 'right', 'jump'] as const) {
    const box = rail[key]
    if (!box) continue
    const dx = Math.max(0, box.left - x, x - box.right)
    const dy = Math.max(0, box.top - y, y - box.bottom)
    const d = Math.hypot(dx, dy)
    if (d < distance && d <= (key === 'jump' ? 12 : 9)) {
      distance = d
      nearest = key
    }
  }
  return nearest
}

function direction(finger: Finger, rail: Rail, x: number, y: number) {
  const { left, right } = rail
  const { key, stick, strip } = finger
  if (stick) {
    const dx = x - stick.x
    // A vertical swipe out of the control returns the stick to neutral.
    if (Math.abs(y - stick.y) > 72 || Math.abs(dx) > 160) {
      stick.shift = 0
      return
    }
    stick.shift = Math.min(23, Math.max(-23, dx))
    if (dx >= 8 || (key === 'right' && dx > 4)) return 'right'
    if (dx <= -8 || (key === 'left' && dx < -4)) return 'left'
    return
  }
  if (strip && inside(strip, x, y, 16)) {
    const mid = (left.right + right.left) / 2
    if (key && Math.abs(x - mid) < 4) return key
    return x < mid ? 'left' : 'right'
  }
  if (inside(left, x, y)) return 'left'
  if (inside(right, x, y)) return 'right'
  // Hysteresis at the edges lets a thumb cross a narrow gutter cleanly.
  if (key === 'left' && inside(left, x, y, 10)) return key
  if (key === 'right' && inside(right, x, y, 10)) return key
}
interface Finger {
  key?: Action
  rail?: Rail
  strip?: Box
  stick?: Knob
  jump?: Box
}

// Each finger owns its contact. Only the first and last contacts on a button
// reach the simulation, so a second finger cannot consume a double jump.
export class TouchPad {
  private readonly fingers = new Map<number, Finger>()
  private readonly send: (key: Action, down: boolean) => void
  constructor(send: (key: Action, down: boolean) => void) {
    this.send = send
  }

  get stick() {
    for (const finger of this.fingers.values()) if (finger.stick) return finger.stick
  }

  get contacts() {
    return this.fingers.size
  }

  get held() {
    const keys = new Set<Action>()
    for (const finger of this.fingers.values()) if (finger.key) keys.add(finger.key)
    return keys
  }

  start(id: number, key: Action, rail?: Rail, at?: Spot) {
    this.end(id)
    const finger: Finger = {}
    if (rail && arrow(key)) {
      finger.rail = rail
      finger.strip = railBounds(rail)
      if (rail.movement === 'stick' && at) finger.stick = { ...at, shift: 0 }
    } else if (key === 'skill' && rail?.assist) finger.jump = rail.jump
    this.fingers.set(id, finger)
    if (!finger.stick) this.change(finger, key)
  }

  move(id: number, x: number, y: number) {
    const finger = this.fingers.get(id)
    if (finger?.rail) this.change(finger, direction(finger, finger.rail, x, y))
    else if (finger?.jump && inside(finger.jump, x, y, -4)) {
      // One deliberate slide may become one jump, never a second air jump.
      finger.jump = undefined
      this.change(finger, 'jump')
    }
  }

  end(id: number) {
    const finger = this.fingers.get(id)
    if (finger) this.change(finger)
    this.fingers.delete(id)
  }

  clear() {
    for (const id of this.fingers.keys()) this.end(id)
  }

  private change(finger: Finger, next?: Action) {
    const previous = finger.key
    if (previous === next) return
    finger.key = undefined
    const held = (key: Action) => [...this.fingers.values()].some((f) => f.key === key)
    if (previous && !held(previous)) this.send(previous, false)
    if (next && !held(next)) this.send(next, true)
    finger.key = next
  }
}

type Source = 'touch' | 'pointer'
type Contact = Spot & { key: Action; touch?: number; pointer?: number }

// Safari can send Pointer and Touch events for the same finger, with different
// identifiers and in either order. Give it one in-game id until either ends.
export class FingerContacts {
  private readonly active = new Map<number, Contact>()
  private readonly pad: TouchPad
  private next = 0

  constructor(pad: TouchPad) {
    this.pad = pad
  }

  begin(source: Source, id: number, key: Action, at: Spot, rail?: Rail, primary = false) {
    this.end(source, id)
    // The two streams can fall on opposite sides of the same control's seam.
    let match: Contact | undefined
    let distance = Infinity
    for (const entry of this.active.values()) {
      if (entry[source] !== undefined) continue
      const d = Math.hypot(entry.x - at.x, entry.y - at.y)
      const seam = arrow(entry.key) && arrow(key) ? 18 : 10
      if (entry.key !== key && d > seam) continue
      if (d < distance) {
        distance = d
        match = entry
      }
    }
    if (match) {
      match[source] = id
      return
    }
    if (primary) this.clear()
    const local = --this.next
    this.active.set(local, { ...at, key, [source]: id })
    this.pad.start(local, key, rail, at)
  }

  move(source: Source, id: number, x: number, y: number) {
    for (const [local, entry] of this.active)
      if (entry[source] === id) {
        this.pad.move(local, x, y)
        return
      }
  }

  end(source: Source, id: number) {
    for (const [local, entry] of this.active) if (entry[source] === id) this.release(local)
  }

  reconcile(ids: readonly number[]) {
    if (!this.active.size) return
    const allKnown = ids.every((id) => [...this.active.values()].some((c) => c.touch === id))
    for (const [local, entry] of this.active) {
      if (entry.touch === undefined ? allKnown : !ids.includes(entry.touch)) this.release(local)
    }
  }

  private release(local: number) {
    this.pad.end(local)
    this.active.delete(local)
  }

  clear() {
    for (const local of this.active.keys()) this.release(local)
  }
}
