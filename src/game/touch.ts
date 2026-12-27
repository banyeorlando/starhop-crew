import type { Action } from './devices.ts'

type Rail = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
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
    const { left, right, top, bottom } = finger.rail
    const tolerance = (bottom - top) * 0.45
    if (x < left - tolerance || x > right + tolerance || y < top - tolerance || y > bottom + tolerance)
      return this.change(finger)
    // Keep the previous direction across the small gap between arrows.
    const dx = x - (left + right) / 2
    if (Math.abs(dx) > 3) this.change(finger, dx < 0 ? 'left' : 'right')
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
