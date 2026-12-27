import { cape, lighthouse, seascape } from '../bay/coast.ts'
import { horizons, horizonFrame, farBeacon, type Horizon } from '../../../src/art/bay/scenery.ts'
import { blend } from '../paint.ts'
import { Brush } from './paint.ts'

const { width: w, height: h } = horizonFrame
// Top sky, haze, two ranges of hills, shallow water and deep water.
type Palette = [string, string, string, string, string, string]
const colors: Record<Horizon, Palette> = {
  harbor: ['#3877bd', '#9cdeeb', '#83c6d9', '#66b1cd', '#56b3d3', '#225790'],
  mist: ['#375fa3', '#a9cede', '#8dafce', '#698fbc', '#6396c0', '#293e79'],
  sunset: ['#805ba3', '#ffb491', '#de9294', '#ad7794', '#d48091', '#553d77'],
  night: ['#191840', '#625490', '#494581', '#31346c', '#343a75', '#161d46'],
  tempest: ['#270e3e', '#bf5165', '#863d66', '#5e2b56', '#682859', '#221643'],
  vault: ['#132452', '#2a648d', '#255383', '#193b68', '#133064', '#111c44'],
  prism: ['#25174e', '#7252a2', '#573c85', '#372b69', '#28205b', '#171942'],
  furnace: ['#291735', '#914253', '#74374e', '#54304a', '#4a2643', '#251532'],
  canopy: ['#144565', '#67ae9c', '#499b93', '#2f7c7f', '#1e6879', '#15325b'],
  arc: ['#16224e', '#4b8ba8', '#3f719b', '#325787', '#224071', '#161e46'],
  sail: ['#3e67b2', '#ffc8b2', '#e0a9b5', '#c58aad', '#a478ae', '#4b4782'],
  quarry: ['#221a42', '#806282', '#675276', '#47446e', '#283665', '#161f45'],
}
function sea(p: Brush, id: Horizon, colors: Palette) {
  const [sky, haze, distant, near, water, depth] = colors
  const line = id === 'sunset' || id === 'sail' ? 109 : 82
  const stars = id === 'night' || id === 'tempest' || id === 'arc'
  p.band(sky, blend(sky, haze, 0.68), 0, Math.floor(line * 0.48), 1)
  p.band(blend(sky, haze, 0.68), haze, Math.floor(line * 0.48), line, 1)
  if (stars) for (let n = 0; n < 64; n++) p.rect('#faf1ff69', p.int(0, w), p.int(2, 39))
  // Low, muted banks of clouds leave room for the hooks in the upper sky.
  for (let n = 0; n < 17; n++) {
    const x = p.int(-22, w + 22),
      y = p.int(12, line - 12),
      r = p.int(5, 20)
    const c = stars ? '#f0aabd10' : '#fff7e21b'
    for (let i = -2; i <= 2; i++) {
      const a = x + Math.round(i * r * 0.6)
      p.oval(c, a, y - p.int(0, 2), p.int(4, r), Math.max(1, Math.floor((0.28 * r) / (Math.abs(i) + 1))))
    }
    p.rect(c, x - r, y + 1, 2 * r + 9)
  }
  for (let d = 0; d < 2; d++) {
    const color = d ? near : distant
    for (let x = 0; x < w; x++) {
      const hill =
        Math.sin(x * 0.055 + d * 4.1) + Math.cos(x * 0.119 + d * 3) * 0.23 + Math.sin(0.027 * x + d) * 0.65
      const r = Math.abs(x - w / 2) / (w / 2)
      const y = Math.floor(line - 7 - 7 * hill - (d ? 28 : 46) * r * r + (d ? 7 : -1))
      if (y >= line) continue
      p.rect(color, x, y, 1, line - y)
      if (d && x % 3 === 0) p.rect(color, x, y - p.int(0, 3), 1, 5)
    }
  }
  p.band(water, depth, line, h, 1)
  for (let j = 0; j < 175; j++) {
    const x = p.int(0, w),
      y = p.int(line + 1, h - 1)
    p.rect(j % 3 ? '#e4ffff24' : '#273f7821', x, y, p.int(1, 8))
  }
}
function indoors(p: Brush, id: Horizon, colors: Palette) {
  const [sky, glow, distant, near, ridge, deep] = colors
  const forge = id === 'furnace'
  const leaves = id === 'canopy'
  const center = forge ? 96 : 56
  p.band(sky, glow, 0, center, 1)
  p.band(glow, deep, center, h, 1)
  for (let i = 0; i < 7; i++) {
    const x = p.int(0, w + 25),
      width = p.int(5, 30)
    p.polygon(forge ? '#ffbd5511' : '#9df5ff0e', [
      [x, 0],
      [x + width, 0],
      [x - 25, h],
      [x - 38 - width, h],
    ])
  }
  for (let i = 0; i < w + 20; i += 8) {
    const base = 117 + Math.round(Math.sin(i / 29) * 10)
    const top = 3 + Math.floor(12 * Math.sin(i / 42) + Math.abs(i - w * 0.5) * 0.1)
    if (leaves) {
      p.oval(sky + '76', i, top - 6, p.int(9, 20), p.int(5, 13))
      p.oval(near + '73', i, base, p.int(9, 18), p.int(31, 42))
    } else {
      p.polygon(sky + '66', [
        [i - 8, -1],
        [i + 11, -1],
        [i, top + p.int(2, 11)],
      ])
      p.polygon(distant + '47', [
        [i - 10, h],
        [i + 4, base - p.int(11, 38)],
        [i + 15, h],
      ])
      p.polygon(near + '70', [
        [i - 9, h],
        [i, base - p.int(0, 25)],
        [i + 19, h],
      ])
    }
    p.oval(ridge + '92', i, base + 7, 18, p.int(6, 15))
  }
  for (let i = 0; i < 54; i++) p.rect(forge ? '#ffb26b55' : '#a2e8ff32', p.int(0, w), p.int(4, h - 4))
}

