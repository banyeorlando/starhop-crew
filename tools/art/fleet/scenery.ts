import { Brush, ink, ivory } from '../bay/paint.ts'
import { seascape, cape, lighthouse, boat, bunting, cottage, cloud, seabird, rotor } from '../bay/coast.ts'
import { clockface, corsair, flag, halo, strut, turret, zeppelin } from './landmarks.ts'
import { sites } from '../../../src/game/harbor.ts'
import { kinds } from '../../../src/game/infinite/route.ts'
import { writeFileSync } from 'node:fs'

export function save(p: Brush, name: string) {
  writeFileSync(
    new URL('../../../public/assets/original/fleet/' + name + '.png', import.meta.url),
    p.canvas.toBuffer('image/png'),
  )
}

function starSea(p: Brush) {
  for (let i = 0; i < 75; i++) {
    const x = p.int(0, 320),
      y = p.int(0, 137)
    if (i % 6 === 0) p.glint(x, y, ivory, p.int(1, 2))
    else p.rect('#fff8b4', x, y)
  }
}
function banner() {
  for (const [n, k] of kinds.entries()) {
    const p = new Brush(320, 172, 855 + n)
    if (k === 'rogue') {
      seascape(p, 'cliff', 138, 68, 59)
      cloud(p, 300, 110, 108, 'cliff')
      cape(p, 36, 120, 110, 170)
      lighthouse(p, 21, 121, 0.65)
      boat(p, 221, 154, 0.39)
      for (let i = 0; i < 9; i++) seabird(p, 32 + i * 12, 92 + Math.round(Math.sin(i * 0.8) * 6), 0.5)
      starSea(p)
      zeppelin(p, 184, 68, 1.16)
      p.glint(208, 30, ivory, 4)
    } else if (k === 'daily') {
      seascape(p, 'port', 125, 212, 62)
      cape(p, 74, 122, 148, 160)
      lighthouse(p, 72, 125, 0.97)
      cottage(p, 32, 129, 0.95, true)
      cottage(p, 114, 124, 0.87)
      bunting(p, [23, 83], [131, 81], 13, 20)
      for (let i = 0; i < 7; i++) seabird(p, 104 + i * 15, 40 + Math.round(Math.sin(i * 0.7) * 8), 0.68)
      boat(p, 173, 135, 0.58)
      boat(p, 248, 160, 1.32)
      p.glow(72, 42, 26, '#ffde6f')
      p.glint(72, 42, ivory, 5)
    } else if (k === 'weekly') {
      seascape(p, 'storm', 140, 258, 37)
      starSea(p)
      p.glow(151, 78, 106, '#dc86ff')
      for (const r of [65, 57, 47]) p.oval(r === 65 ? '#ffdf75' : r === 57 ? '#683785' : '#181c55', 151, 78, r)
      p.oval('#242159', 151, 78, 63)
      p.oval('#dd739c', 151, 78, 52)
      p.oval('#593da7', 151, 78, 50)
      for (let r = 46; r > 10; r -= 4) p.oval('#121c5336', 151, 78, r)
      for (let i = 0; i < 100; i++) {
        const a = i * 4.11,
          r = Math.sqrt(p.random()) * 46
        p.rect('#faf8d498', 151 + Math.cos(a) * r, 78 + Math.sin(a) * r)
      }
      halo(p, 151, 78, 60, '#fed67b', 0.27)
      halo(p, 151, 78, 45, '#82dcff', 0)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const r = i % 2 ? 23 : 38
        p.polygon(i % 2 ? '#ffb648' : '#fff2af', [
          [151 + Math.cos(a) * r, 78 + Math.sin(a) * r],
          [151 + Math.cos(a + 1.4) * 7, 78 + Math.sin(a + 1.4) * 7],
          [151 + Math.cos(a - 1.4) * 7, 78 + Math.sin(a - 1.4) * 7],
        ])
      }
      p.oval(ink, 151, 78, 12)
      p.oval('#72daff', 151, 78, 10)
      p.glow(151, 78, 19, '#89f8ff')
      p.glint(151, 78, ivory, 6)
      p.glint(191, 33, ivory, 4)
      for (let i = 0; i < 3; i++) boat(p, 48 + i * 33, 145 + i * 9, 0.36 + i * 0.16)
    } else if (k === 'tower') {
      seascape(p, 'mist', 157, 104, 66)
      for (const [x, y, s] of [
        [18, 170, 0.63],
        [288, 157, 0.84],
        [62, 177, 0.86],
        [227, 186, 1.07],
      ])
        turret(p, x, y, s)
      cloud(p, 16, 154, 128, 'mist')
      cloud(p, 249, 156, 158, 'mist')
      for (const [a, b, c, d] of [
        [22, 111, 83, 129],
        [70, 110, 160, 72],
        [187, 116, 277, 73],
      ]) {
        strut(p, a, b, c, d, 5)
        for (let i = 0; i <= 10; i++) {
          const x = a + ((c - a) * i) / 10,
            y = b + ((d - b) * i) / 10
          p.line(ink, x, y, x, y - 7)
        }
        p.line(ink, a, b - 7, c, d - 7)
      }
      turret(p, 162, 191, 1.25, false)
      for (const [x, y] of [
        [97, 26],
        [113, 33],
        [92, 48],
      ])
        seabird(p, x, y, 0.8)
      cloud(p, 60, 169, 90, 'mist')
      cloud(p, 325, 153, 131, 'mist')
      p.glint(173, 108, '#fff7b3', 3)
    } else {
      seascape(p, 'tempest', 144, 159, 63)
      for (let j = 0; j < 6; j++) {
        let x = j < 3 ? p.int(0, 95) : p.int(223, 310)
        for (let y = 0; y < 133; y += 15) {
          const x2 = x + p.int(-14, 14)
          p.line('#ff8d9888', x - 1, y, x2 - 1, y + 15, 3)
          p.line('#ffe89c', x, y, x2, y + 15)
          x = x2
        }
      }
      p.glow(160, 85, 105, '#ff6a62')
      corsair(p, 160, 86, 0.94)
      for (let i = 0; i < 110; i++) {
        const x = p.int(0, 319),
          y = p.int(18, 170)
        if (Math.abs(x - 163) < 63) continue
        if (i % 9 === 0) p.glint(x, y, ivory, 1)
        else p.rect('#ffbd62', x, y, 1, p.int(1, 3))
      }
    }
    save(p, k)
  }
}

