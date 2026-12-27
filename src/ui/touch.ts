import { geometry, hintSlot, positionKeys, type PadGeometry } from './pad-layout.ts'
export { padLayout } from './pad-layout.ts'
import { actions, names, withKeys, type Action, type Settings, type PadKeys } from '../game/devices.ts'
import { savedPad, type PadScheme as Scheme } from '../game/pad-profiles.ts'
import { FingerContacts, TouchPad } from '../game/touch.ts'
import { GestureSurface } from './gestures.ts'
import { icon } from './icons.ts'
import { zoomView } from './layout.ts'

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
    `<button tabindex="${editing ? 0 : -1}" data-pad="${id}" aria-label="${title}" style="--slot-x:var(--${id}-x);--slot-y:var(--${id}-y);--slot-size:var(--${id}-size);--slot-alpha:var(--${id}-alpha)">${content}</button>`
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
    ${editing ? '' : '<span class="thumb-bridge" aria-hidden="true"></span><span class="thumb-stick" aria-hidden="true"></span><span class="touch-readout" aria-hidden="true"></span>'}
  </div>`
}

export const touchQuery = '(any-pointer: coarse), (max-width: 510px), (max-height: 460px)'
export const touching = () =>
  typeof document !== 'undefined' && document.documentElement.hasAttribute('data-touch')
let clearance = 0,
  zoom: Settings['zoom'] = 100,
  side = 0
let overview = false
export function overviewButton(magnification = zoom, preview = overview) {
  if (magnification === 100) return ''
  const label = preview ? (magnification === 'auto' ? '恢复自动镜头' : '恢复放大') : '查看全景'
  return `<button class="lens" data-action="overview" aria-label="${label}" title="${label}" aria-pressed="${preview}">${icon(preview ? 'shrink' : 'full')}</button>`
}
export function toggleOverview(button: HTMLElement) {
  overview = !overview
  button.outerHTML = overviewButton()
}
export function resetOverview() {
  overview = false
}

export function playfield(course: Parameters<typeof zoomView>[2], width?: number, height?: number) {
  // The workshop supplies a separate preview size and draws its own hitboxes.
  const dynamic = width === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches
  return zoomView(
    width ?? innerWidth,
    height ?? innerHeight,
    course,
    clearance,
    overview ? 100 : zoom,
    side,
    dynamic,
  )
}

export function currentGeometry(p: Settings, scheme: Scheme = 'classic') {
  const style = getComputedStyle(document.documentElement)
  const safe = (edge: string) => parseFloat(style.getPropertyValue('--safe-' + edge)) || 0
  return geometry(
    innerWidth,
    innerHeight,
    Math.max(safe('left'), safe('right')),
    safe('bottom'),
    safe('top'),
    p.large,
    savedPad(p, scheme, innerWidth > innerHeight ? 'landscape' : 'portrait'),
    scheme,
  )
}

export function setPositions(root: HTMLElement, v: PadGeometry, buttons: PadKeys) {
  for (const id of actions) {
    const key = buttons[id],
      half = v.size(id) / 2
    root.style.setProperty('--' + id + '-x', key.x - half + 'px')
    root.style.setProperty('--' + id + '-y', key.y - half + 'px')
    root.style.setProperty('--' + id + '-size', v.size(id) + 'px')
    root.style.setProperty('--' + id + '-alpha', String(v.alpha(id)))
  }
}

export function sizeTouch(p: Settings, scheme: Scheme = 'classic') {
  const root = document.documentElement
  const enabled = p.touch === 'on' || (p.touch === 'auto' && matchMedia(touchQuery).matches)
  root.toggleAttribute('data-touch', enabled)
  root.toggleAttribute('data-mobile', enabled || matchMedia(touchQuery).matches || p.largeType)
  root.toggleAttribute('data-large-type', p.largeType)
  root.toggleAttribute('data-southpaw', p.southpaw)
  const v = currentGeometry(p, scheme)
  const custom = enabled && !!v.style && Object.keys(v.style).length > 0
  root.toggleAttribute('data-custom', custom)
  const nextZoom = p.zoom === 'auto' && (!enabled || !matchMedia(touchQuery).matches) ? 100 : p.zoom
  if (zoom !== nextZoom) overview = false
  zoom = nextZoom
  side = v.side
  clearance = enabled ? v.space : 0
  root.toggleAttribute('data-stacked', v.stacked)
  for (const key of ['unit', 'main', 'inset', 'base', 'gap', 'space'] as const)
    root.style.setProperty('--pad-' + key, v[key] + 'px')
  if (custom) {
    const buttons = positionKeys(v, { southpaw: p.southpaw })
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
  getSettings?: () => Settings,
) {
  let surface: GestureSurface | undefined
  const pad = new TouchPad((key, down) => {
    const host = surface?.root ?? ui
    host.querySelector(`[data-pad="${key}"]`)?.classList.toggle('held', down)
    if (down) surface?.pulse()
    send(key, down)
  })
  const phone = new FingerContacts(pad)
  const buttonAt = (target: EventTarget | null, x: number, y: number) => {
    if (!(target instanceof Element) || !ui.contains(target)) return
    if (getSettings) {
      const key = surface?.hit(target, x, y)
      return key && { key, rail: surface?.rail }
    }
    const button = target.closest<HTMLButtonElement>('.touch:not(.edit-pad) button[data-pad]')
    if (!button) return
    const group = button.closest('.arrows')
    const rail = group
      ? {
          left: group.querySelector('[data-pad="left"]')!.getBoundingClientRect(),
          right: group.querySelector('[data-pad="right"]')!.getBoundingClientRect(),
        }
      : undefined
    return { key: button.dataset.pad as Action, rail }
  }
  const clear = () => {
    phone.clear()
    pad.clear()
    surface?.paint(pad, '中断')
  }
  const sizing = getSettings && new ResizeObserver(() => surface?.measure())
  const refresh = () => {
    if (!getSettings) return clear()
    const root = ui.querySelector<HTMLElement>('.touch:not(.edit-pad)')
    const preview = root?.closest('.pad-preview')
    const owner = preview && preview !== ui ? null : root
    // Removing the resume countdown must not release already held directions.
    if (owner === surface?.root) return
    clear()
    sizing?.disconnect()
    surface = owner ? new GestureSurface(owner, getSettings()) : undefined
    if (owner) {
      sizing?.observe(ui)
      sizing?.observe(owner)
    }
    surface?.paint(pad)
  }
  refresh()
  ui.addEventListener(
    'pointerdown',
    (e) => {
      const button = buttonAt(e.target, e.clientX, e.clientY)
      if (!button || e.button !== 0) return
      const { key, rail } = button
      e.preventDefault()
      const at = { x: e.clientX, y: e.clientY }
      if (e.pointerType === 'touch') {
        phone.begin('pointer', e.pointerId, key, at, rail, e.isPrimary)
      } else {
        try {
          ui.setPointerCapture(e.pointerId)
        } catch {
          /* Window listeners handle an already released tap. */
        }
        pad.start(e.pointerId, key, rail, at)
      }
      surface?.paint(pad, '按下')
    },
    { signal },
  )
  const finish = (e: PointerEvent) => {
    const before = pad.contacts
    // A lost capture can arrive without pointerType. Pointer IDs identify
    // one active pointer; touch contacts use separate internal IDs.
    phone.end('pointer', e.pointerId)
    pad.end(e.pointerId)
    if (before !== pad.contacts) surface?.paint(pad, e.type === 'pointerup' ? '松开' : '取消')
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!pad.contacts) return
      if (e.pointerType === 'touch') phone.move('pointer', e.pointerId, e.clientX, e.clientY)
      else if (!(e.buttons & 1)) return finish(e)
      else pad.move(e.pointerId, e.clientX, e.clientY)
      surface?.paint(pad)
    },
    { signal, passive: true },
  )
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(name, finish, { signal, capture: true })
  window.addEventListener(
    'pointerout',
    (e) => {
      if (!e.relatedTarget && (e.pointerType !== 'touch' || e.buttons === 0)) finish(e)
    },
    { signal },
  )

  const onTouch = (event: TouchEvent) => {
    // The active list remains authoritative if WebKit omits a release on one
    // stream. Never time out a genuine long press, including a stationary one.
    if (getSettings && !surface) return
    const before = pad.contacts
    if (event.type === 'touchcancel' && !event.changedTouches.length) phone.clear()
    else phone.reconcile(Array.from(event.touches, (t) => t.identifier))
    for (const t of Array.from(event.changedTouches)) {
      const button = event.type === 'touchstart' && buttonAt(t.target, t.clientX, t.clientY)
      if (button) {
        if (event.cancelable) event.preventDefault()
        phone.begin('touch', t.identifier, button.key, { x: t.clientX, y: t.clientY }, button.rail)
      } else if (event.type === 'touchmove') {
        phone.move('touch', t.identifier, t.clientX, t.clientY)
      } else if (event.type === 'touchend' || event.type === 'touchcancel') {
        phone.end('touch', t.identifier)
      }
    }
    const reason = event.type === 'touchend' ? '松开' : event.type === 'touchcancel' ? '取消' : '校正'
    surface?.paint(pad, before === pad.contacts ? undefined : before < pad.contacts ? '按下' : reason)
  }
  for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
    window.addEventListener(name, onTouch, { signal, capture: true, passive: name !== 'touchstart' })
  for (const name of ['blur', 'pagehide', 'pageshow', 'orientationchange'] as const)
    window.addEventListener(name, clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })
  document.addEventListener('freeze', clear, { signal })
  const observer = new MutationObserver(refresh)
  observer.observe(ui, { childList: true })
  signal?.addEventListener('abort', () => {
    observer.disconnect()
    sizing?.disconnect()
    clear()
    surface = undefined
  })
  return { clear }
}
