import { isHero, type Hero } from './heroes.ts'
import { levels, stageIds, timeLimit } from './levels.ts'
import { Run, type Controls } from './run.ts'

// Two printable characters per run of identical fixed-step inputs. The first
// encodes direction and three buttons, the second counts 1..64 physics ticks.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export const MAX_FRAMES = 120 * 600
export class Recorder {
  private data = ''
  private code = -1
  private count = 0
  private frames = 0

  get length() {
    return this.frames
  }

  push(input: Controls) {
    if (++this.frames > MAX_FRAMES) return
    const code = input.axis + 1 + (input.held ? 4 : 0) + (input.pressed ? 8 : 0) + (input.drop ? 16 : 0)
    if (this.count && (code !== this.code || this.count === 64)) {
      this.data += this.last()
      this.count = 0
    }
    this.code = code
    this.count++
  }

  private last() {
    return this.count ? alphabet[this.code] + alphabet[this.count - 1] : ''
  }

  encode() {
    return this.frames <= MAX_FRAMES ? this.data + this.last() : ''
  }
}

export function decodeTape(encoded: unknown): Controls[] | null {
  if (typeof encoded !== 'string' || !encoded.length || encoded.length > MAX_FRAMES * 2 || encoded.length % 2)
    return null
  const inputs: Controls[] = []
  for (let i = 0; i < encoded.length; i += 2) {
    const code = alphabet.indexOf(encoded[i])
    const count = alphabet.indexOf(encoded[i + 1]) + 1
    if (!count || code < 0 || code > 30 || (code & 3) === 3 || inputs.length + count > MAX_FRAMES) return null
    const sample = Object.freeze({
      axis: (code & 3) - 1,
      held: !!(code & 4),
      pressed: !!(code & 8),
      ...(code & 16 ? { drop: true } : {}),
    })
    for (let j = 0; j < count; j++) inputs.push(sample)
  }
  return inputs
}

export function playRoute(route: string, tick: number): Controls {
  const key = route[Math.floor(tick / 8)]
  return {
    axis: 'rR>'.includes(key) ? 1 : 'lL<'.includes(key) ? -1 : 0,
    pressed: tick % 8 === 0 && 'RLI'.includes(key),
    held: 'RLI<>^'.includes(key),
    drop: tick % 8 === 0 && key === 'd',
  }
}

export interface Clip {
  actor: Hero
  stage: string
  trial: boolean
  tape: string
}

export interface Movie {
  clip: Clip
  inputs: Controls[]
}

// Re-simulate before using a recorded result. This also rejects obsolete
// routes if the corresponding level geometry or physics changes.
export function replayClip(index: number, trial: boolean, raw: unknown) {
  if (!raw || typeof raw !== 'object' || !levels[index]) return null
  const clip = raw as Partial<Clip>
  if (!isHero(clip.actor) || clip.stage !== stageIds[index] || clip.trial !== trial) return null
  const frames = decodeTape(clip.tape)
  if (!frames) return null
  const copy = new Run(levels[index], trial ? timeLimit(index) : 0)
  for (const input of frames) {
    if (copy.status === 'finished' || copy.status === 'lost') return null
    copy.tick(input)
    copy.events.length = 0
  }
  return copy.status === 'finished' ? frames : null
}

export function clipKey(index: number, trial: boolean) {
  return 'starhop-crew.tape.1.' + (trial ? 'crown.' : 'normal.') + stageIds[index]
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>
export class TapeLibrary {
  private readonly db?: StorageLike
  private readonly memory = new Map<string, Movie>()

  constructor(db?: StorageLike) {
    this.db = db
  }

  read(index: number, trial: boolean): Movie | undefined {
    const key = clipKey(index, trial)
    const stored = this.memory.get(key)
    if (stored) return stored
    try {
      const raw = this.db?.getItem(key)
      if (!raw || raw.length > MAX_FRAMES * 2 + 1024) return
      const clip = JSON.parse(raw)
      const inputs = replayClip(index, trial, clip)
      if (!inputs) return
      const movie = { clip, inputs }
      this.memory.set(key, movie)
      return movie
    } catch {
      return
    }
  }

  save(index: number, clip: Clip) {
    const inputs = replayClip(index, clip.trial, clip)
    const previous = this.read(index, clip.trial)
    if (!inputs || (previous && previous.inputs.length <= inputs.length)) return false
    const key = clipKey(index, clip.trial)
    this.memory.set(key, { clip, inputs })
    try {
      this.db?.setItem(key, JSON.stringify(clip))
    } catch {
      // A full or disabled storage area must never invalidate the run.
    }
    return true
  }
}