function harbor() {
  const p = new Brush(576, 184, 302)
  seascape(p, 'port', 109, 343, 39)
  cape(p, 60, 93, 171, 140, true)
  cape(p, 509, 91, 143, 131, true)
  lighthouse(p, 433, 107, 0.7)
  cottage(p, 458, 108, 0.64)
  cottage(p, 164, 110, 0.64, true)
  cottage(p, 139, 108, 0.72)
  for (const [x, y, s] of [
    [158, 32, 0.7],
    [169, 37, 0.6],
    [193, 29, 0.84],
    [273, 49, 1],
    [295, 38, 0.71],
    [386, 22, 0.75],
    [397, 25, 0.5],
    [410, 29, 0.5],
  ])
    seabird(p, x, y, s)
  for (const x of [25, 163, 278, 415, 547]) {
    strut(p, x, 157, x, 70, 5)
    flag(p, x, 71, 0.84)
  }
  for (const x of [25, 163, 278, 415]) {
    bunting(p, [x, 72], [x + 133, 72], 13, 18)
  }
  boat(p, 312, 120, 0.4)
  boardwalk(p)
  save(p, 'haven')

  // The four selectable worksites are drawn separately from this empty quay.
  const shore = new Brush(576, 184, 302)
  seascape(shore, 'port', 109, 343, 39)
  cape(shore, 8, 87, 150, 137, true)
  cape(shore, 568, 83, 148, 135, true)
  for (const x of [118, 144, 158, 411, 428]) seabird(shore, x, (x % 3) * 6 + 26, 0.65)
  shore.rect('#458dc640', 0, 0, 576, 184)
  for (let y = 22; y < 132; y += 2) {
    shore.rect(
      '#71bfd7' +
        Math.floor((125 * (y - 22)) / 110)
          .toString(16)
          .padStart(2, '0'),
      0,
      y,
      576,
      2,
    )
  }
  for (const x of [17, 559]) {
    strut(shore, x, 144, x, 65, 5)
    flag(shore, x, 65, 0.84)
  }
  boardwalk(shore)
  save(shore, 'quay')

  const ship = new Brush(100, 68)
  boat(ship, 46, 66, 1.13)
  flag(ship, 46, 29, 0.62)
  save(ship, 'boat')
}

function boardwalk(p: Brush) {
  for (let i = 0; i < 576; i += 23) {
    if (i % 46 === 0) {
      strut(p, i, 135, i, 174, 6)
      strut(p, i, 164, i + 18, 142, 4)
      p.rect('#27436a', i - 6, 174, 14, 2)
      p.rect('#ace9f2', i - 3, 176, 8, 1)
    }
    p.rect('#37224b', i, 135, 23, 11)
    p.rect('#9b4946', i, 136, 22, 6)
    p.rect('#e77e44', i, 136, 22, 3)
    p.rect('#ffdb7a', i + 2, 135, 20, 2)
    p.rect('#ffb360', i, 142, 22)
    p.rect('#f89440', i + 4, 140, 3)
  }
  for (let i = 0; i < 32; i++) {
    const x = p.int(0, 570),
      y = p.int(155, 184)
    p.rect(i % 3 ? '#435491' : '#76c3de', x, y, p.int(4, 18))
  }
  for (let i = 0; i < 110; i++) {
    const x = i % 2 ? p.int(-5, 44) : p.int(525, 579),
      y = p.int(135, 192) + Math.min(x, 576 - x) * 0.3
    p.oval('#112851', x, y, 9, 7)
    p.oval('#13797c', x, y - 3, 7, 6)
    p.oval('#26ad87', x, y - 6, 4)
    p.rect('#8fe488', x - 1, y - 10, 4)
  }
}

