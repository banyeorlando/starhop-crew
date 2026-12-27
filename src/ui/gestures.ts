import { names, type Action, type Settings } from '../game/devices.ts'
import { nearbyKey, railBounds, type Box, type Rail, type TouchPad } from '../game/touch.ts'

// Measure once per screen/resize. Touch moves never read layout, even with
// the joystick and the optional diagnostic strip enabled.
export class GestureSurface {
  readonly root: HTMLElement
  readonly prefs: Settings
  rail?: Rail
  private readonly knob: HTMLElement
  private readonly bridge: HTMLElement
  private readonly readout: HTMLElement
  private origin = { left: 0, top: 0 }
  private safe?: Box
  private latest = '就绪'
  private pulseTime = -Infinity

  constructor(root: HTMLElement, prefs: Settings) {
    this.root = root
    this.prefs = prefs
    this.knob = root.querySelector('.thumb-stick')!
    this.bridge = root.querySelector('.thumb-bridge')!
    this.readout = root.querySelector('.touch-readout')!
    this.measure()
  }

  measure() {
    const at = (id: Action) => this.root.querySelector(`[data-pad="${id}"]`)!.getBoundingClientRect()
    const left = at('left')
    const right = at('right')
    this.origin = this.root.getBoundingClientRect()
    const view = this.root.ownerDocument.defaultView
    if (view) {
      const style = view.getComputedStyle(this.root)
      const edge = (side: string) => Math.max(4, parseFloat(style.getPropertyValue('--safe-' + side)) || 0)
      this.safe = {
        left: edge('left'),
        top: edge('top'),
        right: view.innerWidth - edge('right'),
        bottom: view.innerHeight - edge('bottom'),
      }
    }
    const { movement, touchAssist } = this.prefs
    this.rail =
      left.width && right.width ? { left, right, jump: at('jump'), movement, assist: touchAssist } : undefined
    this.root.dataset.movement = movement
    const strip = this.rail && railBounds(this.rail)
    if (strip) {
      this.bridge.style.left = left.right - this.origin.left - 2 + 'px'
      this.bridge.style.top = strip.top - this.origin.top + 'px'
      this.bridge.style.width = right.left - left.right + 4 + 'px'
      this.bridge.style.height = strip.bottom - strip.top + 'px'
    }
    this.root.classList.toggle('joined-arrows', !!strip)
  }

  hit(target: Element, x: number, y: number) {
    if (!this.rail) return
    if (target !== this.root.parentElement && !this.root.contains(target)) return
    const control = target.closest<HTMLElement>('button, a, input, [role="button"]')
    if (control) return this.root.contains(control) ? (control.dataset.pad as Action | undefined) : undefined
    const safe = this.safe
    if (safe && (x < safe.left || x > safe.right || y < safe.top || y > safe.bottom)) return
    return nearbyKey(this.rail, x, y)
  }

  pulse() {
    if (!this.prefs.haptics || performance.now() - this.pulseTime < 35) return
    this.pulseTime = performance.now()
    try {
      navigator.vibrate?.(9)
    } catch {
      // A browser may expose vibration but deny it in the current context.
    }
  }

  paint(pad: TouchPad, reason?: string) {
    if (this.prefs.movement === 'stick') {
      const stick = pad.stick
      this.knob.classList.toggle('active', !!stick)
      if (stick) {
        const x = stick.x - this.origin.left
        const y = stick.y - this.origin.top
        this.knob.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
        this.knob.style.setProperty('--stick-shift', stick.shift + 'px')
      }
    }
    if (!this.prefs.touchDebug) return
    if (reason) this.latest = reason
    const keys = [...pad.held].map((id) => names[id]).join(' ') || '空闲'
    const text = `触点 ${pad.contacts} · ${keys} · ${this.latest}`
    if (this.readout.textContent !== text) this.readout.textContent = text
  }
}
