import type { Point } from './schema.ts'

export const LAYOUT_KEY = 'starhop-crew.settings.1'
export const defaults = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  drop: 'KeyS',
  skill: 'KeyX',
  swap: 'KeyQ',
  echo: 'KeyC',
  interact: 'KeyE',
}
export type Action = keyof typeof defaults
export const names: Record<Action, string> = {
  left: '左移',
  right: '右移',
  jump: '跳跃',
  drop: '下穿',
  skill: '技能',
  swap: '换人',
  echo: '回声',
  interact: '互动',
}
export const actions = Object.keys(defaults) as Action[]
export const sceneryNames = { soft: '柔和', simple: '极简', full: '原景' } as const
export type Scenery = keyof typeof sceneryNames
export function isScenery(value: unknown): value is Scenery {
  return typeof value === 'string' && Object.hasOwn(sceneryNames, value)
}
export function nextScenery(value: Scenery): Scenery {
  return value === 'soft' ? 'simple' : value === 'simple' ? 'full' : 'soft'
}
export type PadKeys = Record<Action, Point>
export type PadLayouts = Partial<Record<'landscape' | 'portrait', PadKeys>>
export interface Settings {
  layout: PadLayouts
  zoom: 100 | 125 | 150
  largeType: boolean
  scenery: Scenery
  touch: 'auto' | 'on' | 'off'
  large: boolean
  southpaw: boolean
  fps: 0 | 30 | 60
  showFps: boolean
  keys: Record<Action, string>
  music: number
  effects: number
  shake: boolean
}
const allowed = (key: string) =>
  /^(Key[A-Z]|Digit\d)$/.test(key) && !['KeyM', 'KeyR', 'KeyP', 'KeyT'].includes(key)
const volume = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : 70

export function readSettings(raw: string | null): Settings {
  const base: Settings = {
    keys: { ...defaults },
    music: 70,
    effects: 70,
    shake: true,
    scenery: 'soft',
    touch: 'auto',
    large: false,
    southpaw: false,
    layout: {},
    zoom: 100,
    largeType: false,
    fps: 0,
    showFps: false,
  }
  try {
    const v = JSON.parse(raw ?? 'null')
    if (
      v?.keys &&
      actions.every((k) => typeof v.keys[k] === 'string' && allowed(v.keys[k])) &&
      new Set(actions.map((k) => v.keys[k])).size === actions.length
    ) {
      for (const k of actions) base.keys[k] = v.keys[k]
    }
    base.music = volume(v?.music)
    base.effects = volume(v?.effects)
    base.shake = v?.shake !== false
    if (v?.touch === 'on' || v?.touch === 'off') base.touch = v.touch
    base.large = v?.large === true
    base.southpaw = v?.southpaw === true
    if (v?.fps === 30 || v?.fps === 60) base.fps = v.fps
    base.showFps = v?.showFps === true
    if (v?.zoom === 125 || v?.zoom === 150) base.zoom = v.zoom
    base.largeType = v?.largeType === true
    const ratio = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1
    for (const name of ['landscape', 'portrait'] as const) {
      const keys = v?.layout?.[name]
      if (keys && actions.every((id) => ratio(keys[id]?.x) && ratio(keys[id]?.y))) {
        const valid = {} as PadKeys
        for (const id of actions) valid[id] = { x: keys[id].x, y: keys[id].y }
        base.layout[name] = valid
      }
    }
    if (isScenery(v?.scenery)) base.scenery = v.scenery
  } catch {
    /* Keep defaults. */
  }
  return base
}

export function saveSettings(settings: Settings, store?: Pick<Storage, 'setItem'>) {
  if (!store) return false
  try {
    store.setItem(LAYOUT_KEY, JSON.stringify(settings))
    return true
  } catch {
    return false
  }
}

export function remap(settings: Settings, button: Action, code: string) {
  if (!allowed(code)) return false
  const taken = actions.find((k) => settings.keys[k] === code)
  if (taken) settings.keys[taken] = settings.keys[button]
  settings.keys[button] = code
  return true
}
export function keyName(p: Settings, k: Action) {
  return p.keys[k].replace(/^(Key|Digit)/, '')
}

// Translate remapped buttons back to the stable action codes used by the
// simulation. Key releases are still tracked by physical device and key.
export function keyboardCode(p: Settings, code: string) {
  const assigned = actions.find((k) => p.keys[k] === code)
  if (assigned) return defaults[assigned]
  return Object.values(defaults).includes(code) ? '' : code
}

export interface GamepadState {
  axes: readonly number[]
  buttons: readonly { pressed: boolean }[]
}
const gamepadKeys = [
  'Space',
  'KeyE',
  'KeyX',
  'KeyQ',
  'KeyC',
  'Tab',
  '',
  '',
  '',
  'Escape',
  '',
  '',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]
export function readGamepad(p: GamepadState | null) {
  const held = new Set<string>()
  if (p) {
    gamepadKeys.forEach((k, i) => {
      if (k && p.buttons[i]?.pressed) held.add(k)
    })
    if (p.axes[0] < -0.43) held.add('ArrowLeft')
    if (p.axes[0] > 0.43) held.add('ArrowRight')
    if (p.axes[1] < -0.61) held.add('ArrowUp')
    if (p.axes[1] > 0.61) held.add('ArrowDown')
  }
  return held
}

export class PadEdges {
  private last = new Set<string>()
  poll(p: GamepadState | null, dispatch: (code: string, down: boolean) => void) {
    const next = readGamepad(p)
    this.last.forEach((k) => {
      if (!next.has(k)) dispatch(k, false)
    })
    next.forEach((k) => {
      if (!this.last.has(k)) dispatch(k, true)
    })
    this.last = next
  }
}

function translated(key: string, p: Settings, touch = false) {
  const action = actions.find((a) => defaults[a] === 'Key' + key)
  return action ? (touch ? names[action] : keyName(p, action)) : key
}
export function withKeys(markup: string, p: Settings, touch = false) {
  return markup.replace(/<kbd>([A-Z])<\/kbd>/g, (_, key: string) => '<kbd>' + translated(key, p, touch) + '</kbd>')
}
export function actionHint(label: string, p: Settings) {
  return label.replace(/[XCEQ]/g, (key) => translated(key, p))
}
