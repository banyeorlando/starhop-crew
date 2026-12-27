import type { Scene } from 'phaser'
import type { PictureTarget } from '../assets.ts'
import { rooms, type BayWorld } from '../../game/bay/index.ts'
import { sceneryBounds, type Viewport } from '../../ui/layout.ts'
import { asset } from '../resources.ts'
import { portArt } from '../fleet.ts'
import { objects, surgeFrames } from './frames.ts'
import { fixtures } from './fixtures.ts'
import { storm } from './storm.ts'
import { bayTerrain } from './terrain.ts'
import { atmosphere } from './weather.ts'
import { skyTones, trialSky } from './places.ts'
import { horizonFrame, layers } from './scenery.ts'
import type { Scenery } from '../../game/devices.ts'

export const bayImages = [
  ...rooms.map((room) => 'coast-' + room.id),
  ...Object.keys(trialSky).map((id) => 'coast-' + id),
  ...Object.keys(skyTones).map((band) => 'rim-' + band),
  'rim-deep',
  'coast-calm',
  'coast-tempest',
  'shore',
  'rotor',
  'gear',
  'objects',
  'launch',
  'glide',
]

const whale = { width: 136, height: 62 }
const strips = {
  horizons: horizonFrame,
  haze: { width: 2, height: horizonFrame.height },
  whale,
  leviathan: whale,
  terrain: { width: 16, height: 16 },
  treasures: { width: 32, height: 32 },
  ...Object.fromEntries(Object.entries(surgeFrames).map(([kind, frame]) => ['surge-' + kind, frame])),
}
export const bayResources = [...bayImages, ...Object.keys(strips), 'embark']

export function preloadBay(scene: PictureTarget) {
  for (const name of bayImages) scene.load.image('bay/' + name, asset('bay/' + name + '.png'))
  for (const [name, frame] of Object.entries(strips)) {
    const key = 'bay/' + name
    scene.load.spritesheet(key, asset(key + '.png'), { frameWidth: frame.width, frameHeight: frame.height })
  }
}
export function prepareBay(scene: Scene) {
  const atlas = scene.textures.get('bay/objects')
  objects.forEach((id, i) => atlas.add(id, 0, (i % 8) * 40, Math.floor(i / 8) * 48, 40, 48))
}

// The final bell stops the simulation during the victory animation. Keep
// advancing just the picture while the score and room clock remain frozen.
export function postlude() {
  let previous = -1
  let extra = 0
  return (time: number, dt: number, calm: boolean) => {
    if (calm && time === previous) extra += Math.min(0.067, dt)
    previous = time
    return time + extra
  }
}

export function attachBay(scene: Scene, world: BayWorld, view: Viewport, mode: Scenery = 'soft') {
  view = sceneryBounds(view, world.room.level.width)
  const style = layers(mode, world.room.id)
  const weather = atmosphere(scene, world, view, mode)
  bayTerrain(scene, world.room, view, style)
  const harbor = portArt(scene, world, mode)
  const items = fixtures(scene, world, mode)
  const attacks = storm(scene, world)
  const play = postlude()
  // The bay is made of single-screen rooms. World coordinates stay stable on resize.
  const update = (time: number, _scroll: number) => {
    const t = play(time, scene.game.loop.delta / 1000, !!world.whale && !world.inBattle)
    weather(t)
    harbor?.(t)
    items(t)
    attacks(t)
  }
  update(world.run.elapsed, scene.cameras.main.scrollX)
  return update
}
