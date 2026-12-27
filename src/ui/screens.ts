import { levelPreview, filters, matchesFilter, resultDelta, type LevelFilter } from './handheld.ts'
import { moveHelp } from './options.ts'
import type { Settings } from '../game/devices.ts'
import type { QuickLink } from '../game/continue.ts'
import { overviewButton, touchControls } from './touch.ts'
import { asset, portable } from '../art/resources.ts'
import { heroes } from '../game/heroes.ts'
import {
  info,
  levels,
  modeNames,
  modes,
  next,
  numberInMode,
  byMode,
  chapters,
  chapter,
  chapterRanks,
  onPage,
  timeLimit,
  type Mode,
} from '../game/levels.ts'
import type { Run } from '../game/run.ts'
import { type Profile, clock, earned, resume, totals, TRAIL_STARS } from '../game/profile.ts'
import { icon } from './icons.ts'
import { button, modal, square, pauseSettings } from './dialog.ts'
export { button, square } from './dialog.ts'

export type Screen =
  | 'sync'
  | 'home'
  | 'heroes'
  | 'honors'
  | 'help'
  | 'modes'
  | 'levels'
  | 'preview'
  | 'play'
  | 'demo'
  | 'pause'
  | 'lost'
  | 'finished'
  | 'practice-end'
export interface Model {
  profile: Profile
  index: number
  run?: Run
  fullscreen: boolean
  southpaw?: boolean
  movement?: Settings['movement']
  temporary?: boolean
  quick?: QuickLink
  safePoint?: boolean
  previousBest?: number
  autoNext?: boolean
  filter?: LevelFilter
  reward?: Mode
  cinema?: { last: boolean; best: boolean; racing: boolean; saved: boolean }
  exercise?: boolean
  review?: { label: string; paused: boolean; speed: number; frame: number; length: number }
}

function stars(value: number) {
  return `<div class="stars" aria-label="${value} 颗星">${[1, 2, 3]
    .map((n) => `<span class="${value >= n ? 'won' : ''}">${icon('star')}</span>`)
    .join('')}</div>`
}

export function tools(muted: boolean, fullscreen: boolean, playing: boolean, home = false) {
  return (
    (home ? square('options', '游戏设置', 'gear') : '') +
    square('sound', muted ? '开启声音' : '静音', muted ? 'muted' : 'sound') +
    (typeof document === 'undefined' || document.fullscreenEnabled
      ? square('full', fullscreen ? '退出全屏' : '全屏', fullscreen ? 'shrink' : 'full')
      : '') +
    (playing ? square('pause', '暂停', 'pause') : '')
  )
}

export function heartRow(hearts: number, max = 3) {
  return Array.from(
    { length: max },
    (_, n) => `<span class="${hearts > n ? 'alive' : ''}">${icon('heart')}</span>`,
  ).join('')
}

function home({ profile, quick, safePoint }: Model) {
  const { stars: sum, crowns, cleared } = totals(profile)
  const i = resume(profile)
  const continued = cleared || profile.bookmarks[profile.active]
  const text =
    quick?.label ??
    (continued
      ? (safePoint ? '恢复 · ' : '继续 · ') + modeNames[profile.active] + ' ' + numberInMode(i)
      : '快速开始')
  const symbol = quick
    ? ({ port: 'harbor', bay: 'anchor', trial: 'swap', sea: 'infinity' } as const)[quick.destination]
    : profile.trial
      ? 'crown'
      : 'play'
  return `<div class="wardrobe">${square('heroes', '选择角色', 'shirt')}
    <button class="collection" aria-label="小队荣誉" data-action="honors">${icon('star')}${sum}${icon('crown')}${crowns}</button></div>
    <div class="home">
      <h1><img src="${asset('scenery/title.png')}" alt="STARHOP CREW"><i></i><i></i><i></i><i></i></h1>
      <div class="launchpad">
      ${button('modes', '经典模式', 'levels', 'primary')}
      ${button('infinite', '无限冒险', 'infinity', 'ocean')}
      ${button('expedition', '群岛远征', 'anchor', 'secondary')}
      ${button('harbor', '晨星港', 'harbor', 'secondary')}
      </div>
      <button class="quick-play" data-action="start">${icon(symbol)}${text}</button>
    </div>
    <button class="phone-link" data-action="phone">${icon('phone')}手机畅玩</button>
    <button class="how" data-action="help">${icon('gamepad')}操作说明</button>
    <a class="workshop-link" href="${portable ? 'STARHOP-WORKSHOP.html' : 'workshop.html'}" target="_blank" rel="noopener">${icon('workshop')}关卡工坊</a>`
}