// Blend the detailed landscape with a haze curtain that carries no edges.
// The upper sky stays clear. The higher opacity over the playfield pushes
// roofs and scaffolds back without desaturating the actual sprites.
function curtain(p: Brush, id: Horizon, slot: number) {
  const [top, sky, , , sea, deep] = colors[id]
  const indoors = ['vault', 'prism', 'quarry', 'furnace', 'canopy'].includes(id)
  const low = id === 'sunset' || id === 'sail' ? 109 : 82
  const stops = indoors ? [top, sky, deep] : [top, sky, sea, deep]
  const times = indoors ? [0, id === 'furnace' ? 95 : 56, h] : [0, low - 18, low + 10, h]
  for (let y = 0; y < h; y++) {
    const band = times.findIndex((limit) => y < limit) - 1
    const u = (y - times[band]) / (times[band + 1] - times[band])
    const color = blend(stops[band], stops[band + 1], u)
    const weight = indoors ? 1 : 0.32 + 0.68 * Math.min(1, Math.max(0, (y - 10) / 36))
    p.rect(
      color +
        Math.round(255 * weight)
          .toString(16)
          .padStart(2, '0'),
      slot * 2,
      y,
      2,
    )
  }
}

function shore() {
  const p = new Brush(768, 270, 165)
  seascape(p, 'port', 164, 480, 54)
  const [x, y, scale] = farBeacon
  const ground = Math.round(y + 86 * scale)
  cape(p, 160 + x, ground, 82, 183, true)
  cape(p, 55, 124, 186, 172, true)
  cape(p, 685, 131, 168, 176, true)
  lighthouse(p, 160 + x, ground, scale)
  p.rect('#5185b052', 0, 0, 768, 270)
  p.write('shore')
}

export function drawHorizons() {
  shore()
  const haze = new Brush(horizons.length * 2, h)
  const sheet = new Brush(w * 3, h * 4)
  horizons.forEach((id, i) => {
    curtain(haze, id, i)
    const p = new Brush(w, h, 491 + i)
    if (['vault', 'furnace', 'prism', 'canopy', 'quarry'].includes(id)) indoors(p, id, colors[id])
    else sea(p, id, colors[id])
    sheet.ctx.drawImage(p.canvas, (i % 3) * w, Math.floor(i / 3) * h)
  })
  haze.write('haze')
  sheet.write('horizons')
}
