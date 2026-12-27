import type { Scene, Sound } from 'phaser'
import type { Mode } from './schema.ts'
import type { Cue } from './run.ts'

// Clip boundaries in the sound-effects recording, in seconds.
const effects = {
  key: [2, 0.42, 0.93, 0.38],
  stomp: [4, 0.35, 1.65, 0.26],
  open: [7.5, 1.15, 1.45, 0.29],
  warning: [1.05, 0.42, 0.6, 0.19],
  jump: [0, 0.48, 1.3, 0.28],
  flip: [1.05, 0.42, 1.16, 0.29],
  spring: [1.05, 0.42, 0.87, 0.42],
  fruit: [2, 0.42, 1.17, 0.27],
  flag: [7.5, 1.2, 1.28, 0.26],
  hurt: [4, 0.49, 0.88, 0.44],
  finish: [7.5, 1.32, 0.94, 0.46],
  menu: [2, 0.42, 0.84, 0.18],
}

export function soundtrack(mode: Mode) {
  if (mode === 'keys' || mode === 'runes') return 'prism'
  return 'theme'
}

export class AudioBus {
  private readonly scene: Scene
  private music?: Sound.BaseSound

  constructor(scene: Scene, muted: boolean) {
    this.scene = scene
    scene.sound.mute = muted
  }

  musicFor(playing: boolean, mode?: Mode) {
    if (playing && mode) {
      const desired = soundtrack(mode)
      const key = this.scene.cache.audio.exists(desired) ? desired : 'theme'
      if (this.music?.key !== key && this.scene.cache.audio.exists(key)) {
        this.music?.destroy()
        this.music = this.scene.sound.add(key, { loop: true, volume: 0.21 })
      }
    }
    if (!this.music) return
    if (playing && !this.scene.sound.mute) {
      if (this.music.isPaused) this.music.resume()
      else if (!this.music.isPlaying) this.music.play()
    } else if (this.music.isPlaying) this.music.pause()
  }

  cue(key: Cue | 'menu') {
    if (key === 'land' || this.scene.sound.mute || !this.scene.cache.audio.exists('cues')) return
    const [start, duration, rate, volume] = effects[key]
    this.scene.sound.play('cues', { name: key, start, duration, config: { rate, volume } })
  }
}
