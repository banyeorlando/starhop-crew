import type { Scene } from 'phaser'
import { heroes } from '../game/heroes.ts'
import { enemySheets } from './enemySheets.ts'
export { enemySheets } from './enemySheets.ts'
import { regions } from '../game/levels.ts'
import { asset } from './resources.ts'
import { frames } from './frames.ts'

type Sheet = [width: number, height: number, fps?: number, repeat?: number]
export const sheets: Record<string, Sheet> = {
  terrain: [16, 16],
  'fruit/collected': [32, 32, 20, 0],
  'fruit/apple': [32, 32, 18],
  'fruit/cherries': [32, 32, 18],
  'fruit/orange': [32, 32, 18],
  'fruit/pineapple': [32, 32, 18],
  'fruit/strawberry': [32, 32, 18],
  'fruit/kiwi': [32, 32, 18],
  'fruit/bananas': [32, 32, 18],
  'fruit/melon': [32, 32, 18],
  sign: [64, 64, 14],
  trophy: [64, 64],
  finish: [64, 64, 14, 0],
  pole: [64, 64],
  flag: [64, 64, 15],
  'flag-up': [64, 64, 26, 0],
  spikes: [16, 16],
  spring: [28, 28],
  boost: [28, 28, 20, 0],
  burner: [16, 32],
  fan: [24, 8, 20],
  flame: [16, 32, 16],
  saw: [38, 38, 24],
  link: [8, 8],
  lift: [32, 8, 16],
  crumble: [32, 10, 16],
  confetti: [16, 16],
}

for (const hero of Object.keys(heroes)) {
  const prefix = 'hero/' + hero + '/'
  sheets[prefix + 'idle'] = [32, 32, 15]
  sheets[prefix + 'run'] = [32, 32, 20]
  sheets[prefix + 'jump'] = [32, 32]
  sheets[prefix + 'fall'] = [32, 32]
  sheets[prefix + 'double-jump'] = [32, 32, 20, 0]
  sheets[prefix + 'hit'] = [32, 32, 16, 0]
}

export function missingPicture(type: string) {
  return type === 'image' || type === 'spritesheet'
}

// Phaser retries network errors itself, but an HTTP 503 goes straight to
// loaderror. Requeue that image once, retaining the spritesheet frame sizes.
export function watchPictures(load: Scene['load']) {
  const retried = new Set<string>()
  const failed = new Set<string>()
  load.maxRetries = 2
  load.on('loaderror', (file: Phaser.Loader.File) => {
    if (!missingPicture(file.type)) return
    if (retried.has(file.key) || file.retries || typeof file.url !== 'string') {
      failed.add(file.key)
      return
    }
    retried.add(file.key)
    if (file.type === 'spritesheet') load.spritesheet(file.key, file.url, file.config)
    else load.image(file.key, file.url)
  })
  return failed
}

export function preloadAssets(scene: Scene) {
  const failed = watchPictures(scene.load)
  for (const [key, [frameWidth, frameHeight]] of Object.entries(sheets)) {
    scene.load.spritesheet(key, asset('art/' + key + '.png'), { frameWidth, frameHeight })
  }
  for (let theme = 0; theme <= regions.length; theme++) {
    scene.load.image('grove-' + theme, asset('scenery/grove-' + theme + '.png'))
    scene.load.spritesheet('valley-' + theme, asset('scenery/valley-' + theme + '.png'), {
      frameWidth: 768,
      frameHeight: 270,
    })
  }
  for (const [key, strip] of Object.entries(enemySheets)) {
    scene.load.spritesheet(key, asset(strip.path), { frameWidth: strip.width, frameHeight: strip.height })
  }
  for (const name of ['Plant', 'Trunk', 'Bee']) {
    scene.load.image('shot-' + name.toLowerCase(), asset('Enemies/' + name + '/Bullet.png'))
  }
  scene.load.image('shot-ember', asset('Enemies/Skull/Orange Particle.png'))
  scene.load.spritesheet('runes', asset('objects/runes.png'), { frameWidth: 20, frameHeight: 20 })
  scene.load.spritesheet('gate', asset('objects/gate.png'), { frameWidth: 40, frameHeight: 56 })
  scene.load.spritesheet('tokens', asset('objects/tokens.png'), { frameWidth: 20, frameHeight: 20 })
  scene.load.image('emblem', asset('objects/emblem.png'))
  scene.load.image('ruins', asset('objects/ruins.png'))
  scene.load.audio('theme', asset('audio/canopy.mp3'))
  scene.load.audio('prism', asset('audio/prism.mp3'))
  scene.load.audio('cues', asset('audio/cues.mp3'))
  return failed
}

export function prepareAssets(scene: Scene) {
  for (const key of Object.keys(enemySheets)) {
    if (scene.textures.get(key).frameTotal <= 2) continue
    const once = key.endsWith('/hit') || key.endsWith('/attack')
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key),
      frameRate: once ? 20 : 15,
      repeat: once ? 0 : -1,
    })
  }
  const ruins = scene.textures.get('ruins')
  ruins.add('column', 0, 0, 0, 36, 144)
  ruins.add('banner', 0, 36, 0, 40, 80)
  ruins.add('torch', 0, 76, 0, 24, 48)
  ruins.add('castle', 0, 100, 0, 156, 144)
  for (const [key, [, , fps, repeat]] of Object.entries(sheets)) {
    if (!fps) continue
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key),
      frameRate: fps,
      repeat: repeat ?? -1,
    })
  }
  for (let theme = 0; theme <= regions.length; theme++) {
    const atlas = scene.textures.get('grove-' + theme)
    for (const [name, [x, y, w, h]] of Object.entries(frames)) atlas.add(name, 0, x, y, w, h)
  }
}