function wardrobe(profile: Profile) {
  const cards = Object.entries(heroes)
    .map(
      ([id, name]) =>
        `<button class="hero-card" data-action="hero-${id}" aria-pressed="${id === profile.hero}">
      <i style="background-image:url('${asset('art/hero/' + id + '/idle.png')}')"></i>${name}
    </button>`,
    )
    .join('')
  return modal(
    '选择角色',
    '<div class="heroes">' +
      cards +
      '</div>' +
      '<button class="text-button" data-action="honors">装扮尾迹 ' +
      icon('right') +
      '</button>',
    'home',
  )
}

function poster(i: number) {
  return `<i class="poster" style="background-image:url('${asset('scenery/modes.png')}');background-position:0 ${(i * 100) / 7}%"></i>`
}

export function modeHint(mode: Mode) {
  return byMode[mode].length + ' 关 · ' + info[mode].intro
}

function modeList(profile: Profile) {
  const cards = modes
    .map((mode, i) => {
      const stats = totals(profile, mode)
      return `<button class="mode-card" data-action="mode-${mode}" aria-label="${info[mode].name}"
       style="--mode-color:${info[mode].color}" data-mode="${mode}" title="${info[mode].intro}">
       ${poster(i)}
       <span class="card-body"><strong>${info[mode].name}</strong>
       <span class="card-score">${icon('star')}${stats.stars}/${stats.count * 3} ${icon('crown')}${stats.crowns}</span></span>
    </button>`
    })
    .join('')
  return modal(
    '选择模式',
    `<div class="mode-grid">${cards}
     <button class="mode-card trophy-card" data-action="honors" aria-label="小队荣誉" data-mode="honors">
       ${poster(7)}<span class="card-body"><strong>小队荣誉</strong>
       <span class="card-score">尾迹　${modes.filter((m) => earned(profile, m)).length} / 7</span></span>
     </button></div>
     <p id="mode-hint" class="muted">${modeHint(profile.active)}</p>`,
    'home',
    'mode-dialog',
  )
}

function honors(profile: Profile) {
  const stats = totals(profile)
  const rows = modes
    .map((mode, i) => {
      const collectible = earned(profile, mode)
      const points = totals(profile, mode)
      return `<button class="medal" data-action="dust-${mode}" ${collectible ? '' : 'disabled'} aria-pressed="${profile.dust === mode}"
        style="--trail:${info[mode].color}">
      ${poster(i)}<span>${info[mode].name}<small>通过 ${points.cleared}/${points.count}</small></span>
      <span class="tally">${icon('star')}${points.stars} ${icon('crown')}${points.crowns}</span>
      <span class="award">${collectible ? icon('star') : icon('lock')}${info[mode].trail}</span>
      <small>${!collectible ? points.stars + '/' + TRAIL_STARS : profile.dust === mode ? '卸下' : '装备'}</small>
    </button>`
    })
    .join('')
  return modal(
    '小队荣誉',
    `<div class="career">通关 ${stats.cleared}/${levels.length}
    ${icon('star')}${stats.stars}/${levels.length * 3} ${icon('crown')}${stats.crowns}/${levels.length}</div>
    <div class="medals">${rows}</div><p class="muted">每种模式攒够 ${TRAIL_STARS} 颗星，可装备专属尾迹</p>`,
    'home',
    'honors-dialog',
  )
}

export function levelHint(profile: Profile, i: number) {
  const rec = profile.records[i]
  const best = profile.trial ? rec.crown : rec.time
  return (
    levels[i].name +
    ' · ' +
    (best ? '最佳 ' + clock(best, true) : profile.trial ? '限时 ' + timeLimit(i) + ' 秒' : levels[i].tip)
  )
}

