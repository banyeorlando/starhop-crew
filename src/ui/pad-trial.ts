import { asset } from '../art/resources.ts'
import { ControlsPad } from '../game/controls.ts'
import { poseOf } from '../game/crew.ts'
import { names, type Action, type Settings } from '../game/devices.ts'
import { heroes, type Hero } from '../game/heroes.ts'
import { Run } from '../game/run.ts'
import { at, ground, island, spots } from '../game/schema.ts'
import { FixedClock, frameSeconds } from '../game/timing.ts'
import type { PadGeometry } from './pad-layout.ts'
import { bindTouch } from './touch.ts'

// The sandbox shares movement physics, but has no finish, recorder or save.
export class PadTrial {
  readonly run = new Run({
    name: '试跳',
    tip: '',
    mode: 'arena',
    theme: 0,
    fruit: 'apple',
    width: 320,
    start: at(10, 11),
    goal: at(-1, -1),
    duration: 0,
    platforms: [ground(0, 14, 20), island(7, 11, 6), island(1, 8, 4), island(15, 8, 4)],
    fruitSpots: spots([3, 6.5], [10, 5], [17, 6.5]),
    enemies: [],
    tokens: [],
    springs: [],
    hazards: [],
  })
  private readonly clock = new FixedClock()
  private readonly controls = new ControlsPad()
  hero: Hero = 'frog'

  contact(key: Action, down: boolean) {
    if (!down) this.controls.release(key)
    else if (key === 'left' || key === 'right' || key === 'jump' || key === 'drop') this.controls.press(key, key)
    else if (key === 'swap') {
      const roster = Object.keys(heroes) as Hero[]
      this.hero = roster[(roster.indexOf(this.hero) + 1) % roster.length]
    }
  }
  advance(dt: number) {
    const ticks = this.clock.advance(dt)
    for (let i = 0; i < ticks; i++) {
      this.clock.capture(this.run)
      this.run.tick(this.controls.sample())
    }
    this.run.events.length = 0
    return this.clock.position(this.run)
  }
}

export function beginTrial(
  root: HTMLElement,
  v: PadGeometry,
  settings: Settings,
  caption: (text: string) => void,
) {
  const demo = new PadTrial()
  const { run } = demo
  const height = v.height - v.top - Math.min(v.space, Math.max(v.base + 15, v.height * 0.18))
  const scale = Math.min(2.5, (v.width - 2 * v.side) / run.level.width, height / 224)
  const top = v.top + (height - 224 * scale) / 2
  root.insertAdjacentHTML(
    'afterbegin',
    `<div class="pad-course" aria-hidden="true" style="font-size:${scale}px;top:${top}px">
  ${run.platforms.map((p) => `<i style="left:${p.x}em;top:${p.y}em;width:${p.width}em"></i>`).join('')}
  ${run.level.fruitSpots.map((p) => `<b style="left:${p.x - 16}em;top:${p.y - 16}em;background-image:url('${asset('art/fruit/apple.png')}')"></b>`).join('')}
  <span></span></div>`,
  )
  const actor = root.querySelector<HTMLElement>('.pad-course span')!
  const fruit = root.querySelectorAll<HTMLElement>('.pad-course b')
  const controller = new AbortController()
  let last = performance.now(),
    frame = 0,
    appearance = '',
    action = '',
    count = 0
  const report = () => caption('试跳 · ' + action + ' · 水果 ' + run.collected.size + '/3')
  const play = (time: number) => {
    if (!root.isConnected) return controller.abort()
    frame = requestAnimationFrame(play)
    const fps = (run.grounded && !run.vx) || settings.fps === 30 ? 30 : settings.fps === 60 ? 60 : 0
    if (fps && time - last < 1000 / fps - 0.5) return
    const p = demo.advance(frameSeconds(time - last))
    last = time
    const pose = poseOf(run)
    if (appearance !== demo.hero + pose) {
      appearance = demo.hero + pose
      actor.className = pose
      actor.style.backgroundImage = "url('" + asset('art/hero/' + demo.hero + '/' + pose + '.png') + "')"
    }
    actor.style.transform = 'translate(' + (p.x - 16) + 'em,' + (p.y - 32) + 'em) scaleX(' + run.direction + ')'
    if (run.collected.size !== count) {
      count = run.collected.size
      for (const i of run.collected) fruit[i].hidden = true
      report()
    }
  }
  caption(
    settings.movement === 'stick' ? '试跳不计分 · 按住方向区左右拖动' : '试跳不计分 · 点 ↓ 下穿，连点 ↑ 二段跳',
  )
  bindTouch(
    root,
    controller.signal,
    (key, down) => {
      demo.contact(key, down)
      if (!down) return
      action =
        key === 'swap' ? heroes[demo.hero] : key === 'skill' && !v.visible.includes('echo') ? '星盾' : names[key]
      report()
    },
    () => settings,
  )
  frame = requestAnimationFrame(play)
  controller.signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true })
  return controller
}
