import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings } from '../src/game/devices.ts'
import { TrialBook } from '../src/game/duo.ts'
import { trials } from '../src/game/bay/index.ts'
import { Fleet } from '../src/game/fleet.ts'
import { readSave } from '../src/game/profile.ts'
import { levels } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { Voyage } from '../src/game/voyage.ts'
import { optionsView, tabs, type TabName } from '../src/ui/options.ts'
import { screen } from '../src/ui/screens.ts'
import { portView } from '../src/ui/harbor.ts'
import { infiniteView } from '../src/ui/infinite.ts'
import { voyagePanel } from '../src/ui/voyage.ts'

const model = { index: 0, profile: readSave(null), fullscreen: false, run: new Run(levels[0]) }
const v = new Voyage('frog')
const fleet = new Fleet(model.profile, v.world.save)

function close(markup: string, action: string) {
  const matches = markup.match(/<button [^>]*aria-label="关闭"[^>]*>.*?<\/button>/g) ?? []
  assert.equal(matches.length, 1, markup.slice(0, 105))
  assert.ok(matches[0].includes('data-action="' + action + '"'))
  assert.match(matches[0], /icon-close/)
  assert.match(matches[0], /dialog-close/)
  assert.match(markup, /role="dialog" aria-modal="true"/)
  return matches[0].replace('data-action="' + action + '"', '')
}
test('四个首页模式只使用一个相同的关闭组件，保留各自的返回行为', () => {
  const classic = close(screen('modes', model), 'home')
  assert.equal(close(voyagePanel(v, 'depart', 'port', false), 'back'), classic)
  assert.equal(close(portView(fleet, { page: 'port', task: 0, site: 'dock' }), 'back'), classic)
  assert.equal(close(infiniteView(fleet, { page: 'lobby', kind: 'rogue', now: 0 }), 'back'), classic)
})
test('选关、暂停、结算、航行、试炼和设置采用统一关闭语义，移动键仍保留方向', () => {
  for (const page of ['heroes', 'honors', 'levels', 'pause', 'help', 'finished', 'lost', 'practice-end'] as const)
    close(
      screen(page, model),
      page === 'levels'
        ? 'modes'
        : page === 'pause'
          ? 'resume'
          : page === 'practice-end'
            ? 'return-tape'
            : page === 'finished' || page === 'lost'
              ? 'levels'
              : 'home',
    )
  for (const page of Object.keys(tabs) as TabName[]) close(optionsView(readSettings(null), page), 'home')
  for (const page of ['manual', 'chart', 'pause', 'lost', 'manifest', 'victory', 'duos', 'duo-brief'] as const)
    close(voyagePanel(v, page, trials[0].id, false, false, undefined, new TrialBook()), 'back')
  for (const page of ['jobs', 'log'] as const) close(portView(fleet, { page, task: 0, site: 'dock' }), 'back')
  assert.match(screen('play', model), /icon-back/)
  assert.doesNotMatch(screen('sync', model), /dialog-close/)
})
