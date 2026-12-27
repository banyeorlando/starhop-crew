import { skyTones, type SkyBand } from '../../../src/art/bay/places.ts'
import { Brush, figure, ivory } from './paint.ts'
import { bunting } from './coast.ts'

function celestial(p: Brush, band: SkyBand) {
  const sunset = band === 'sunset'
  const dark = band === 'night'
  const glow = sunset ? '#fe94ca' : dark ? '#8f74ff' : '#83eeff'
  const mist = sunset ? '#ffc5a9' : '#c8f9ff'
  // Starlight, soft bands of aurora and tiny airborne islands high above the playable area.
  for (let x = 0; x < 512; x += 2) {
    const y = Math.round(145 + Math.sin(x * 0.024) * 41 + Math.sin(x * 0.061) * 16)
    const length = Math.round(58 + Math.sin(x * 0.031) * 31 + p.int(-3, 3))
    p.rect(glow + '0b', x, y - length, 2, length)
    p.rect(glow + '12', x, y - Math.floor(length * 0.35), 2, Math.floor(length * 0.35))
    p.rect(glow + '18', x, y - 6, 2, 6)
  }
  for (let i = 0; i < 286; i++) {
    const x = p.int(0, 511),
      y = p.int(0, 463)
    p.rect(ivory + (i % 4 ? 'b4' : '58'), x, y)
    if (i % 16 === 0) p.glint(x, y, ivory + 'bb', p.int(1, 2))
  }
  for (let i = 0; i < 5; i++) {
    const x = p.int(45, 476),
      y = p.int(130, 324)
    for (let j = 0; j < 12; j++) p.rect(glow + '6f', x + j * 4, y - j * 2, 4, 1)
    p.glint(x, y, ivory, 1)
  }
  for (let i = 0; i < 15; i++) {
    const x = p.int(0, 511),
      y = p.int(239, 429)
    const cloud = new Brush(128, 48)
    for (let j = 0; j < 12; j++) {
      const radius = Math.round(4 + Math.sin((j / 11) * Math.PI) * p.int(2, 15))
      cloud.oval(mist, 11 + j * 9, 28 - Math.floor(radius * 0.48), radius, Math.round(radius * 0.7))
    }
    cloud.rect(mist, 10, 27, 115, 3)
    p.ctx.globalAlpha = dark ? 0.04 : 0.14
    p.ctx.drawImage(cloud.canvas, x - 64, y - 25)
    p.ctx.globalAlpha = 1
    for (let j = 0; j < 10; j++) p.rect(mist + '20', x + p.int(-50, 51), y + p.int(3, 9), p.int(5, 16))
  }
  for (const [x, y, s] of [
    [72, 323, 0.84],
    [413, 368, 1.11],
    [467, 329, 0.56],
    [127, 347, 0.44],
  ]) {
    const { fill, line, dot } = figure(p, x, y, s)
    const rock = dark ? '#0c0e29' : sunset ? '#684879' : '#234687'
    const darkLeaf = sunset ? '#d47991' : dark ? '#4156a6' : '#347bae'
    fill(rock, [
      [-31, 0],
      [-15, 19],
      [-9, 15],
      [0, 35],
      [17, 13],
      [23, 15],
      [31, 0],
    ])
    line(
      mist + '59',
      [
        [9, 0],
        [9, 45],
      ],
      4,
    )
    line(mist + '37', [
      [7, 0],
      [7, 68],
    ])
    for (let j = -3; j <= 3; j++) {
      const h = p.int(10, 25)
      fill(rock, [
        [j * 7 - 5, 0],
        [j * 7, -h],
        [j * 7 + 5, 0],
      ])
      dot(darkLeaf, j * 8, -1, 7, 3)
    }
    line(mist + '5e', [
      [-26, -3],
      [25, -3],
    ])
  }
  if (!dark) bunting(p, [406, 361], [469, 327], 14, 8)
}

function ceiling(p: Brush, furnace: boolean) {
  const glow = furnace ? '#ffad6d' : '#35efff'
  const rock = furnace ? '#311c34' : '#1e2a63'
  const far = furnace ? '#42233c' : '#202457'
  for (let i = 0; i < 90; i++) {
    const x = p.int(-9, 511),
      y = p.int(120, 415)
    p.polygon(i % 2 ? far : rock, [
      [x - 19, 0],
      [x + 28, 0],
      [x + 4, y],
    ])
    if (i % 3 === 0) {
      p.rect(glow + '88', x + 4, y, 1, 12)
      p.oval(glow, x + 4, y + 12, 2, 4)
      p.glow(x + 4, y + 12, 21, glow)
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = p.int(1, 510),
      y = p.int(159, 422)
    p.rect(far, x, 0, 2, y)
    p.glint(x, y, glow + 'af', p.int(2, 4))
  }
  for (let i = 0; i < 75; i++) p.rect(glow + 'a9', p.int(0, 511), p.int(14, 458), p.int(1, 2))
}

function bed() {
  const p = new Brush(512, 336, 114)
  p.band('#10477e', '#101840', 0, 336)
  for (let i = 0; i < 14; i++) {
    const x = p.int(-19, 528),
      w = p.int(3, 70)
    p.polygon('#45bef612', [
      [x, 3],
      [x + w, 3],
      [x + w - 42, 262],
      [x - 132, 283],
    ])
  }
  for (let j = 0; j < 160; j++) {
    const x = p.int(0, 511),
      y = p.int(33, 335)
    p.rect('#93fffd57', x, y, 1, 1)
    if (j % 7 === 0) p.oval('#93fffd33', x, y, 2)
  }
  for (let col = 0; col < 3; col++) {
    const color = ['#142457', '#141941', '#0e1334'][col]
    for (let x = -10; x < 540; x += 9) {
      const y = Math.round(207 + col * 48 + Math.sin(x * 0.02 + col) * 25 + p.int(-20, 12))
      p.oval(color, x, y + 46, 24, 55)
      const h = p.int(28, 105)
      for (let j = 0; j < h; j += 2) {
        const u = Math.round(Math.sin(j * 0.13) * 4)
        p.rect(color, x + u, y - j, 3, 3)
        if (j % 10 === 0) p.oval(color, x + u + (j % 20 ? 4 : -4), y - j, 5, 2)
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 60 + i * 72,
      y = 66 + p.int(0, 86)
    for (let j = 0; j < 4; j++) {
      const { fill, dot } = figure(p, x + p.int(-24, 24), y + p.int(-19, 19), p.int(4, 11) * 0.1)
      dot('#10234d', 0, 0, 8, 4)
      fill('#10234d', [
        [-6, 0],
        [-12, -4],
        [-11, 4],
      ])
    }
  }
  p.write('rim-deep')
}

export function rims() {
  for (const band of Object.keys(skyTones) as SkyBand[]) {
    const p = new Brush(512, 480, 258 + skyTones[band])
    const color = '#' + skyTones[band].toString(16)
    p.band('#151240', color, 0, 434)
    p.rect(color, 0, 434, 512, 46)
    if (band === 'furnace' || band === 'vault') ceiling(p, band === 'furnace')
    else celestial(p, band)
    p.rect(color, 0, 473, 512, 7)
    p.write('rim-' + band)
  }
  bed()
}
