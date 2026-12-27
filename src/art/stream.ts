import type { Scene } from 'phaser'
import { rooms, trials } from '../game/bay/index.ts'
import {
  preloadSection,
  prepareSection,
  preloadEnemies,
  prepareEnemies,
  type PictureTarget,
  type Section,
} from './assets.ts'
import { preloadBay, prepareBay } from './bay/index.ts'
import { preloadFleet } from './fleet.ts'
import { asset } from './resources.ts'
export { preloadHome, prepareHome } from './assets.ts'

export type ArtMode = 'classic' | 'voyage' | 'fight'
export type AudioKey = 'theme' | 'prism' | 'abyss' | 'duet' | 'cues'
type Part = Exclude<Section, 'home'> | 'enemies' | 'extraEnemies' | 'bay' | 'fleet'
const dependencies: Record<ArtMode, Part[]> = {
  classic: ['actors', 'enemies', 'extraEnemies', 'scenery'],
  voyage: ['actors', 'enemies', 'fleet', 'bay'],
  fight: ['actors', 'enemies', 'extraEnemies', 'scenery', 'fleet'],
}
const bayEnemies = new Set<string>(
  [...rooms, ...trials.map((t) => t.room)].flatMap((room) => room.level.enemies.map((e) => e.kind)),
)
const selectEnemies = (part: 'enemies' | 'extraEnemies') => (kind: string) =>
  bayEnemies.has(kind) === (part === 'enemies')
type Picture = { key: string; url: string; frames?: { frameWidth: number; frameHeight: number } }
type Batch = { part: Part; pictures: Picture[]; loaded: number; task?: Promise<boolean>; ready: boolean }
type Job = { batch: Batch; picture: Picture; finish: (ok: boolean) => void }
type Ticket = { batches: Batch[]; report: () => void; cancel: () => void }

function collect(part: Part): Batch {
  const pictures: Picture[] = []
  const target: PictureTarget = {
    load: {
      image: (key, url) => pictures.push({ key, url }),
      spritesheet: (key, url, frames) => pictures.push({ key, url, frames }),
    },
  }
  if (part === 'bay') preloadBay(target)
  else if (part === 'fleet') preloadFleet(target)
  else if (part === 'enemies' || part === 'extraEnemies') preloadEnemies(target, selectEnemies(part))
  else preloadSection(target, part)
  return { part, pictures, loaded: 0, ready: false }
}

// Load each picture independently of the Phaser audio queue. The Image path
// works with site URLs, the small packed frames and portable blob URLs.
function decode(url: string, urgent: boolean, signal: AbortSignal) {
  return new Promise<HTMLImageElement | undefined>((resolve) => {
    const image = new Image()
    const cancel = () => finish(false)
    const timer = setTimeout(cancel, 25000)
    function finish(ok: boolean) {
      clearTimeout(timer)
      image.onload = image.onerror = null
      signal.removeEventListener('abort', cancel)
      if (!ok) image.removeAttribute('src')
      resolve(ok ? image : undefined)
    }
    signal.addEventListener('abort', cancel, { once: true })
    image.onload = () => finish(true)
    image.onerror = cancel
    image.decoding = 'async'
    image.fetchPriority = urgent ? 'auto' : 'low'
    image.src = url
  })
}

export class AssetStream {
  private readonly scene: Scene
  private readonly groups = new Map<Part, Batch>()
  private readonly queue: Job[] = []
  private readonly active = new Map<Job, AbortController>()
  private readonly foreground = new Set<Ticket>()
  private readonly stopped = new AbortController()
  private readonly sounds = new Map<AudioKey, Promise<boolean>>()
  private warming?: Promise<void>

  constructor(scene: Scene) {
    this.scene = scene
  }

  ready(mode: ArtMode) {
    return !this.stopped.signal.aborted && dependencies[mode].every((part) => this.groups.get(part)?.ready)
  }

  // Resolve packed URLs only when their group actually starts. Yield between
  // batches to let the title and the next selection paint on a small device.
  warmup(first: ArtMode = 'classic') {
    return (this.warming ??= this.warm(first))
  }
  private async warm(first: ArtMode) {
    const order = new Set([...dependencies[first], ...Object.values(dependencies).flat()])
    for (const part of order) {
      if (this.stopped.signal.aborted) break
      await new Promise((resume) => setTimeout(resume, 0))
      if (!this.stopped.signal.aborted) await this.start(this.group(part))
    }
  }

  // Aborting a ticket cancels navigation immediately. Other callers retain
  // their subscription, and the remaining work returns to background priority.
  request(mode: ArtMode, progress?: (fraction: number) => void, signal?: AbortSignal): Promise<boolean> {
    if (this.stopped.signal.aborted || signal?.aborted) return Promise.resolve(false)
    const batches = dependencies[mode].map((part) => this.group(part))
    const total = batches.reduce((n, b) => n + b.pictures.length, 0)
    return new Promise((resolve) => {
      let previous = -1
      const report = () => {
        const ratio = Math.min(0.99, batches.reduce((n, b) => n + b.loaded, 0) / total)
        if (ratio <= previous) return
        previous = ratio
        progress?.(ratio)
      }
      const finish = (ok: boolean) => {
        if (!this.foreground.delete(ticket)) return
        signal?.removeEventListener('abort', ticket.cancel)
        if (ok) progress?.(1)
        resolve(ok)
        this.pump()
      }
      const ticket: Ticket = { batches, report, cancel: () => finish(false) }
      this.foreground.add(ticket)
      signal?.addEventListener('abort', ticket.cancel, { once: true })
      const pending = batches.map((batch) => this.start(batch))
      report()
      this.pump()
      void Promise.all(pending).then((results) => finish(results.every(Boolean)))
    })
  }

