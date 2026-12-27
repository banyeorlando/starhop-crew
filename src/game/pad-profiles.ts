import { actions, type Action, type PadKeys, type PadLayouts } from './devices.ts'

export type PadGroup = 'classic' | 'voyage'
export type PadScheme = PadGroup | 'fight' | 'trial'
export type Orientation = keyof PadLayouts
export const slots = ['A', 'B', 'C'] as const
type Slot = (typeof slots)[number]
type Values = Partial<Record<Action, number>>
export interface PadStyle {
  keys?: PadKeys
  sizes?: Values
  opacity?: Values
  gap?: number
}
interface Group {
  active: Slot
  slots: Partial<Record<Slot, Partial<Record<Orientation, PadStyle>>>>
}
export type PadProfiles = Record<PadGroup, Group>
type Prefs = { pads: PadProfiles; layout: PadLayouts; southpaw: boolean }

const object = (data: unknown): data is Record<string, unknown> =>
  !!data && typeof data === 'object' && !Array.isArray(data)
const within = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && n >= min && n <= max

function values(raw: unknown, min: number, max: number) {
  if (!object(raw)) return
  const clean: Values = {}
  for (const k of actions) {
    const v = raw[k]
    if (within(v, min, max)) clean[k] = Math.round(v)
  }
  if (Object.keys(clean).length) return clean
}

function positions(raw: unknown): PadKeys | undefined {
  if (!object(raw)) return
  const result = {} as PadKeys
  for (const k of actions) {
    const point = raw[k]
    if (!object(point) || !within(point.x, 0, 1) || !within(point.y, 0, 1)) return
    result[k] = { x: point.x, y: point.y }
  }
  return result
}

function readGroup(raw: unknown): Group {
  const result: Group = { active: 'A', slots: {} }
  if (!object(raw)) return result
  if (raw.active === 'B' || raw.active === 'C') result.active = raw.active
  if (!object(raw.slots)) return result
  for (const id of slots) {
    const entry = raw.slots[id]
    if (!object(entry)) continue
    for (const face of ['portrait', 'landscape'] as const) {
      const style = entry[face]
      if (!object(style)) continue
      const sizes = values(style.sizes, 75, 150)
      const opacity = values(style.opacity, 25, 100)
      const keys = positions(style.keys)
      const slot = (result.slots[id] ??= {})
      slot[face] = {
        ...(keys && { keys }),
        ...(sizes && { sizes }),
        ...(opacity && { opacity }),
        ...(within(style.gap, 4, 20) && { gap: Math.round(style.gap) }),
      }
    }
  }
  return result
}
export function readPads(raw: unknown): PadProfiles {
  const p = object(raw) ? raw : {}
  return { classic: readGroup(p.classic), voyage: readGroup(p.voyage) }
}
export function padSummary(p: PadProfiles) {
  return '经典 ' + p.classic.active + ' · 远征 ' + p.voyage.active
}
export const padGroup = (scheme: PadScheme): PadGroup =>
  scheme === 'voyage' || scheme === 'trial' ? 'voyage' : 'classic'

// Slot A inherits the former shared layout until the player edits or resets
// that particular mode and orientation. An explicit empty style is a reset.
export function savedPad(p: Prefs, scheme: PadScheme, orientation: Orientation): PadStyle {
  const group = p.pads[padGroup(scheme)]
  const legacy = group.active === 'A' && p.layout[orientation]
  return group.slots[group.active]?.[orientation] ?? (legacy ? { keys: legacy } : {})
}

export class PadDraft {
  readonly pads: PadProfiles
  readonly layout: PadLayouts
  group: PadGroup
  southpaw: boolean
  constructor(p: Prefs, scheme: PadScheme = 'classic') {
    this.pads = readPads(p.pads)
    this.layout = p.layout
    this.group = padGroup(scheme)
    this.southpaw = p.southpaw
  }
  get active() {
    return this.pads[this.group].active
  }
  select(slot: Slot) {
    this.pads[this.group].active = slot
  }
  style(orientation: Orientation) {
    return savedPad(this, this.group, orientation)
  }
  private replace(orientation: Orientation, style: PadStyle) {
    const group = this.pads[this.group]
    const slot = (group.slots[group.active] ??= {})
    slot[orientation] = style
  }
  patch(orientation: Orientation, patch: Partial<PadStyle>) {
    this.replace(orientation, { ...this.style(orientation), ...patch })
  }
  preset(orientation: Orientation, preset: 'small' | 'large') {
    const sizes: Values = {}
    for (const k of actions) sizes[k] = preset === 'small' ? 85 : 120
    const { opacity } = this.style(orientation)
    this.replace(orientation, { sizes, gap: preset === 'small' ? 5 : 10, ...(opacity && { opacity }) })
  }
  reset(orientation: Orientation) {
    this.replace(orientation, {})
  }
  commit(p: Prefs) {
    p.pads = this.pads
    p.southpaw = this.southpaw
  }
}
