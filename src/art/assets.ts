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
  const retry = (file: Phaser.Loader.File) => {
    if (!missingPicture(file.type)) return
    if (retried.has(file.key) || file.retries || typeof file.url !== 'string') {
      failed.add(file.key)
      return
    }
    retried.add(file.key)
    if (file.type === 'spritesheet') load.spritesheet(file.key, file.url, file.config)
    else load.image(file.key, file.url)
  }
  load.on('loaderror', retry)
  load.once?.('complete', () => load.off('loaderror', retry))
  return failed
}

export type PictureTarget = {
  load: {
    image(key: string, url: string): void
    spritesheet(key: string, url: string, frames: { frameWidth: number; frameHeight: number }): void
  }
}
export type Section = 'home' | 'actors' | 'scenery'
const homeSheets = ['terrain', ...Object.keys(heroes).map((id) => 'hero/' + id + '/idle')]
const courseSheets = ['sign', 'trophy', 'finish', 'pole', 'flag', 'flag-up', 'fan']
const homeTheme = regions.length

function sectionOf(key: string) {
  if (homeSheets.includes(key)) return 'home'
  return courseSheets.includes(key) ? 'scenery' : 'actors'
}

function themes(section: 'home' | 'scenery') {
  return section === 'home' ? [homeTheme] : regions.map((_, i) => i)
}

// Both the all-in-one workshop loader and the game's background queue use
// this same list of images, sprite keys and frame sizes.
export function preloadSection(scene: PictureTarget, section: Section) {
  const { load } = scene
  for (const [key, [frameWidth, frameHeight]] of Object.entries(sheets)) {
    if (sectionOf(key) !== section) continue
    load.spritesheet(key, asset('art/' + key + '.png'), { frameWidth, frameHeight })
  }
  if (section === 'home') load.image('emblem', asset('objects/emblem.png'))
  if (section === 'actors') {
    load.spritesheet('runes', asset('objects/runes.png'), { frameWidth: 20, frameHeight: 20 })
    load.spritesheet('tokens', asset('objects/tokens.png'), { frameWidth: 20, frameHeight: 20 })
  }
  if (section === 'home' || section === 'scenery') {
    for (const theme of themes(section)) {
      load.image('grove-' + theme, asset('scenery/grove-' + theme + '.png'))
      load.spritesheet('valley-' + theme, asset('scenery/valley-' + theme + '.png'), {
        frameWidth: 768,
        frameHeight: 270,
      })
    }
    if (section === 'scenery') {
      load.spritesheet('gate', asset('objects/gate.png'), { frameWidth: 40, frameHeight: 56 })
      load.image('ruins', asset('objects/ruins.png'))
    }
  }
}

export function preloadEnemies({ load }: PictureTarget, include: (kind: string) => boolean = () => true) {
  for (const [key, strip] of Object.entries(enemySheets)) {
    if (include(key.split('/')[1]))
      load.spritesheet(key, asset(strip.path), { frameWidth: strip.width, frameHeight: strip.height })
  }
  for (const name of ['Plant', 'Trunk', 'Bee']) {
    if (include(name.toLowerCase()))
      load.image('shot-' + name.toLowerCase(), asset('Enemies/' + name + '/Bullet.png'))
  }
  if (include('skull')) load.image('shot-ember', asset('Enemies/Skull/Orange Particle.png'))
}

export function prepareEnemies(scene: Scene, include: (kind: string) => boolean = () => true) {
  for (const key of Object.keys(enemySheets)) {
    if (!include(key.split('/')[1]) || scene.anims.exists(key) || scene.textures.get(key).frameTotal <= 2) continue
    const once = key.endsWith('/hit') || key.endsWith('/attack')
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key),
      frameRate: once ? 20 : 15,
      repeat: once ? 0 : -1,
    })
  }
}

export function prepareSection(scene: Scene, section: Section) {
  if (section === 'scenery') {
    const ruins = scene.textures.get('ruins')
    if (!ruins.has('column')) {
      ruins.add('column', 0, 0, 0, 36, 144)
      ruins.add('banner', 0, 36, 0, 40, 80)
      ruins.add('torch', 0, 76, 0, 24, 48)
      ruins.add('castle', 0, 100, 0, 156, 144)
    }
  }
  for (const [key, [, , fps, repeat]] of Object.entries(sheets)) {
    if (!fps || sectionOf(key) !== section || scene.anims.exists(key)) continue
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key),
      frameRate: fps,
      repeat: repeat ?? -1,
    })
  }
  if (section === 'home' || section === 'scenery') {
    for (const theme of themes(section)) {
      const atlas = scene.textures.get('grove-' + theme)
      for (const [name, [x, y, w, h]] of Object.entries(frames)) {
        if (!atlas.has(name)) atlas.add(name, 0, x, y, w, h)
      }
    }
  }
}

export function preloadHome(scene: Scene) {
  const failed = watchPictures(scene.load)
  preloadSection(scene, 'home')
  scene.load.once('complete', () => {
    // A corrupt image can finish the network request but fail to decode.
    for (const key of [...homeSheets, 'grove-' + homeTheme, 'valley-' + homeTheme, 'emblem'])
      if (!scene.textures.exists(key)) failed.add(key)
  })
  return failed
}
export function prepareHome(scene: Scene) {
  prepareSection(scene, 'home')
}
const all: Section[] = ['home', 'actors', 'scenery']
export function preloadAssets(scene: Scene) {
  const failed = watchPictures(scene.load)
  for (const section of all) preloadSection(scene, section)
  preloadEnemies(scene)
  scene.load.audio('theme', asset('audio/canopy.mp3'))
  scene.load.audio('prism', asset('audio/prism.mp3'))
  scene.load.audio('cues', asset('audio/cues.mp3'))
  return failed
}

export function prepareAssets(scene: Scene) {
  for (const section of all) prepareSection(scene, section)
  prepareEnemies(scene)
}