  private group(part: Part) {
    let batch = this.groups.get(part)
    if (!batch) this.groups.set(part, (batch = collect(part)))
    return batch
  }

  private start(batch: Batch): Promise<boolean> {
    if (batch.ready) return Promise.resolve(true)
    if (batch.task) return batch.task
    const { scene } = this
    const missing = batch.pictures.filter((pic) => !scene.textures.exists(pic.key))
    batch.loaded = batch.pictures.length - missing.length
    const jobs = missing.map(
      (picture) => new Promise<boolean>((finish) => this.queue.push({ batch, picture, finish })),
    )
    batch.task = Promise.all(jobs)
      .then((results) => {
        if (this.stopped.signal.aborted || !results.every(Boolean)) return false
        if (batch.part === 'bay') prepareBay(scene)
        else if (batch.part === 'enemies' || batch.part === 'extraEnemies')
          prepareEnemies(scene, selectEnemies(batch.part))
        else if (batch.part !== 'fleet') prepareSection(scene, batch.part)
        batch.ready = true
        return true
      })
      .catch(() => false)
      .finally(() => {
        batch.task = undefined
      })
    this.pump()
    return batch.task
  }

  // Keep two download slots free for the player. A cancelled slow request
  // can no longer hold every slot while a different mode is being opened.
  private pump() {
    if (this.stopped.signal.aborted) return
    const urgent = !!this.foreground.size
    const wanted = (job: Job) => {
      for (const ticket of this.foreground) if (ticket.batches.includes(job.batch)) return true
      return false
    }
    if (urgent && this.active.size > 4) {
      let others = 0
      for (const [job, controller] of this.active) if (!wanted(job) && ++others > 4) controller.abort()
    }
    while (this.queue.length && this.active.size < (urgent ? 6 : 4)) {
      const index = urgent ? this.queue.findIndex(wanted) : 0
      if (index < 0) return
      const [job] = this.queue.splice(index, 1)
      const controller = new AbortController()
      this.active.set(job, controller)
      void this.install(job.picture, urgent, controller.signal).then((ok) => {
        this.active.delete(job)
        if (controller.signal.aborted && !this.stopped.signal.aborted && !ok) this.queue.push(job)
        else {
          if (ok) job.batch.loaded++
          job.finish(ok)
          for (const ticket of this.foreground) ticket.report()
        }
        this.pump()
      })
    }
  }

  private async install(pic: Picture, urgent: boolean, signal: AbortSignal) {
    for (let tries = 0; tries < 3 && !signal.aborted; tries++) {
      try {
        const image = await decode(pic.url, urgent, signal)
        if (signal.aborted) return false
        if (image) {
          const { textures } = this.scene
          if (pic.frames) textures.addSpriteSheet(pic.key, image, pic.frames)
          else textures.addImage(pic.key, image)
          return textures.exists(pic.key)
        }
      } catch {
        return false
      }
      if (tries < 2 && !signal.aborted) await new Promise((resume) => setTimeout(resume, 100 * (tries + 1)))
    }
    return false
  }

  // Keep Phaser's native audio format selection and HTML5 fallback. Sound
  // failures, even decode errors, never block or invalidate an art group.
  audio(key: AudioKey): Promise<boolean> {
    const { signal } = this.stopped
    if (signal.aborted) return Promise.resolve(false)
    const { load, cache } = this.scene
    if (cache.audio.exists(key)) return Promise.resolve(true)
    const existing = this.sounds.get(key)
    if (existing) return existing
    const task = new Promise<boolean>((resolve) => {
      const url = asset('audio/' + (key === 'theme' ? 'canopy' : key) + '.mp3')
      const enqueue = () => load.audio(key, url, undefined, { responseType: 'arraybuffer', timeout: 25000 })
      let retried = false
      const retry = (file: Phaser.Loader.File) => {
        if (file.type !== 'audio' || file.key !== key) return
        if (retried || file.retries) return finish()
        retried = true
        try {
          enqueue()
        } catch {
          finish()
        }
      }
      const complete = (name: string) => {
        if (name === key) finish()
      }
      const finish = () => {
        load.off('filecomplete', complete)
        load.off('loaderror', retry)
        load.off('complete', finish)
        signal.removeEventListener('abort', finish)
        resolve(!signal.aborted && cache.audio.exists(key))
      }
      signal.addEventListener('abort', finish, { once: true })
      load.on('filecomplete', complete)
      load.on('loaderror', retry)
      load.once('complete', finish)
      try {
        enqueue()
        if (!load.isLoading()) load.start()
      } catch {
        finish()
      }
    }).finally(() => {
      this.sounds.delete(key)
    })
    this.sounds.set(key, task)
    return task
  }

  dispose() {
    this.stopped.abort()
    for (const job of this.queue.splice(0)) job.finish(false)
    for (const controller of this.active.values()) controller.abort()
    for (const ticket of this.foreground) ticket.cancel()
  }
}
