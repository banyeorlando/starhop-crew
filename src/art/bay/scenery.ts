import type { Scenery } from '../../game/devices.ts'
import { skyBand } from './places.ts'

// The distant layer contains only sky, terrain and water. It sits behind
// interactive geometry, even when the sky changes after the last bell.
export const horizons = [
  'harbor',
  'sunset',
  'mist',
  'night',
  'tempest',
  'vault',
  'prism',
  'furnace',
  'canopy',
  'arc',
  'sail',
  'quarry',
] as const
export type Horizon = (typeof horizons)[number]
export const horizonFrame = { width: 384, height: 135 }

function vista(id: string): Horizon {
  switch (id) {
    case 'calm':
      return 'harbor'
    case 'tempest':
    case 'prism':
    case 'canopy':
    case 'arc':
    case 'sail':
    case 'quarry':
      return id
    case 'rifts':
      return 'prism'
    default:
      return skyBand(id)
  }
}
export const horizon = (id: string) => horizons.indexOf(vista(id))

const quiet: Record<string, number> = {
  port: 0.45,
  wharf: 0.26,
  gate: 0.3,
  mill: 0.31,
  lift: 0.3,
  engine: 0.35,
  pier: 0.28,
  arc: 0.3,
  quarry: 0.31,
  foundry: 0.34,
  rifts: 0.31,
  choir: 0.33,
  lamp: 0.37,
  canopy: 0.39,
  wind: 0.37,
  whale: 0.49,
  tempest: 0.51,
  calm: 0.5,
}
export function layers(mode: Scenery, id: string) {
  if (mode === 'full') return { detail: 1, machinery: 1, decor: 1, weather: 1 }
  if (mode === 'simple') return { detail: 0, machinery: 0, decor: 0, weather: 0.14 }
  return { detail: quiet[id] ?? 0.43, machinery: id === 'engine' ? 0.3 : 0.2, decor: 0.32, weather: 0.52 }
}
export type Layers = ReturnType<typeof layers>

export const farBeacon: [number, number, number] = [25, 107, 0.56]

export function background(mode: Scenery, id: string) {
  if (mode === 'simple') return { key: 'bay/horizons', frame: horizon(id) }
  return {
    key: mode === 'soft' && id === 'port' ? 'bay/shore' : 'bay/coast-' + id,
    frame: 0,
    haze: mode === 'soft' ? horizon(id) : undefined,
  }
}

// A short falloff in world space avoids flicker on the edge of a doorway.
// No enemy, hit indicator, collectible or objective marker uses this fade.
export function occlusion(player: { x: number; y: number }, x: number, y: number, mode: Scenery) {
  if (mode === 'full') return 1
  const dx = Math.abs(player.x - x)
  const dy = Math.abs(player.y - y + 9)
  const amount = Math.min(1, Math.max(0, (dx - 10) / 18, (dy - 13) / 14))
  const opacity = mode === 'simple' ? 0.3 : 0.46
  return opacity + (1 - opacity) * amount
}