function levelList(profile: Profile, index: number, filter: LevelFilter = 'all') {
  const mode = levels[index].mode
  const page = chapter(index)
  const line = onPage(index, page)
  const saved = resume(profile, mode)
  const visible = line.filter((i) => matchesFilter(profile, i, filter))
  const current = visible.includes(saved) ? saved : visible.includes(index) ? index : visible[0]
  const score = totals(profile, mode)
  const tabs = chapters
    .map((title, i) => {
      const group = onPage(index, i)
      if (!group.length) return ''
      const label = numberInMode(group[0]) + '–' + numberInMode(group.at(-1)!)
      const count = group.filter((n) => matchesFilter(profile, n, filter)).length
      return `<button data-action="chapter-${i}" aria-pressed="${i === page}">${title} <span>${filter === 'all' ? label : count + ' 关'}</span></button>`
    })
    .join('')
  const grid = chapterRanks[page]
    .map((label, idx) => {
      const tiles = line
        .slice(idx * 3, idx * 3 + 3)
        .filter((i) => visible.includes(i))
        .map((i) => {
          const rec = profile.records[i]
          const badge = rec.crown ? `<span class="crowned">${icon('crown')}</span>` : ''
          const meta = profile.trial
            ? '<span class="limit">' + icon('clock') + timeLimit(i) + ' 秒</span>'
            : stars(rec.stars)
          return `<button class="choice ${current === i ? 'current' : ''}" data-action="level-${i}" data-index="${i}" title="${levelHint(profile, i)}" aria-label="${numberInMode(i)} ${levels[i].name}">
        <span class="tile-title"><b>${numberInMode(i)}</b>${levels[i].name}</span>${meta}${badge}
      </button>`
        })
        .join('')
      if (!tiles) return ''
      return `<div class="chapter tier-${idx}"><div class="tier"><i>${'◆'.repeat(idx + 1)}</i>${label}</div>${tiles}</div>`
    })
    .join('')
  return modal(
    info[mode].name,
    `<div class="levelbar">
    <div class="trial-toggle" role="group" aria-label="挑战规则">
      <button data-action="normal" aria-pressed="${!profile.trial}">普通</button>
      <button data-action="trial" aria-pressed="${profile.trial}">${icon('crown')}星冠挑战</button>
    </div><span class="tally">${icon('star')} ${score.stars} / ${score.count * 3}　${icon('crown')} ${score.crowns} / ${score.count}</span></div>
    <p class="brief">${profile.trial ? '一颗心 · 必须在限时内收齐水果并抵达终点' : info[mode].intro}</p>
    <div class="level-switch"><div class="chapter-tabs" role="group" aria-label="选择篇章">${tabs}</div>
    <div class="level-filters" role="group" aria-label="筛选关卡">${Object.entries(filters)
      .map(
        ([key, name]) => `<button data-action="filter-${key}" aria-pressed="${filter === key}">${name}</button>`,
      )
      .join('')}</div>
    </div><div class="choices">${grid || '<p class="no-levels">本章没有符合条件的关卡</p>'}</div>
    <div class="level-footer" id="level-hint">${visible.length ? levelHint(profile, current) : '换个篇章或筛选条件试试'}</div>
    <p class="swipe-note">左右滑动换章　长按关卡预览</p>`,
    'modes',
    'levels-dialog',
  )
}

export function mission(r: Run): [string, number] {
  const l = r.level
  const total = l.tokens.length
  const activated = r.activated.size
  if (r.limit && r.objectiveComplete && !r.exitOpen && l.mode !== 'trail' && (l.mode !== 'tower' || total))
    return ['收齐水果', r.collected.size / l.fruitSpots.length]
  if (r.exitOpen && l.mode !== 'trail' && (l.mode !== 'tower' || total)) return ['进入星门', 1]
  if (l.rules?.mission) return l.rules.mission(r)
  switch (l.mode) {
    case 'trail':
      return ['', r.x / (l.goal.x - 20)]
    case 'keys':
      return ['钥匙 ' + activated + '/' + total, activated / total]
    case 'runes':
      return ['符文 ' + (activated + 1) + ' 号', activated / total]
    case 'tower':
      return [total ? '钥匙 ' + activated + '/' + total : '登上塔顶', (l.start.y - r.y) / (l.start.y - l.goal.y)]
    case 'arena': {
      const cleared = r.enemies.filter((e) => !e.hp).length
      return ['清场 ' + cleared + '/' + r.enemies.length, cleared / r.enemies.length]
    }
    case 'survive':
      return ['生存 ' + Math.ceil(l.duration - r.clockTime) + ' 秒', r.elapsed / l.duration]
    case 'boss': {
      const boss = r.enemies[0]
      const hint = boss.guarded ? '护盾' : boss.stunnedUntil > r.elapsed ? '受击' : '快踩'
      return [hint + ' ' + boss.hp + '/3', boss.hp / 3]
    }
  }
}

