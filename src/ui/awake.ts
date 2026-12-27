type Sentinel = Pick<WakeLockSentinel, 'release'>
type Request = () => Promise<Sentinel>

// The browser can release a lock on its own. Do not retry every frame or
// retain a lock whose request completed after a pause or a visibility change.
export class KeepAwake {
  private requested = false
  private version = 0
  private lock?: Sentinel
  async sync(wanted: boolean, request?: Request) {
    if (this.requested === wanted) return
    this.requested = wanted
    const version = ++this.version
    const previous = this.lock
    this.lock = undefined
    try {
      if (previous) await previous.release()
      if (!wanted || version !== this.version) return
      const lock = await (request ? request() : navigator.wakeLock?.request('screen'))
      if (!lock) return
      if (version !== this.version) await lock.release()
      else this.lock = lock
    } catch {
      /* The screen may dim normally in low power mode. */
    }
  }
}