function house(p: Brush, x: number, i: number, lvl: number) {
  const y = 105
  const roof = ['#61d5ff', '#fca862', '#72e993', '#f9b2f5'][i]
  const base = [40, 43, 54, 38][i]
  const big = lvl === 2
  const sign = (x: number, y: number) => {
    p.rect(ink, x - 10, y - 8, 21, 15)
    p.rect('#893654', x - 9, y - 7, 19, 13)
    p.rect(roof, x - 8, y - 6, 17, 11)
    p.rect('#fff8b8', x - 8, y - 6, 17)
    if (!lvl) {
      p.rect(ink, x - 1, y - 4, 3, 7)
      p.rect(ink, x - 4, y - 2, 9, 3)
    } else p.glint(x, y - 1, ivory, 3)
  }
  p.oval('#1c2757aa', x, y, 52, 6)
  if (lvl === 0) {
    strut(p, x - 32, y, x - 32, y - 57)
    strut(p, x + 29, y, x + 29, y - 55)
    strut(p, x - 35, y - 47, x + 33, y - 47)
    strut(p, x - 31, y - 42, x + 27, y - 5)
    strut(p, x - 31, y - 5, x + 27, y - 42)
    strut(p, x - 37, y - 9, x + 35, y - 9, 6)
    flag(p, x - 32, y - 57, 0.85, roof)
    for (let j = 0; j < 3 + i; j++) {
      const u = x - 43 + j * 9
      p.rect(ink, u, y - 6 - j * 2, 17, 7)
      p.rect('#ffa756', u + 1, y - 5 - j * 2, 15, 4)
      p.rect('#bf5552', u + 3, y - 3 - j * 2, 7)
    }
    sign(x, y - 30)
  } else if (i === 0) {
    if (big) turret(p, x - 28, y, 0.62)
    cottage(p, x + 6, y, big ? 1.83 : 1.44, true)
    if (big) {
      const { x: u, y: v } = { x: x + 23, y: y - 56 }
      p.oval(ink, u, v, 17)
      p.oval('#25aec8', u, v, 15)
      p.oval('#94fff0', u - 2, v - 3, 12)
      p.glint(u - 3, v - 5, ivory, 4)
      strut(p, u, v - 15, u + 15, v - 30, 4)
      flag(p, u + 14, v - 29, 0.6)
    }
  } else if (i === 1) {
    cottage(p, x + 10, y, big ? 1.7 : 1.32)
    strut(p, x - 26, y, x - 26, y - (big ? 87 : 61), 7)
    strut(p, x - 26, y - 34, x - 44, y - 54)
    strut(p, x - 51, y - 54, x - 6, y - 54, 5)
    p.line(ink, x - 47, y - 54, x - 47, y - 22)
    p.oval(ink, x - 47, y - 24, 4)
    p.oval('#ffdb56', x - 47, y - 24, 3)
    if (big) {
      flag(p, x - 26, y - 86, 0.84)
      clockface(p, x + 13, y - 46, 0.64)
    }
  } else if (i === 2) {
    if (big) cottage(p, x - 25, y, 1.16, true)
    p.polygon(ink, [
      [x - 19, y],
      [x - 8, y - 68],
      [x + 8, y - 68],
      [x + 18, y],
    ])
    p.polygon('#fe9160', [
      [x - 16, y - 2],
      [x - 6, y - 66],
      [x + 6, y - 66],
      [x + 15, y - 2],
    ])
    p.polygon('#ffe8ac', [
      [x - 5, y - 2],
      [x - 2, y - 64],
      [x + 6, y - 64],
      [x + 15, y - 2],
    ])
    p.rect(ink, x - 4, y - 14, 9, 14)
    p.rect('#753654', x - 3, y - 12, 7, 12)
    rotor(p, x, y - (big ? 61 : 52), big ? 0.95 : 0.67, big ? 0.48 : 0.27)
    if (big) flag(p, x + 30, y - 28, 1, roof)
  } else {
    if (big) cottage(p, x + 21, y, 1.16)
    turret(p, x - 6, y, big ? 0.71 : 0.55, false)
    if (big) turret(p, x - 30, y, 0.45)
  }
  if (lvl > 0 && i !== 1) {
    strut(p, x + base - 4, y - 16, x + base - 4, y)
    sign(x + base - 4, y - 19)
  }
  for (let i = 0; i < 3; i++) {
    const u = x + 20 + i * 6
    p.rect(ink, u, y - 9 + i, 13, 10)
    p.rect(i % 2 ? '#a94c50' : '#e98647', u + 1, y - 8 + i, 11, 8)
    p.rect('#ffcf6b', u + 2, y - 8 + i, 9, 1)
    p.rect(ink, u + 5, y - 8 + i, 2, 8)
  }
}

export function scenery() {
  banner()
  harbor()
  const p = new Brush(120 * sites.length * 3, 112)
  for (let i = 0; i < sites.length; i++) for (let j = 0; j < 3; j++) house(p, 60 + (i * 3 + j) * 120, i, j)
  save(p, 'sites')
}
