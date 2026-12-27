import type { Action } from './devices.ts'

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
type Rail = { left: Box; right: Box }

function direction({ left, right }: Rail, x: number, y: number, current?: Action) {
  const inside = (box: Box, margin: number) =>
    x >= box.left - margin && x <= box.right + margin && y >= box.top - margin && y <= box.bottom + margin
  if (inside(left, 0)) return 'left'
  if (inside(right, 0)) return 'right'
  // Hysteresis at the edges lets a thumb cross a narrow gutter cleanly.
  if (current === 'left' && inside(left, 10)) return current
  if (current === 'right' && inside(right, 10)) return current
}
interface Finger {
  key?: Action
  rail?: Rail
}

// Each finger owns its contact. Only the first and last contacts on a button
// reach the simulation, so a second finger cannot consume a double jump.
export class TouchPad {
  private readonly fingers = new Map<number, Finger>()
  private readonly send: (key: Action, down: boolean) => void
  constructor(send: (key: Action, down: boolean) => void) {
    this.send = send
  }

  start(id: number, key: Action, rail?: Rail) {
    this.end(id)
    const finger: Finger = { rail: key === 'left' || key === 'right' ? rail : undefined }
    this.fingers.set(id, finger)
    this.change(finger, key)
  }

  move(id: number, x: number, y: number) {
    const finger = this.fingers.get(id)
    if (!finger?.rail) return
    this.change(finger, direction(finger.rail, x, y, finger.key))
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
type Spot = { x: number; y: number }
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
    // Pair by original key. Coalescing and viewport changes can put the
    // coordinates from the two event streams several CSS pixels apart.
    let match: Contact | undefined
    let distance = Infinity
    for (const entry of this.active.values()) {
      if (entry[source] !== undefined || entry.key !== key) continue
      const d = Math.hypot(entry.x - at.x, entry.y - at.y)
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
    this.pad.start(local, key, rail)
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
