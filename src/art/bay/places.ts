// World-space attachment points are shared by painted scenery and moving scenery.
import type { BayWorld } from '../../game/bay/index.ts'

export function whaleArt(world: BayWorld) {
  return world.stormMode ? { back: 'tempest', body: 'leviathan' } : { back: 'whale', body: 'whale' }
}

export const mills: Record<string, [number, number, number][]> = {
  climb: [[383, 91, 0.78]],
  wind: [
    [75, 85, 1.13],
    [331, 105, 0.73],
  ],
  mill: [
    [90, 91, 1.04],
    [38, 121, 0.54],
  ],
  lift: [[362, 89, 0.74]],
}
export const cogs: Record<string, [number, number, number][]> = {
  engine: [
    [130, 125, 1.3],
    [226, 109, 0.82],
    [293, 131, 0.71],
    [371, 105, 1.1],
  ],
  gate: [
    [53, 127, 0.68],
    [394, 127, 0.68],
  ],
  lift: [
    [167, 150, 0.59],
    [222, 168, 0.67],
  ],
}
export const beacons: Record<string, [number, number, number]> = {
  port: [63, 68, 1.05],
  lamp: [131, 88, 1.49],
  pier: [65, 117, 0.54],
}

export const skyTones = {
  harbor: 0x407cba,
  sunset: 0x8e5d9e,
  mist: 0x285489,
  vault: 0x151e4c,
  furnace: 0x281630,
  night: 0x17143e,
}
export type SkyBand = keyof typeof skyTones
export const trialSky = {
  canopy: 'harbor',
  arc: 'night',
  quarry: 'vault',
  sail: 'harbor',
  foundry: 'furnace',
  rifts: 'night',
} as const satisfies Record<string, SkyBand>
export function skyBand(id: string): SkyBand {
  if (Object.hasOwn(trialSky, id)) return trialSky[id as keyof typeof trialSky]
  if (['mill', 'basin', 'gate'].includes(id)) return 'mist'
  if (['port', 'garden', 'wharf'].includes(id)) return 'harbor'
  if (['climb', 'wind', 'choir', 'lift', 'nest', 'lamp'].includes(id)) return 'sunset'
  if (['grotto', 'prism', 'wreck'].includes(id)) return 'vault'
  return id === 'engine' ? 'furnace' : 'night'
}
