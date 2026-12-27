import { names, withKeys, type Action, type Settings } from '../game/devices.ts'
import { TouchPad } from '../game/touch.ts'
import { icon } from './icons.ts'
import { viewport } from './layout.ts'

type Scheme = 'classic' | 'voyage' | 'trial' | 'fight'

export function touchManual(markup: string, p: Settings, shield = false) {
  return withKeys(markup, p, true)
    .replaceAll('<kbd>空格</kbd>', '<kbd>↑</kbd>')
    .replaceAll('<kbd>Tab</kbd>', '<kbd>海图</kbd>')
    .replaceAll('<kbd>Esc</kbd>', '<kbd>暂停</kbd>')
    .replaceAll('<kbd>技能</kbd>', shield ? '<kbd>星盾</kbd>' : '<kbd>技能</kbd>')
}

export function touchControls(scheme: Scheme) {
  const voyage = scheme === 'voyage' || scheme === 'trial'
  const key = (id: Action, content = names[id], title = names[id]) =>
    `<button tabindex="-1" data-pad="${id}" aria-label="${title}">${content}</button>`
  const shield = scheme === 'fight' ? key('skill', '星盾', '星盾') : ''
  return `<div class="touch ${scheme}-touch" role="group" aria-label="触屏操作">
    <div class="movement">
      <div class="arrows">${key('left', icon('back'))}${key('right', icon('right'))}</div>
      <div class="auxiliary">${key('drop', icon('jump'), '下穿浮台')}${voyage ? key('echo') : ''}</div>
    </div>
    <div class="art-buttons">
      <div class="auxiliary">${voyage ? key('swap') : ''}${scheme === 'voyage' ? key('interact') : ''}</div>
      <div class="leap">${voyage ? key('skill') : shield}${key('jump', icon('jump'))}</div>
    </div>
  </div>`
}

// Touch geometry and camera clearance share a single source of truth.
// A handset in portrait gets two short rows, a landscape phone one low row.
export function padLayout(w: number, h: number, side: number, bottom: number, large: boolean) {
  const gap = Math.max(5, Math.min(9, Math.round(w / 150)))
  const inset = Math.max(side + 7, Math.min(36, Math.round(Math.min(w, h) * 0.045)))
  const base = Math.max(bottom + 5, Math.min(30, Math.round(h * 0.032)))
  const size = Math.round(Math.min(w, h) * (large ? 0.185 : 0.15))
  // When the whole row would squeeze the prompt, move secondary actions
  // above the primary pair. Leave room for at least a short line of Chinese.
  const room = w - 2 * inset
  const max = Math.floor((room - 5 * gap) / 4)
  const withTip = w > h ? Math.max(50, Math.floor((room - 4 * gap - 120) / 4)) : max
  const main = Math.min(max, withTip, Math.max(50, Math.min(size, large ? 90 : 74)))
  const unit = Math.min(main - 2, Math.max(44, Math.round(main * 0.84)))
  const stacked = w <= h || room - 4 * (main + unit + 2 * gap) < 120
  const space = main + base + (stacked ? unit + gap : 0)
  return { unit, main, stacked, inset, base, gap, space }
}

export const touchQuery = '(any-pointer: coarse), (max-width: 510px), (max-height: 460px)'
export const touching = () =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute('data-touch')
let clearance = 0
export function playfield(minWidth: number, width = innerWidth, height = innerHeight) {
  return viewport(width, height, minWidth, clearance)
}

export function sizeTouch(p: Settings) {
  const root = document.documentElement
  const enabled = p.touch === 'on' || (p.touch === 'auto' && matchMedia(touchQuery).matches)
  root.toggleAttribute('data-touch', enabled)
  root.toggleAttribute('data-southpaw', p.southpaw)
  if (!enabled) {
    clearance = 0
    return
  }
  const style = getComputedStyle(root)
  const safe = (edge: string) => parseFloat(style.getPropertyValue('--safe-' + edge)) || 0
  const side = Math.max(safe('left'), safe('right'))
  const { stacked, space, ...size } = padLayout(innerWidth, innerHeight, side, safe('bottom'), p.large)
  clearance = space
  root.toggleAttribute('data-stacked', stacked)
  for (const [key, value] of Object.entries({ ...size, space }))
    root.style.setProperty('--pad-' + key, value + 'px')
}

export function bindTouch(
  ui: HTMLElement,
  signal: AbortSignal | undefined,
  send: (key: Action, down: boolean) => void,
) {
  const pad = new TouchPad((key, down) => {
    ui.querySelector(`[data-pad="${key}"]`)?.classList.toggle('held', down)
    send(key, down)
  })
  ui.addEventListener(
    'pointerdown',
    (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-pad]')
      if (!button || e.button !== 0) return
      e.preventDefault()
      try {
        button.setPointerCapture(e.pointerId)
      } catch {
        // Some mobile webviews already released a short tap. Window-level
        // pointerup still ends the contact, including outside the button.
      }
      pad.start(e.pointerId, button.dataset.pad as Action, button.closest('.arrows')?.getBoundingClientRect())
    },
    { signal },
  )
  window.addEventListener('pointermove', (e) => pad.move(e.pointerId, e.clientX, e.clientY), {
    signal,
    passive: true,
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(name, (e) => pad.end(e.pointerId), { signal, capture: true })
  // Every page change replaces the UI. Don't carry a held key across a door,
  // a restart or a pause even if a removed button loses pointer capture.
  const observer = new MutationObserver(() => pad.clear())
  observer.observe(ui, { childList: true })
  signal?.addEventListener('abort', () => {
    observer.disconnect()
    pad.clear()
  })
  return pad
}
