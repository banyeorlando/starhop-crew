import { asset } from '../art/resources.ts'
import { heroes, type Hero } from '../game/heroes.ts'
import { info, numberInMode } from '../game/levels.ts'
import { clock } from '../game/profile.ts'
import type { Run } from '../game/run.ts'
import { modal } from './dialog.ts'
import { icon } from './icons.ts'

export function cardStats(run: Run, index: number, hero: Hero) {
  const { level } = run
  const n = numberInMode(index)
  return {
    stage: level.name,
    series: info[level.mode].name + ' ' + n,
    time: clock(run.elapsed, true),
    fruit: run.collected.size + '/' + level.fruitSpots.length,
    health: run.hearts === run.maxHearts ? '全程无伤' : '受伤 ' + (run.maxHearts - run.hearts) + ' 次',
    crown: !!run.limit,
    stars: run.stars,
    hero,
    theme: level.theme,
    pickup: level.fruit,
    filename: 'STARHOP-' + level.mode + '-' + n + (run.limit ? '-crown' : '') + '.png',
  }
}
type Stats = ReturnType<typeof cardStats>

export function cardAssets(s: Stats) {
  return {
    valley: 'scenery/valley-' + s.theme + '.png',
    terrain: 'art/terrain.png',
    hero: 'art/hero/' + s.hero + '/jump.png',
    portrait: 'art/hero/' + s.hero + '/idle.png',
    fruit: 'art/fruit/' + s.pickup + '.png',
    trophy: 'art/trophy.png',
    title: 'scenery/title.png',
    star: 'objects/emblem.png',
    scan: 'objects/scan.png',
  }
}
export type CardArt = Record<keyof ReturnType<typeof cardAssets>, CanvasImageSource>
const font = '"Fusion Pixel 12px Proportional SC", monospace'

// Draw at three output pixels per design pixel, including the QR quiet zone.
export function drawCard(c: CanvasRenderingContext2D, s: Stats, a: CardArt) {
  c.save()
  c.scale(3, 3)
  c.imageSmoothingEnabled = false
  const ink = '#111933',
    gold = '#ffdd54',
    paper = '#fffde7',
    blue = '#20345e'
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const panel = (color: string, x: number, y: number, w: number, h: number, cut = 4) => {
    rect(color, x + cut, y, w - 2 * cut, h)
    rect(color, x, y + cut, w, h - 2 * cut)
  }
  const label = (
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    limit: number,
    align: CanvasTextAlign = 'center',
  ) => {
    c.font = size + 'px ' + font
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = ink
    c.fillText(text, x, y + 2, limit)
    c.fillStyle = color
    c.fillText(text, x, y, limit)
  }
  const stamp = (rows: string[], x: number, y: number, scale: number) => {
    const colors: Record<string, string> = { o: ink, r: '#ff527b', y: gold, w: paper, b: '#e58128' }
    for (const [j, row] of rows.entries())
      for (let i = 0; i < row.length; i++)
        if (colors[row[i]]) rect(colors[row[i]], x + i * scale, y + j * scale, scale, scale)
  }
  const frame = s.crown ? gold : '#80bcf3'
  rect(ink, 0, 0, 360, 450)
  panel(frame, 6, 6, 348, 438, 7)
  panel(blue, 9, 9, 342, 432, 5)
  for (let i = 0; i < 3; i++) c.drawImage(a.valley, 175, 270 * i, 448, 260, 14, 14, 332, 193)
  const row = [0, 4, 8, 4, 8, 0, 0, 8][s.theme]
  c.save()
  c.beginPath()
  c.rect(14, 14, 332, 195)
  c.clip()
  for (let i = 0; i < 11; i++) c.drawImage(a.terrain, 112, 16 * row, 16, 16, 4 + i * 32, 191, 32, 32)
  c.restore()
  for (const [x, y] of [
    [50, 53],
    [47, 125],
    [145, 122],
    [209, 101],
    [293, 86],
    [315, 154],
    [170, 153],
  ]) {
    rect(paper, x - 4, y, 10, 2)
    rect(paper, x, y - 4, 2, 10)
    rect(gold, x, y, 2, 2)
  }
  c.drawImage(a.title, 98, 19, 164, 78)
  c.drawImage(a.hero, 0, 0, 32, 32, 57, 99, 88, 88)
  c.drawImage(a.trophy, 0, 0, 64, 64, 184, 79, 112, 112)
  rect(ink, 14, 207, 332, 4)
  panel(ink, 107, 196, 146, 31, 7)
  for (let i = 0; i < 3; i++) {
    const span = i === 1 ? 55 : 42
    c.globalAlpha = i < s.stars ? 1 : 0.23
    c.drawImage(a.star, 180 + (i - 1) * 45 - span / 2, 209 - span / 2, span, span)
  }
  c.globalAlpha = 1
  const crown = [
    '......y......',
    'y....ywy....y',
    'yy..yyyyy..yy',
    'yyyyyyyyyyyyy',
    '.yyyyyryyyyy.',
    '.bbbbbbbbbbb.',
    '.yyyyyyyyyyy.',
  ]
  for (const x of [41, 293]) {
    if (s.crown) stamp(crown, x, 238, 2)
    else rect('#5b80b2', x, 244, 26, 2)
  }
  label(s.series + ' · ' + (s.crown ? '星冠到手' : '关卡完成'), 180, 245, 15, gold, 208)
  label(s.stage, 180, 273, 26, paper, 290)
  label(s.time, 180, 308, 36, '#88f7da', 300)
  c.drawImage(a.fruit, 0, 0, 32, 32, 56, 316, 44, 44)
  label(s.fruit, 98, 339, 17, paper, 72, 'left')
  rect('#5774a3', 174, 330, 2, 16)
  stamp(
    ['.rrr..rrr.', 'rwrrrrrrrr', 'rrrrrrrrrr', '.rrrrrrrr.', '..rrrrrr..', '...rrrr...', '....rr....'],
    195,
    331,
    2,
  )
  label(s.health, 222, 339, 17, paper, 104, 'left')
  for (let x = 24; x < 334; x += 10) rect('#5675a0', x, 355, 6, 2)
  panel(ink, 24, 372, 52, 52)
  panel('#516eb0', 27, 375, 46, 46)
  c.drawImage(a.portrait, 0, 0, 32, 32, 26, 372, 48, 48)
  label(heroes[s.hero], 88, 385, 21, paper, 160, 'left')
  label('星跃小队 · 扫码开玩', 88, 411, 15, '#bddffd', 165, 'left')
  c.drawImage(a.scan, 267, 364, 205 / 3, 205 / 3)
  c.restore()
}

