import type { BayItemKind } from '../../game/bay/types.ts'

export const objects = [
  'door',
  'shut',
  'chest',
  'open',
  'lamp',
  'drained',
  'engine',
  'lift',
  'bridge',
  'bell',
  'ring',
  'anchor',
  'note',
  'electric',
  'rock',
  'slab',
  'pad',
  'echo',
  'switch',
  'press',
  'blue',
  'pressed',
  'lock',
  'done',
  'navigator',
  'mechanic',
  'watcher',
  'bellMaker',
  'keg',
  'kelp',
  'coral',
  'buoy',
  'post',
  'crab',
  'gull',
  'lantern',
  'rope',
  'float',
  'alert',
  'arrow',
] as const
export type BayObject = (typeof objects)[number]

export function itemFrame(kind: BayItemKind, active: boolean, variant: number): BayObject {
  switch (kind) {
    case 'crew':
      return (['navigator', 'mechanic', 'watcher', 'bellMaker'] as const)[variant % 4]
    case 'chest':
      return active ? 'open' : 'chest'
    case 'bell':
      return active ? 'ring' : 'bell'
    case 'pad':
      return active ? 'press' : 'pad'
    case 'echo':
      return active ? 'blue' : 'echo'
    case 'switch':
      return active ? 'pressed' : 'switch'
    default:
      return kind
  }
}

export const treasures = ['port', 'garden', 'climb', 'nest', 'grotto', 'wreck', 'reef', 'eye'] as const

// Width and height are also checked against the live damage rectangles.
export const surgeFrames = {
  wave: { width: 40, height: 29, fps: 14 },
  bolt: { width: 36, height: 202, fps: 24 },
  jet: { width: 28, height: 195, fps: 19 },
}