function help(southpaw = false, movement: Settings['movement'] = 'buttons') {
  return modal(
    '操作说明',
    `<div class="guide">
    <p class="touch-help">${southpaw ? '右侧移动，左侧跳跃' : '左侧移动，右侧跳跃'}</p>
    <p class="touch-help">${moveHelp[movement]}，建议横屏</p>
    <p class="key-help"><kbd>A</kbd><kbd>D</kbd> 或 <kbd>←</kbd><kbd>→</kbd><span>左右移动</span></p>
    <p class="key-help"><kbd>空格</kbd> 或 <kbd>W</kbd><span>跳跃</span></p>
    <p>空中再跳一次<span>二段跳</span></p>
    <p class="touch-help">点 ↑ 跳跃，点 ↓ 下穿浮台</p>
    <p class="key-help"><kbd>S</kbd> 或 <kbd>↓</kbd><span>下穿浮台</span></p>
    <p class="key-help"><kbd>Esc</kbd> 暂停　<kbd>R</kbd><span>重新挑战</span></p>
    <p class="key-help"><kbd>Q</kbd> 换人　<kbd>X</kbd> 技能<span><kbd>C</kbd> 回声　<kbd>E</kbd> 互动</span></p>
    <p class="hint">远征可在航行手册查看技能和回声用法。经典关从上方踩怪，站上终点平台靠近奖杯或星门。暂停后可看示范，随时接管练习。</p>
    </div>${button('modes', '选择模式', 'levels', 'primary')}`,
    'home',
  )
}

function hud(run: Run, index: number, demo = false, model?: Model) {
  const title = modeNames[run.level.mode] + ' ' + numberInMode(index)
  const review = model?.review
  return `<div class="hud">
      <div class="lives" id="hearts">${heartRow(run.hearts, run.maxHearts)}</div>
      <div class="count"><i style="background-image:url('${asset('art/fruit/' + run.level.fruit + '.png')}')"></i>
      <span id="fruit-count">${run.collected.size}</span><small> / ${run.level.fruitSpots.length}</small></div>
    </div><div class="stage-name">${overviewButton()}<b>${title}</b>${run.level.name}<span id="mission">${mission(run)[0]}</span><div class="track"><i></i></div></div>
    <span class="time ${run.limit ? 'crown-time' : ''}">${run.limit ? icon('crown') + '<small>星冠</small>' : icon('clock')}<span id="time">${clock(run.limit || run.elapsed)}</span></span>
    ${
      demo
        ? `<div class="watch playback">
      <div class="scrub"><strong>${review?.label ?? '通关示范'}</strong><span id="input-hint"></span>
      <input id="seek" type="range" aria-label="录像进度" min="0" max="${review?.length ?? 1}" value="${review?.frame ?? 0}">
      <time id="elapsed"></time></div>
      <div class="transport"><button data-action="seek-left" aria-label="后退两秒">−2s</button>
      <button data-action="hold">${review?.paused ? '播放' : '暂停'}</button><button data-action="seek-right" aria-label="前进两秒">+2s</button>
      <button data-action="speed" aria-label="示范速度">${review?.speed ?? 1}×</button>
      <button data-action="practice">接管练习</button><button data-action="back">返回 ${icon('back')}</button></div></div>`
        : `${touchControls('classic')}<output class="tip"></output>
    ${
      model?.exercise
        ? '<button class="trial-chip" data-action="return-tape">分段练习 · 返回录像</button>'
        : model?.cinema?.best && model.cinema.racing
          ? '<div class="trial-chip">个人影子竞速</div>'
          : ''
    }`
    }`
}

