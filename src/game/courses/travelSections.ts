import { type Level, type Point } from '../schema.ts'
import { weather, type Weather } from './travelRules.ts'

type Terrain = Pick<Level, 'platforms' | 'fruitSpots' | 'tokens' | 'enemies' | 'hazards' | 'springs'>
export type Section = Pick<Terrain, 'platforms' | 'fruitSpots'> &
  Partial<Terrain> &
  Pick<Weather, 'gates' | 'gusts'>

// A section uses local tile coordinates. Flatten it once into ordinary level
// data so the editor, replay verifier and player all see identical objects.
export class TravelMap {
  private readonly parts: Terrain = {
    platforms: [],
    fruitSpots: [],
    tokens: [],
    hazards: [],
    springs: [],
    enemies: [],
  }
  private readonly fields: Required<Pick<Weather, 'gusts' | 'gates'>> = { gusts: [], gates: [] }

  add(section: Section, dx: number, dy: number, fromRight = false) {
    const shift = <T extends Point>(p: T, width = 0): T => ({
      ...p,
      x: dx * 16 + (fromRight ? 24 * 16 - p.x - width : p.x),
      y: dy * 16 + p.y,
    })
    for (const p of section.platforms) {
      // The origin of a moving platform is the left end of the entire rail.
      this.parts.platforms.push(shift(p, p.width + (p.travel ?? 0)))
    }
    for (const h of section.hazards ?? []) this.parts.hazards.push(shift(h, h.kind === 'spikes' ? h.width : 0))
    for (const e of section.enemies ?? []) this.parts.enemies.push(shift(e))
    for (const p of section.fruitSpots) this.parts.fruitSpots.push(shift(p))
    for (const p of section.springs ?? []) this.parts.springs.push(shift(p))
    for (const p of section.tokens ?? []) this.parts.tokens.push(shift(p))
    for (const g of section.gates ?? []) this.fields.gates.push(shift(g))
    for (const g of section.gusts ?? []) this.fields.gusts.push(shift(g))
  }

  finish(storm: number) {
    return { ...this.parts, rules: weather({ ...this.fields, storm }), duration: 0 }
  }
}
