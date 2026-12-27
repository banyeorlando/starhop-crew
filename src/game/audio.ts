import type { AudioKey } from '../art/stream.ts'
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

export type RegionMusic = Mode | 'whale' | 'harbor' | 'cavern' | 'duo'
export function soundtrack(mode: RegionMusic) {
  if (mode === 'whale') return 'abyss'
  if (mode === 'duo') return 'duet'
  if (mode === 'cavern') return 'prism'
  if (mode === 'keys' || mode === 'runes') return 'prism'
  return 'theme'
}

export class AudioBus {
  private readonly scene: Scene
  private music?: Sound.BaseSound
  private musicVolume = 0.21
  private cueLevel = 1
  private playing = false
  private wanted?: RegionMusic
  private readonly fetchAudio?: (key: AudioKey) => Promise<boolean>
  private cueRetry = 0
  private currentRequest = 0

  mix(music: number, sfx: number) {
    const changed = !!this.musicVolume !== !!music
    this.musicVolume = music * 0.003
    this.cueLevel = sfx / 70
    const track = this.music
    if (track && 'setVolume' in track && typeof track.setVolume === 'function') track.setVolume(this.musicVolume)
    if (changed && this.playing) this.musicFor(true, this.wanted)
  }

  constructor(scene: Scene, muted: boolean, fetchAudio?: (key: AudioKey) => Promise<boolean>) {
    this.fetchAudio = fetchAudio
    this.scene = scene
    scene.sound.mute = muted
  }

  warm() {
    if (
      !this.fetchAudio ||
      this.scene.sound.mute ||
      !this.cueLevel ||
      this.scene.cache.audio.exists('cues') ||
      Date.now() < this.cueRetry
    )
      return
    this.cueRetry = Date.now() + 30000
    void this.fetchAudio('cues')
  }

  mute(muted: boolean) {
    this.scene.sound.mute = muted
    this.musicFor(this.playing, this.wanted)
  }

  musicFor(playing: boolean, mode?: RegionMusic) {
    this.playing = playing
    if (mode) this.wanted = mode
    const request = ++this.currentRequest
    if (mode && !this.musicVolume && this.music && this.music.key !== soundtrack(mode)) {
      this.music.destroy()
      this.music = undefined
    }
    if (playing && mode && this.musicVolume && !this.scene.sound.mute) {
      const desired = soundtrack(mode)
      if (this.fetchAudio && !this.scene.cache.audio.exists(desired)) {
        if (this.music?.isPlaying) this.music.pause()
        void this.fetchAudio(desired).then((ok) => {
          if (request !== this.currentRequest || !this.playing || this.scene.sound.mute) return
          if (ok && this.scene.cache.audio.exists(desired)) this.musicFor(true, mode)
          else if (desired !== 'theme') this.musicFor(true, 'trail')
        })
        return
      }
      const key = this.scene.cache.audio.exists(desired) ? desired : 'theme'
      if (this.music?.key !== key && this.scene.cache.audio.exists(key)) {
        this.music?.destroy()
        this.music = this.scene.sound.add(key, { loop: true, volume: this.musicVolume })
      }
    }
    if (!this.music) return
    if (playing && this.musicVolume && !this.scene.sound.mute) {
      if (this.music.isPaused) this.music.resume()
      else if (!this.music.isPlaying) this.music.play()
    } else if (this.music.isPlaying) this.music.pause()
  }

  cue(key: Cue | 'menu') {
    if (key === 'land' || !this.cueLevel || this.scene.sound.mute) return
    if (!this.scene.cache.audio.exists('cues')) return this.warm()
    const [start, duration, rate, volume] = effects[key]
    this.scene.sound.play('cues', { name: key, start, duration, config: { rate, volume: volume * this.cueLevel } })
  }
}