const tag = (i: number) => modeNames[levels[i].mode] + ' ' + numberInMode(i) + ' · ' + levels[i].name
function reviewButtons(model: Model, screen: 'pause' | 'finished' | 'lost') {
  const c = model.cinema
  if (!c) return ''
  const opts = [
    c.last ? button('last', screen === 'lost' ? '失误回放' : '本局回放', 'replay') : '',
    c.best && screen === 'pause' ? button('best', '最佳录像', 'clock') : '',
    c.best && screen === 'pause'
      ? button('race', c.racing ? '影子 · 开' : '影子 · 关', 'ghost', c.racing ? 'enabled' : '')
      : '',
  ].join('')
  return opts ? '<div class="reel-options">' + opts + '</div>' : ''
}
function results(won: boolean, model: Model) {
  const { profile, index, reward } = model
  const run = model.run!
  const last = next(index) === undefined
  const mode = run.level.mode
  const progress = totals(profile, mode)
  const title = run.timedOut
    ? '时间到'
    : !won
      ? '再试一次'
      : run.limit
        ? '星冠到手！'
        : progress.cleared === progress.count
          ? '模式通关！'
          : '关卡完成！'
  const primary = !won
    ? button('retry', '重新挑战', 'restart', 'primary')
    : last
      ? button('levels', '本模式选关', 'levels', 'primary')
      : button('next', '下一关', 'right', 'primary')
  const fruit = run.collected.size,
    total = run.level.fruitSpots.length
  const best = run.limit ? profile.records[index].crown : profile.records[index].time
  return modal(
    title,
    `
    <div class="result">${
      won
        ? run.limit
          ? '<div class="royal">' + icon('crown') + '</div>'
          : stars(run.stars)
        : `<div class="fallen" style="background-image:url('${asset('art/hero/' + profile.hero + '/idle.png')}')"></div>`
    }
      <p>${tag(index)}</p>
      <div class="stats"><span class="${fruit === total ? 'done' : ''}">水果 ${fruit}/${total}</span>
      <span class="${run.hearts === run.maxHearts ? 'done' : ''}">${run.hearts === run.maxHearts ? '全程无伤' : '受伤 ' + (run.maxHearts - run.hearts) + ' 次'}</span></div>
      ${won ? '<p class="best">用时 ' + clock(run.elapsed, true) + '　最佳 ' + clock(best, true) + '</p>' : ''}
      ${model.temporary ? '<p class="save-warning">进度仅在本页保留，请检查存储空间。</p>' : ''}
      ${reward ? '<div class="unlocked">解锁新尾迹 · ' + info[reward].trail + '</div>' : ''}
      ${won && last ? '<p class="best">' + info[mode].name + '　' + progress.cleared + ' / ' + progress.count + '</p>' : ''}
      ${won && model.previousBest !== undefined ? `<p class="result-delta">${resultDelta(model.previousBest, run.elapsed)}</p>` : ''}
    </div>${primary}
    ${won && model.autoNext && !last ? '<button data-action="stay" class="stay">取消连闯 · <span>4</span> 秒</button>' : ''}
    ${won ? '' : button('demo', '通关示范', 'play', 'secondary')}
    ${reviewButtons(model, won ? 'finished' : 'lost')}
    <div class="extras">${square('home', '返回首页', 'home')}${won ? square('retry', '重新挑战', 'restart') + square('share', '成绩分享卡', 'share') : ''}
      ${!last || !won ? square('levels', '本模式选关', 'levels') : square('modes', '选择模式', 'levels')}</div>`,
    'levels',
  )
}

export function screen(name: Screen, model: Model) {
  const { profile, fullscreen, index, run } = model
  const bar = `<div class="tools">${tools(profile.muted, fullscreen, name === 'play', name === 'home')}</div>`
  switch (name) {
    case 'sync':
      return modal(
        '存档已更新',
        `<p>另一窗口保存了新进度。</p><p>载入后可从最近的关卡或房间继续。</p>${button('reload', '载入存档', 'replay', 'primary')}`,
      )
    case 'home':
      return bar + home(model)
    case 'heroes':
      return wardrobe(profile)
    case 'honors':
      return honors(profile)
    case 'help':
      return help(model.southpaw, model.movement)
    case 'modes':
      return modeList(profile)
    case 'levels':
      return levelList(profile, index, model.filter)
    case 'preview':
      return levelPreview(profile, index)
    case 'play':
      return bar + hud(run!, index, false, model)
    case 'demo':
      return bar + hud(run!, index, true, model)
    case 'practice-end':
      return modal(
        run?.status === 'finished' ? '练习完成' : '分段练习',
        `
       <p>${tag(index)} · 不计成绩</p>
       ${button('retry', '再练一次', 'restart', 'primary')}
       ${button('return-tape', '返回录像', 'replay')}${button('back', '退出练习', 'back')}`,
        'return-tape',
      )
    case 'pause':
      if (model.exercise)
        return modal(
          '练习暂停',
          `
       ${pauseSettings()}<p>${tag(index)} · 不计成绩</p>
       ${button('resume', '继续练习', 'play', 'primary')}
       ${button('retry', '再练一次', 'restart')}${button('return-tape', '返回录像', 'replay')}${button('back', '退出练习', 'back')}`,
          'resume',
        )
      return modal(
        '已暂停',
        `
      ${pauseSettings()}<p>${tag(index)}　${clock(run!.elapsed)}</p>
      <p class="mission-note">${levels[index].tip}</p>
      ${button('resume', '继续游戏', 'play', 'primary')}
      ${button('retry', '重新挑战', 'restart', 'secondary')}
      ${button('demo', '通关示范', 'play', 'secondary')}
      ${button('levels', '本模式选关', 'levels', 'secondary')}
      ${reviewButtons(model, 'pause')}
      <div class="extras">${square('home', '返回首页', 'home')}<div class="tools">${tools(profile.muted, fullscreen, false)}</div></div>`,
        'resume',
        'reel-dialog',
      )
    case 'lost':
    case 'finished':
      return results(name === 'finished', model)
  }
}
