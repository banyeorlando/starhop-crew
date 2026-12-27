import { asset } from '../art/resources.ts'
import { type BayWorld, trials } from '../game/bay/index.ts'
import { type TrialBook, medalNames, findTrial } from '../game/duo.ts'
import { heroes, type Hero } from '../game/heroes.ts'
import { clock } from '../game/profile.ts'
import { icon } from './icons.ts'
import { button, square } from './screens.ts'

export type TrialPage = 'duos' | 'duo-brief' | 'duo-end'
const portrait = (id: Hero) =>
  `<i class="portrait" style="background-image:url('${asset('art/hero/' + id + '/idle.png')}')"></i>`
const art = (id: string) => "background-image:url('" + asset('bay/coast-' + id + '.png') + "')"
const small = (action: string, label: string) =>
  `<button class="bay-mini" data-action="${action}">${label}</button>`
const stamp = (n: number) =>
  `<span class="duo-stamp mark-${n}">${n ? icon(n === 3 ? 'crown' : 'star') : ''}${medalNames[n]}</span>`

function panel(title: string, kind: string, body: string, close = 'back') {
  return `<div class="veil bay-veil"><section class="dialog duo-panel ${kind}" role="dialog" aria-label="${title}">
  <h2>${title}</h2>${square(close, '关闭', 'close')}${body}</section></div>`
}

export function duoPanel(page: TrialPage, id: string, book: TrialBook, w: BayWorld) {
  const equipped = book.equipped
  if (page === 'duos') {
    const cells = trials
      .map((t) => {
        const rec = book.read(t.id)
        return `<button class="duo-card" data-action="duo-${t.id}" style="--tag:${t.color}" aria-label="${t.name} · ${t.team.map((k) => heroes[k]).join('与')}">
       <span class="duo-scenery" style="${art(t.id)}">${portrait(t.team[0])}${portrait(t.team[1])}</span>
       <span class="duo-label"><strong>${t.name}</strong>${stamp(rec?.medal ?? 0)}</span>
       <small>${t.team.map((k) => heroes[k]).join(' ＋ ')}</small>
     </button>`
      })
      .join('')
    return panel(
      '搭档试炼',
      'duo-shelf',
      `
   <div class="chart-line"><span>已完成 <b>${book.completed} / ${trials.length}</b></span>
   <span>远征尾迹　<b style="color:${equipped?.color ?? '#b8cfeb'}">${equipped?.reward ?? '未装备'}</b></span></div>
   <div class="duo-grid">${cells}</div>
   <p>每对搭档都有自己的过关方式。完成试炼可解锁专属尾迹。</p>`,
    )
  }
  const t = findTrial(id)!
  const score = book.read(t.id)
  const wear = score ? small('equip', equipped === t ? '卸下尾迹' : '装备尾迹') : ''
  const ribbon = `<span class="reward-line" style="--tag:${t.color}">${icon(score ? 'star' : 'lock')} ${t.reward}尾迹${equipped === t ? ' · 已装备' : ''}</span>`
  if (page === 'duo-brief') {
    const lines = t.goals.map((g, i) => `<li><b>${i + 1}</b><span>${g.hint}</span></li>`).join('')
    return panel(
      t.name,
      'duo-info',
      `
    <div class="duo-title" style="${art(t.id)}">
     ${t.team.map((k) => portrait(k) + '<span>' + heroes[k] + '</span>').join('')}
    </div>
    <ol class="duo-steps">${lines}</ol>
    <p>依次完成后站到星门旁。<b>${t.gold} 秒内</b>无伤收齐水果获金章。</p>
    <div class="duo-reward">${ribbon}${score ? stamp(score.medal) + '<span>最快 ' + clock(score.time, true) + '</span>' : ''}${wear}</div>
    <div class="exp-bottom">${small('duos', '选关')}${button('duo-start', '开始试炼', 'play', 'primary')}${small('pilot', '通关示范')}</div>`,
    )
  }
  const medal = w.trialMedal
  const after = trials[trials.indexOf(t) + 1]
  const r = w.run
  return panel(
    medal === 3 ? '金章达成！' : '试炼完成！',
    'duo-end',
    `
   <div class="duo-win">${portrait(t.team[0])}${stamp(medal)}${portrait(t.team[1])}</div>
   <p>${t.name}　<b>${clock(r.elapsed, true)}</b>　水果 ${r.collected.size}/${r.level.fruitSpots.length}</p>
   <p>${r.hearts === r.maxHearts ? '全程无伤' : '受伤 ' + (r.maxHearts - r.hearts) + ' 次'}　·　金章目标 ${t.gold} 秒</p>
   <div class="duo-reward">${ribbon}${wear}</div>
   ${book.temporary ? '<p>进度仅在本页保留</p>' : ''}
   <div class="exp-bottom">${small('retry', '再试一次')}${button(after ? 'duo-' + after.id : 'duos', after ? '下一关' : '试炼选关', 'right', 'primary')}${small('duos', '全部试炼')}</div>`,
    'duos',
  )
}

export function duoPause(w: BayWorld, lost: boolean, switcher = '') {
  const t = w.trial!
  return panel(
    lost ? '再试一次' : '试炼暂停',
    'bay-pause',
    `
   <div class="exp-actions"><p><b>${t.name}</b>　${w.objective}</p><p>${w.hint}</p>
   <p>金章 · ${t.gold} 秒内无伤收齐水果</p>
   ${button(lost ? 'retry' : 'back', lost ? '重新挑战' : '继续试炼', lost ? 'restart' : 'play', 'primary')}
   <div>${small('pilot', '通关示范')}${small('duos', '试炼选关')}${small('manual', '航行手册')}${small(lost ? 'home' : 'retry', lost ? '返回首页' : '重新挑战')}</div>
   ${switcher}
   </div>`,
    lost ? 'duos' : 'back',
  )
}
