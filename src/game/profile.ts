import { type Hero, isHero } from './heroes.ts'
import { type Mode, byMode, levels, modes, isMode, next, stageIds } from './levels.ts'

export const SAVE_KEY = 'starhop-crew.v2'
export const OLD_SAVE_KEY = 'frogbound.v1'
export const TRAIL_STARS = 6
interface Score {
  id: string
  stars: number
  time: number
  crown: number
}
export interface Profile {
  hero: Hero
  muted: boolean
  trial: boolean
  active: Mode
  dust?: Mode
  bookmarks: Partial<Record<Mode, string>>
  records: Score[]
}

export function readSave(raw: string | null): Profile {
  let saved: Partial<Profile> | null = null
  try {
    saved = JSON.parse(raw ?? 'null')
  } catch {
    /* damaged saves get defaults */
  }
  const old = Array.isArray(saved?.records) ? saved.records : []
  // The two earlier versions stored either five trails or fifteen mixed stages.
  const five = [0, 3, 6, 10, 12]
  const scores = new Map<string, Score>()
  old.forEach((entry, index) => {
    if (
      !entry ||
      !Number.isInteger(entry.stars) ||
      entry.stars < 1 ||
      entry.stars > 3 ||
      !Number.isFinite(entry.time) ||
      entry.time < 0
    )
      return
    const id = typeof entry.id === 'string' ? entry.id : 'base/' + (old.length === 5 ? five[index] : index)
    const crown = entry.stars === 3 && Number.isFinite(entry.crown) && entry.crown > 0 ? entry.crown : 0
    if (!entry.time && !crown) return
    scores.set(id, { id, stars: entry.stars, time: entry.time, crown })
  })
  const profile: Profile = {
    hero: isHero(saved?.hero) ? saved.hero : 'frog',
    muted: saved?.muted === true,
    trial: saved?.trial === true,
    active: isMode(saved?.active) ? saved.active : 'trail',
    bookmarks: {},
    records: stageIds.map((id) => scores.get(id) ?? { id, stars: 0, time: 0, crown: 0 }),
  }
  for (const mode of modes) {
    const key = saved?.bookmarks?.[mode]
    if (key && byMode[mode].includes(stageIds.indexOf(key))) profile.bookmarks[mode] = key
  }
  if (isMode(saved?.dust) && earned(profile, saved.dust)) profile.dust = saved.dust
  return profile
}

export function resume(profile: Profile, mode: Mode = profile.active) {
  const series = byMode[mode]
  const id = profile.bookmarks[mode]
  return (
    series.find((index) => stageIds[index] === id) ??
    series.find((index) => !profile.records[index].stars) ??
    series[0]
  )
}

export function remember(profile: Profile, index: number) {
  const mode = levels[index].mode
  profile.active = mode
  profile.bookmarks[mode] = stageIds[index]
}

export function record(profile: Profile, index: number, stars: number, time: number, trial = false) {
  const entry = profile.records[index]
  entry.stars = Math.max(entry.stars, stars)
  if (!trial) entry.time = Math.min(entry.time || time, time)
  if (trial && stars === 3) entry.crown = Math.min(entry.crown || time, time)
  const mode = levels[index].mode
  const firstMissing = byMode[mode].find((i) => !(trial ? profile.records[i].crown : profile.records[i].stars))
  remember(profile, next(index) ?? firstMissing ?? byMode[mode][0])
}

export function totals(profile: Profile, mode?: Mode) {
  const records = mode ? byMode[mode].map((index) => profile.records[index]) : profile.records
  return {
    stars: records.reduce((n, r) => n + r.stars, 0),
    cleared: records.filter((r) => r.stars > 0).length,
    crowns: records.filter((r) => r.crown > 0).length,
    count: records.length,
  }
}

export function earned(profile: Profile, mode: Mode) {
  return totals(profile, mode).stars >= TRAIL_STARS
}

// All recorded times are multiples of 1/120 s. Round once before splitting
// the digits so a result at 59.999... s carries into the next minute.
const centiseconds = (time: number) => Math.round(time * 100 + 1e-6)
export const secondsText = (time: number) => (centiseconds(time) / 100).toFixed(2)

export function clock(time: number, precise = false) {
  const ticks = centiseconds(time)
  const seconds = precise ? Math.floor(ticks / 100) : Math.floor(time)
  return (
    [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':') +
    (precise ? '.' + String(ticks % 100).padStart(2, '0') : '')
  )
}