type ShareAPI = Partial<Pick<Navigator, 'canShare' | 'share'>>
export function prepareShare(blob: Blob, name: string, api: ShareAPI) {
  if (!api.share || typeof File === 'undefined') return
  try {
    const file = new File([blob], name, { type: 'image/png' })
    const data = { files: [file] }
    if (api.canShare && !api.canShare(data)) return
    return async () => {
      try {
        await api.share!(data)
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError'))
          return '系统分享不可用，可保存图片后分享'
      }
      return ''
    }
  } catch {
    return
  }
}

export function scoreDialog(s: Stats) {
  const escape = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const description = [
    s.series,
    s.stage,
    heroes[s.hero],
    s.time,
    s.stars + ' 星',
    s.crown ? '星冠到手' : '',
    '水果 ' + s.fruit,
    s.health,
  ]
    .filter(Boolean)
    .join(' · ')
  return modal(
    '成绩分享卡',
    `
    <figure aria-busy="true"><img hidden alt="${escape(description)}"></figure>
    <div class="card-actions">
      <button hidden class="button primary" data-card-share>${icon('share')}分享图片</button>
      <a hidden class="button" download="${escape(s.filename)}">${icon('share')}保存图片</a>
      <p role="status">正在生成成绩卡…</p>
    </div>`,
    'close-card',
    'score-card',
  )
}

async function exportImage(s: Stats, signal: AbortSignal) {
  const images = await Promise.all(
    Object.entries(cardAssets(s)).map(async ([key, name]) => {
      const image = new Image()
      const cancel = () => image.removeAttribute('src')
      signal.addEventListener('abort', cancel, { once: true })
      try {
        image.src = asset(name)
        await image.decode()
      } finally {
        signal.removeEventListener('abort', cancel)
      }
      return [key, image] as const
    }),
  )
  await document.fonts
    ?.load('18px ' + font, s.series + s.stage + heroes[s.hero] + '星跃小队' + s.time)
    .catch(() => {})
  if (signal.aborted) return
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  try {
    const c = canvas.getContext('2d', { alpha: false })
    if (!c) throw Error('无法绘制')
    drawCard(c, s, Object.fromEntries(images) as CardArt)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/png'),
    )
  } finally {
    canvas.width = canvas.height = 1
  }
}

export function scoreCard(ui: HTMLElement, run: Run, index: number, hero: Hero) {
  const data = cardStats(run, index, hero)
  ui.innerHTML = scoreDialog(data)
  const card = ui.querySelector<HTMLElement>('.score-card')!
  const veil = card.parentElement!
  const status = card.querySelector('p')!
  const share = card.querySelector<HTMLButtonElement>('[data-card-share]')!
  const save = card.querySelector('a')!
  const img = card.querySelector('img')!
  const local = new AbortController()
  const signal = local.signal
  let url = ''
  card.querySelector<HTMLButtonElement>('.dialog-close')?.focus({ preventScroll: true })
  const cleanup = () => {
    local.abort()
    if (url) URL.revokeObjectURL(url)
    veil.remove()
  }
  const hint = matchMedia('(any-pointer: coarse)').matches ? '也可长按图片保存' : '1080 × 1350 · PNG'
  save.addEventListener('click', (e) => e.stopPropagation(), { signal })
  void exportImage(data, signal)
    .then((blob) => {
      if (signal.aborted || !blob) return
      url = URL.createObjectURL(blob)
      save.href = img.src = url
      img.hidden = save.hidden = false
      const send = prepareShare(blob, data.filename, navigator)
      if (send) {
        share.hidden = false
        share.addEventListener(
          'click',
          async (e) => {
            e.stopPropagation()
            share.disabled = true
            const message = await send()
            if (signal.aborted) return
            share.disabled = false
            status.textContent = message || hint
          },
          { signal },
        )
      } else save.classList.add('primary')
      status.textContent = hint
    })
    .catch(() => {
      if (!signal.aborted) status.textContent = '生成失败，请关闭后重试'
    })
    .finally(() => card.querySelector('figure')!.setAttribute('aria-busy', 'false'))
  return cleanup
}
