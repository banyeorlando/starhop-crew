import { geometry, hintSlot, positionKeys, type PadGeometry } from './pad-layout.ts'
export { padLayout } from './pad-layout.ts'
import { actions, names, withKeys, type Action, type Settings, type PadKeys } from '../game/devices.ts'
import { FingerContacts, TouchPad } from '../game/touch.ts'
import { icon } from './icons.ts'
import { zoomView } from './layout.ts'

type Scheme = 'classic' | 'voyage' | 'trial' | 'fight'

export function touchManual(markup: string, p: Settings, shield = false) {
  return withKeys(markup, p, true)
    .replaceAll('<kbd>空格</kbd>', '<kbd>↑</kbd>')
    .replaceAll('<kbd>Tab</kbd>', '<kbd>海图</kbd>')
    .replaceAll('<kbd>Esc</kbd>', '<kbd>暂停</kbd>')
    .replaceAll('<kbd>技能</kbd>', shield ? '<kbd>星盾</kbd>' : '<kbd>技能</kbd>')
}

export function touchControls(scheme: Scheme, editing = false) {
  const voyage = scheme === 'voyage' || scheme === 'trial'
  const key = (id: Action, content = names[id], title = names[id]) =>
    `<button tabindex="${editing ? 0 : -1}" data-pad="${id}" aria-label="${title}" style="--slot-x:var(--${id}-x);--slot-y:var(--${id}-y)">${content}</button>`
  const shield = scheme === 'fight' ? key('skill', '星盾', '星盾') : ''
  return `<div class="touch ${scheme}-touch${editing ? ' edit-pad' : ''}" role="group" aria-label="触屏操作">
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

export const touchQuery = '(any-pointer: coarse), (max-width: 510px), (max-height: 460px)'
export const touching = () =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute('data-touch')
let clearance = 0,
  zoom = 100,
  side = 0
let overview = false
export function overviewButton(magnification = zoom, preview = overview) {
  if (magnification === 100) return ''
  const label = preview ? '恢复放大' : '查看全景'
  return `<button class="lens" data-action="overview" aria-label="${label}" title="${label}" aria-pressed="${preview}">${icon(preview ? 'shrink' : 'full')}</button>`
}
export function toggleOverview(button: HTMLElement) {
  overview = !overview
  button.outerHTML = overviewButton()
}
export function resetOverview() {
  overview = false
}

export function playfield(minWidth: number, width = innerWidth, height = innerHeight) {
  return zoomView(width, height, minWidth, clearance, overview ? 100 : zoom, side)
}

export function currentGeometry(p: Settings) {
  const style = getComputedStyle(document.documentElement)
  const safe = (edge: string) => parseFloat(style.getPropertyValue('--safe-' + edge)) || 0
  return geometry(
    innerWidth,
    innerHeight,
    Math.max(safe('left'), safe('right')),
    safe('bottom'),
    safe('top'),
    p.large,
  )
}

export function setPositions(root: HTMLElement, v: PadGeometry, buttons: PadKeys) {
  for (const id of actions) {
    const key = buttons[id],
      half = v.size(id) / 2
    root.style.setProperty('--' + id + '-x', key.x - half + 'px')
    root.style.setProperty('--' + id + '-y', key.y - half + 'px')
  }
}

export function sizeTouch(p: Settings) {
  const root = document.documentElement
  const enabled = p.touch === 'on' || (p.touch === 'auto' && matchMedia(touchQuery).matches)
  root.toggleAttribute('data-touch', enabled)
  root.toggleAttribute('data-mobile', enabled || matchMedia(touchQuery).matches || p.largeType)
  root.toggleAttribute('data-large-type', p.largeType)
  root.toggleAttribute('data-southpaw', p.southpaw)
  const v = currentGeometry(p)
  const custom = enabled && !!p.layout[v.orientation]
  root.toggleAttribute('data-custom', custom)
  if (zoom !== p.zoom) overview = false
  zoom = p.zoom
  side = v.side
  clearance = enabled ? v.space : 0
  root.toggleAttribute('data-stacked', v.stacked)
  for (const key of ['unit', 'main', 'inset', 'base', 'gap', 'space'] as const)
    root.style.setProperty('--pad-' + key, v[key] + 'px')
  if (custom) {
    const buttons = positionKeys(v, p)
    setPositions(root, v, buttons)
    const hint = hintSlot(v, buttons)
    root.style.setProperty('--hint-x', hint.x + 'px')
    root.style.setProperty('--hint-y', hint.y + 'px')
    root.style.setProperty('--hint-width', hint.width + 'px')
  }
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
  const phone = new FingerContacts(pad)
  const buttonAt = (target: EventTarget | null) => {
    if (!(target instanceof Element) || !ui.contains(target)) return
    return target.closest<HTMLButtonElement>('.touch:not(.edit-pad) button[data-pad]')
  }
  const arrows = (button: HTMLButtonElement) => {
    const group = button.closest('.arrows')
    if (!group) return
    return {
      left: group.querySelector('[data-pad="left"]')!.getBoundingClientRect(),
      right: group.querySelector('[data-pad="right"]')!.getBoundingClientRect(),
    }
  }
  const clear = () => {
    phone.clear()
    pad.clear()
  }
  ui.addEventListener(
    'pointerdown',
    (e) => {
      const button = buttonAt(e.target)
      if (!button || e.button !== 0) return
      e.preventDefault()
      const key = button.dataset.pad as Action
      if (e.pointerType === 'touch') {
        phone.begin('pointer', e.pointerId, key, { x: e.clientX, y: e.clientY }, arrows(button), e.isPrimary)
      } else {
        try {
          button.setPointerCapture(e.pointerId)
        } catch {
          /* Window listeners handle an already released tap. */
        }
        pad.start(e.pointerId, key, arrows(button))
      }
    },
    { signal },
  )
  const finish = (e: PointerEvent) => {
    if (e.pointerType === 'touch') phone.end('pointer', e.pointerId)
    else pad.end(e.pointerId)
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') phone.move('pointer', e.pointerId, e.clientX, e.clientY)
      else if (!(e.buttons & 1)) finish(e)
      else pad.move(e.pointerId, e.clientX, e.clientY)
    },
    { signal, passive: true },
  )
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(name, finish, { signal, capture: true })
  window.addEventListener(
    'pointerout',
    (e) => {
      if (!e.relatedTarget && e.pointerType !== 'touch') finish(e)
    },
    { signal },
  )

  const onTouch = (event: TouchEvent) => {
    // The active list remains authoritative if WebKit omits a release on one
    // stream. Never time out a genuine long press, including a stationary one.
    phone.reconcile(Array.from(event.touches, (t) => t.identifier))
    for (const t of Array.from(event.changedTouches)) {
      const button = event.type === 'touchstart' && buttonAt(t.target)
      if (button) {
        if (event.cancelable) event.preventDefault()
        phone.begin(
          'touch',
          t.identifier,
          button.dataset.pad as Action,
          { x: t.clientX, y: t.clientY },
          arrows(button),
        )
      } else if (event.type === 'touchmove') {
        phone.move('touch', t.identifier, t.clientX, t.clientY)
      } else if (event.type === 'touchend' || event.type === 'touchcancel') {
        phone.end('touch', t.identifier)
      }
    }
  }
  for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
    window.addEventListener(name, onTouch, { signal, capture: true, passive: name !== 'touchstart' })
  for (const name of ['blur', 'pagehide', 'pageshow', 'orientationchange'] as const)
    window.addEventListener(name, clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })
  document.addEventListener('freeze', clear, { signal })
  const observer = new MutationObserver(clear)
  observer.observe(ui, { childList: true })
  signal?.addEventListener('abort', () => {
    observer.disconnect()
    clear()
  })
  return { clear }
}
