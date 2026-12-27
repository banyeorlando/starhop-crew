import { boat, bunting, cape, cottage, lighthouse, seabird, seascape } from './coast.ts'
import { Brush, figure, foam, ivory } from './paint.ts'
import { leviathan } from './whale.ts'

function spray(p: Brush, x: number, y: number, s: number, a: number) {
  const { fill, pos } = figure(p, x, y, s, a)
  for (let i = 0; i < 55; i++) {
    const [u, v] = pos(p.int(-32, 32), p.int(-43, -9))
    p.oval(i % 2 ? foam : '#77e5ec', u, v, i % 4 ? 1 : 2)
    if (i % 12 === 0) p.glint(u, v, ivory)
  }
  fill('#1ac0e2', [
    [-39, 0],
    [-24, -9, -18, -12, -22, -21],
    [-13, -15, -10, -14, -10, -11],
    [-10, -25, -27, -31, -27, -36],
    [7, -31, -3, -9, 17, -11],
    [22, -17],
    [20, -4, 27, -2, 42, 0],
  ])
  fill(foam, [
    [-43, 0],
    [-17, -9, -29, -16, -28, -26],
    [-18, -23, -15, -17, -15, -13],
    [-16, -26, -27, -31, -32, -38],
    [-5, -34, -14, -9, 1, -6],
    [11, -2],
    [9, -17],
    [21, -3],
    [34, 0],
  ])
  fill('#93ebef', [
    [-12, 0],
    [-5, -6, -18, -27, -26, -33],
    [-10, -29, -9, -2, 6, -5],
    [2, 0],
  ])
}

function crest(p: Brush, x: number, y: number) {
  for (let i = 0; i < 80; i++) {
    const u = x + p.int(-75, 75),
      v = y + p.int(-5, 4)
    p.rect(i % 3 === 0 ? '#4be5eb' : foam, u, v, p.int(3, 13))
    if (i % 5 === 0) p.oval(foam, u, v - 5, p.int(1, 3), p.int(1, 2))
  }
}

export function poster() {
  const p = new Brush(480, 210, 776)
  seascape(p, 'port', 145, 282, 65)
  cape(p, 454, 128, 80, 152, true)
  cape(p, 248, 125, 75, 166, true)
  cape(p, 57, 139, 147, 175)
  lighthouse(p, 73, 137, 1.04)
  cottage(p, 22, 141, 1.25, true)
  cottage(p, 111, 148, 0.93)
  p.glow(73, 47, 24, '#ffd56b')
  p.glint(73, 47, '#fffecc', 4)
  boat(p, 185, 168, 1.19)
  boat(p, 274, 150, 0.45)
  for (const [x, y, s] of [
    [128, 40, 1],
    [144, 35, 0.65],
    [160, 38, 0.45],
    [137, 48, 0.6],
    [213, 97, 0.65],
    [200, 90, 0.4],
    [392, 32, 0.5],
    [401, 23, 0.65],
  ])
    seabird(p, x, y, s)
  spray(p, 409, 156, 1.16, 0.2)
  for (let i = 0; i < 115; i++) {
    const x = p.int(218, 466)
    const y = Math.floor(
      172 - (70 + Math.sin((x - 284) / 61) * 30) * Math.sin(((x - 218) / 248) * Math.PI) + p.int(-3, 26),
    )
    p.rect(i % 3 ? '#adfdff' : foam, x, y, p.int(1, 2), p.int(1, 4))
  }
  leviathan(p, 238, -8, 0, 1.92, 0.31)
  spray(p, 431, 160, 0.85, -0.23)
  for (const x of [385, 431]) crest(p, x, 162)
  for (let i = 0; i < 120; i++) {
    const x = p.int(254, 414)
    const y = p.int(53, 132) + (x - 254) * 0.28
    if (i % 6 === 0) p.glint(x, y, ivory, p.int(1, 3))
    else p.rect('#ccfffbcd', x, y, p.int(1, 2), p.int(1, 2))
  }
  // Foreground fishing pier, flags, mooring lines and spray.
  for (const [x, y] of [
    [-8, 94],
    [58, 160],
    [149, 147],
  ]) {
    p.rect('#251d42', x, y, 7, 210 - y)
    p.rect('#95475a', x + 1, y + 1, 4, 210 - y)
    p.rect('#fe9140', x + 4, y + 1, 1, 210 - y)
    for (let i = 0; i < 3; i++) p.rect(i % 2 ? '#fdc851' : '#713447', x - 1, y + 2 + i * 2, 9, 2)
    p.rect('#55305b', x - 1, y + 16, 9, 3)
  }
  for (let i = 0; i < 11; i++) {
    const x = i * 16 - 11
    p.rect('#2d2253', x, 183, 16, 12)
    p.rect('#863858', x, 184, 15, 8)
    p.rect('#ea6c3f', x + 1, 184, 14, 5)
    p.rect('#ffd473', x + 1, 183, 13, 2)
    p.rect('#bd5150', x + 3, 186, 6)
  }
  bunting(p, [-12, 104], [151, 154], 15, 25)
  bunting(p, [151, 154], [206, 192], 9, 18)
  for (let j = 0; j < 84; j++) {
    const x = j < 38 ? p.int(-5, 67) : p.int(398, 488),
      y = 210 - Math.max(0, (Math.abs(x - 240) - 160) * 0.44) + p.int(-4, 10)
    p.oval('#1b2b58', x, y + 12, 10, 17)
    p.oval('#112e5c', x, y, 8, 7)
    p.oval('#096388', x, y - 2, 7, 5)
    p.oval('#0ba391', x - 2, y - 3, 4, 4)
    p.rect('#62df96', x - 1, y - 7, 4)
    if (j % 7 === 0) p.glint(x, y - 7, '#ffbe55', 1)
  }
  p.write('embark')
}
