import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  readSettings,
  remap,
  readGamepad,
  PadEdges,
  keyboardCode,
  keyName,
  type GamepadState,
} from '../src/game/devices.ts'

test('自定义按键允许互换、拒绝系统键，固定方向键与空格仍可跳跃', () => {
  const p = readSettings(null)
  assert.equal(keyboardCode(p, 'KeyQ'), 'KeyQ')
  assert.ok(remap(p, 'swap', 'KeyC'))
  assert.equal(keyName(p, 'swap'), 'C')
  assert.equal(keyName(p, 'echo'), 'Q')
  assert.equal(keyboardCode(p, 'KeyC'), 'KeyQ')
  assert.equal(keyboardCode(p, 'KeyQ'), 'KeyC')
  assert.ok(remap(p, 'jump', 'KeyK'))
  assert.ok(remap(p, 'skill', 'Digit8'))
  assert.equal(keyboardCode(p, 'KeyK'), 'KeyW')
  assert.equal(keyboardCode(p, 'Digit8'), 'KeyX')
  assert.equal(keyboardCode(p, 'KeyW'), '')
  assert.equal(keyboardCode(p, 'Space'), 'Space')
  for (const k of [
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'KeyM',
    'KeyP',
    'Escape',
    'KeyR',
    'Tab',
    'KeyT',
    'Enter',
    'ShiftLeft',
  ]) {
    assert.equal(remap(p, 'left', k), false)
    assert.equal(keyboardCode(p, k), k)
  }
  assert.deepEqual(readSettings(JSON.stringify(p)), p)
})

test('损坏的音量、按键映射或竞争键回退到默认值', () => {
  const defaults = readSettings(null)
  for (const raw of [
    'null',
    '[1]',
    'not json',
    '{"keys":{"left":"KeyD"}}',
    '{"music":-1,"effects":180,"shake":"no"}',
  ])
    assert.deepEqual(readSettings(raw), defaults)
  const p = readSettings('{"music":0,"effects":35,"shake":false}')
  assert.equal(p.music, 0)
  assert.equal(p.effects, 35)
  assert.equal(p.shake, false)
})

const controller = (keys: number[] = [], x = 0, y = 0): GamepadState => ({
  axes: [x, y],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: keys.includes(i) })),
})

test('手柄摇杆死区、十字键与面键可同时使用，支持接力和回声', () => {
  assert.deepEqual([...readGamepad(controller([], 0.21, -0.18))], [])
  assert.deepEqual([...readGamepad(controller([0], 0.9))].sort(), ['ArrowRight', 'Space'])
  const all = readGamepad(controller([1, 2, 3, 4, 5, 9, 14, 13]))
  for (const code of ['KeyE', 'KeyX', 'KeyQ', 'KeyC', 'Tab', 'Escape', 'ArrowLeft', 'ArrowDown'])
    assert.ok(all.has(code))
})

test('手柄长按只派发一次边沿，断开连接时释放所有输入', () => {
  const pad = new PadEdges()
  const pulses: string[] = []
  const send = (key: string, down: boolean) => pulses.push((down ? '+' : '-') + key)
  pad.poll(controller([0]), send)
  pad.poll(controller([0]), send)
  assert.deepEqual(pulses, ['+Space'])
  pad.poll(controller([0, 2]), send)
  pad.poll(null, send)
  assert.deepEqual(pulses, ['+Space', '+KeyX', '-Space', '-KeyX'])
  pad.poll(controller([0]), send)
  assert.equal(pulses.at(-1), '+Space')
})

test('按键提示只替换实际快捷键，手柄或自定义键都与触发一致', async () => {
  const { withKeys, actionHint } = await import('../src/game/devices.ts')
  const p = readSettings(null)
  remap(p, 'echo', 'KeyH')
  remap(p, 'jump', 'KeyJ')
  assert.equal(
    withKeys('<kbd>C</kbd> 回声　<kbd>W</kbd> 跳　<kbd>Tab</kbd> 地图', p),
    '<kbd>H</kbd> 回声　<kbd>J</kbd> 跳　<kbd>Tab</kbd> 地图',
  )
  assert.equal(actionHint('C 回声', p), 'H 回声')
  assert.equal(actionHint('按住 X', p), '按住 X')
  assert.equal(keyboardCode(p, 'KeyJ'), 'KeyW')
})

test('暂停保留音乐位置，音量更新与新场景选曲不会叠放', async () => {
  const { AudioBus } = await import('../src/game/audio.ts')
  let amount = 0,
    cues = 0,
    destroy = 0,
    play = 0,
    paused = 0
  const scene = {
    sound: {
      mute: false,
      add: (key: string) => {
        return {
          key,
          isPaused: false,
          isPlaying: false,
          setVolume(value: number) {
            amount = value
          },
          play() {
            this.isPlaying = true
            play++
          },
          resume() {
            this.isPaused = false
            this.isPlaying = true
          },
          pause() {
            this.isPaused = true
            this.isPlaying = false
            paused++
          },
          destroy() {
            destroy++
          },
        }
      },
      play() {
        cues++
      },
    },
    cache: { audio: { exists: () => true } },
  }
  const bus = new AudioBus(scene as never, false)
  bus.musicFor(true, 'whale')
  bus.musicFor(false)
  bus.musicFor(true, 'whale')
  assert.equal(play, 1)
  assert.equal(paused, 1)
  bus.mix(50, 0)
  assert.ok(amount > 0 && amount < 0.21)
  bus.cue('jump')
  assert.equal(cues, 0)
  bus.mix(0, 100)
  bus.cue('flip')
  assert.equal(amount, 0)
  assert.equal(cues, 1)
  bus.musicFor(true, 'duo')
  assert.equal(destroy, 1)
})

test('设置分出按键、声音与备份，可预览合并且不拼接用户输入', async () => {
  const { optionsView } = await import('../src/ui/options.ts')
  const settings = readSettings(null)
  const first = optionsView(settings, 'keys')
  for (const action of Object.keys(settings.keys)) assert.ok(first.includes('data-action="bind-' + action + '"'))
  const audio = optionsView(settings, 'mix')
  assert.match(audio, /id="music"/)
  assert.match(audio, /id="effects"/)
  assert.doesNotMatch(audio, /镜头震动/)
  assert.match(optionsView(settings, 'camera'), /镜头震动/)
  const backup = optionsView(settings, 'backup')
  assert.match(backup, /data-action="save-file"/)
  assert.match(backup, /data-action="load-file"/)
  assert.doesNotMatch(backup, /data-action="merge"/)
  const preview = optionsView(settings, 'backup', undefined, '<b>模拟预览</b>', true)
  assert.match(preview, /data-action="merge"/)
  assert.doesNotMatch(preview, /<b>模拟预览/)
})

test('静音切换保留当前场景和暂停状态，无须重建触屏面板', async () => {
  const { AudioBus } = await import('../src/game/audio.ts')
  const track = {
    key: 'theme',
    isPlaying: false,
    isPaused: false,
    play() {
      this.isPlaying = true
    },
    pause() {
      this.isPlaying = false
      this.isPaused = true
    },
    resume() {
      this.isPlaying = true
      this.isPaused = false
    },
  }
  const scene = { sound: { mute: false, add: () => track }, cache: { audio: { exists: () => true } } }
  const bus = new AudioBus(scene as never, false)
  bus.musicFor(true, 'trail')
  bus.mute(true)
  assert.equal(track.isPlaying, false)
  bus.mute(false)
  assert.equal(track.isPlaying, true)
  bus.musicFor(false)
  bus.mute(true)
  bus.mute(false)
  assert.equal(track.isPlaying, false)
})
