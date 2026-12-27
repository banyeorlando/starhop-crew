import { levels, numberInMode, info, type Level } from '../game/levels.ts'
import { clock, type Profile } from '../game/profile.ts'
import { button, modal } from './dialog.ts'

export const filters = { all: '全部', new: '未通关', stars: '未三星', crown: '未获星冠' } as const
export type LevelFilter = keyof typeof filters
export function matchesFilter(p: Profile, i: number, filter: LevelFilter) {
  const { stars, crown } = p.records[i]
  return filter === 'all' || (filter === 'new' ? !stars : filter === 'stars' ? stars < 3 : !crown)
}
export function pageDelta(dx: number, dy: number) {
  return Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.65 ? -Math.sign(dx) : 0
}

// Only block a second tap at the same spot on a different action. Repeated
// actions (especially jumps), deliberate moves, keyboard and pads stay live.
export class TapGuard {
  private last?: { at: number; x: number; y: number; panel: string }
  allow(at: number, x: number, y: number, action: string, panel = action) {
    const prev = this.last
    if (
      prev &&
      at >= prev.at &&
      at - prev.at < 270 &&
      panel !== prev.panel &&
      Math.hypot(x - prev.x, y - prev.y) < 38
    )
      return false
    this.last = { at, x, y, panel }
    return true
  }
}

export function bindHandheld(
  ui: HTMLElement,
  signal: AbortSignal,
  browse: (delta: number) => void,
  preview: (index: number) => void,
) {
  const gate = new TapGuard()
  let gesture: { id: number; x: number; y: number; host: Element; timer?: number } | undefined
  let suppress = 0
  const cancel = () => {
    clearTimeout(gesture?.timer)
    gesture = undefined
  }
  const blockClick = (ms: number) => {
    suppress = performance.now() + ms
  }
  ui.addEventListener(
    'pointerdown',
    (e) => {
      cancel()
      // Suppress only the synthetic click left by this drag, never the next tap.
      if (e.isPrimary) suppress = 0
      const target = e.target as Element
      const host = target.closest('.levels-dialog')
      if (!host || !e.isPrimary || e.button !== 0) return
      const choice = target.closest<HTMLElement>('[data-index]')
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, host }
      if (choice) {
        const index = Number(choice.dataset.index)
        gesture.timer = window.setTimeout(() => {
          if (!host.isConnected || !gesture) return cancel()
          blockClick(450)
          cancel()
          preview(index)
        }, 460)
      }
    },
    { signal },
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (gesture?.id !== e.pointerId) return
      if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 10) clearTimeout(gesture.timer)
    },
    { signal, passive: true },
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      const g = gesture
      if (!g || g.id !== e.pointerId) return
      cancel()
      if (!g.host.isConnected) return
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y
      const delta = pageDelta(dx, dy)
      if (delta) {
        blockClick(310)
        browse(delta)
      } else if (Math.hypot(dx, dy) > 20) blockClick(260)
    },
    { signal, capture: true },
  )
  for (const event of ['pointercancel', 'blur', 'pagehide', 'orientationchange'])
    window.addEventListener(event, cancel, { signal })
  signal.addEventListener('abort', cancel)
  ui.addEventListener(
    'click',
    (e) => {
      if (!e.detail) return
      const btn = (e.target as Element).closest<HTMLElement>('button[data-action],a[href]')
      if (!btn) return
      const name = btn.dataset.action ?? 'link'
      const touch =
        (e as PointerEvent).pointerType === 'touch' ||
        (!('pointerType' in e) && matchMedia('(pointer:coarse)').matches)
      const panel =
        btn.closest('[role="dialog"]')?.getAttribute('aria-label') ?? (ui.querySelector('.home') ? 'home' : 'game')
      const now = performance.now()
      if (now < suppress || (touch && !gate.allow(now, e.clientX, e.clientY, name, panel))) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    { capture: true, signal },
  )
}

function plan(level: Level) {
  const top = Math.min(0, ...level.platforms.map((p) => p.y - 45))
  const height = 240 - top
  const tiles = level.platforms
    .map(
      (p) =>
        `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.kind === 'ground' ? 26 : 9}" fill="${p.kind === 'lift' ? '#76d4fe' : p.kind === 'crumble' ? '#ea9568' : '#91edbe'}"/>`,
    )
    .join('')
  const spots = level.fruitSpots.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="5" fill="#ff936f"/>`).join('')
  const pins = [level.start, level.goal]
    .map(
      ({ x, y }, i) =>
        `<path transform="translate(${x} ${y})" fill="${i ? '#ffe062' : '#8febff'}" d="M-2 0v-35h25v17H3V0z"/>`,
    )
    .join('')
  return `<svg class="level-plan" viewBox="-8 ${top} ${level.width + 38} ${height + 16}" aria-label="关卡地形" role="img" shape-rendering="crispEdges">${tiles}${spots}${pins}</svg>`
}
export function levelPreview(profile: Profile, index: number) {
  const level = levels[index],
    rec = profile.records[index],
    best = profile.trial ? rec.crown : rec.time
  return modal(
    numberInMode(index) + ' · ' + level.name,
    `${plan(level)}
 <p>${info[level.mode].name}　水果 ${level.fruitSpots.length}　${best ? '最佳 ' + clock(best, true) : '暂无纪录'}</p>
 <p>${level.tip}</p>
 ${button('level-' + index, profile.trial ? '挑战星冠' : '开始挑战', 'play', 'primary')}`,
    'levels',
    'preview-dialog',
  )
}

export function resultDelta(best: number, elapsed: number) {
  const gap = Math.round(best * 100) - Math.round(elapsed * 100)
  return !best
    ? '首次通关'
    : !gap
      ? '追平最佳'
      : (gap > 0 ? '比上次最佳快 ' : '比上次最佳慢 ') + (Math.abs(gap) / 100).toFixed(2) + ' 秒'
}

export function loadingView(mode: import('../art/stream.ts').ArtMode, failed: boolean) {
  const names = { classic: '经典模式', voyage: '群岛远征', fight: '无限冒险' }
  const content = failed
    ? '<p>部分图片未能加载，联网后可继续。</p>' + button('retry-load', '重试', 'restart', 'primary')
    : '<progress max="1" aria-label="关卡加载进度" value="0"></progress><p role="status">正在准备关卡…</p>'
  return modal(names[mode], content, 'cancel-load', 'asset-panel')
}
