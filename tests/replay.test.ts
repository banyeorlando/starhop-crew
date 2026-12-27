import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  decodeTape,
  Recorder,
  MAX_FRAMES,
  replayClip,
  type Clip,
  clipKey,
  playRoute,
  TapeLibrary,
} from '../src/game/replay.ts'
import { Run, type Controls } from '../src/game/run.ts'
import { levels, routes, stageIds, timeLimit } from '../src/game/levels.ts'
import { Guide } from '../src/game/guide.ts'

const idle = { axis: 0, held: false, pressed: false }
function game(index: number, trial = false) {
  const recorder = new Recorder()
  const run = new Run(levels[index], trial ? timeLimit(index) : 0)
  for (let i = 0; i < routes[index].length * 8 && run.status === 'playing'; i++) {
    const c = playRoute(routes[index], i)
    recorder.push(c)
    run.tick(c)
  }
  const clip: Clip = { actor: 'virtual', stage: stageIds[index], trial, tape: recorder.encode() }
  return { clip, run, recorder }
}

test('按物理帧压缩移动、松开、短按、二段跳和下穿，长按也可复原', () => {
  const inputs: Controls[] = [idle, { ...idle, pressed: true }, { ...idle, drop: true }]
  for (const axis of [-1, 0, 1])
    for (const held of [true, false])
      for (const pressed of [true, false]) {
        inputs.push({ axis, pressed, held }, { axis, held, pressed, drop: true })
      }
  inputs.push(...Array(400).fill(idle))
  const rec = new Recorder()
  inputs.forEach((c) => rec.push(c))
  assert.equal(rec.length, inputs.length)
  assert.ok(rec.encode().length < 100)
  assert.deepEqual(decodeTape(rec.encode()), inputs)
  rec.push({ ...idle, axis: 1 })
  assert.deepEqual(decodeTape(rec.encode())?.at(-1), { ...idle, axis: 1 })
})

test('拒绝损坏、超限或被截断的录像', () => {
  for (const bad of [null, [], {}, '', 'a', '?%', '~~', 'A\n', 'A💡', 'AA'.repeat(MAX_FRAMES + 1)])
    assert.equal(decodeTape(bad), null)
  const r = new Recorder()
  for (let i = 0; i < MAX_FRAMES; i++) r.push(idle)
  assert.equal(decodeTape(r.encode())?.length, MAX_FRAMES)
  assert.equal(decodeTape(r.encode() + r.encode()), null)
  r.push(idle)
  assert.equal(r.encode(), '')
})

test('252 关在两类规则下录制、回放与三星示范完全同步', () => {
  for (const [i, l] of levels.entries())
    for (const trial of [false, true]) {
      const { clip, run, recorder } = game(i, trial)
      const guide = new Guide(i, new Run(l, trial ? timeLimit(i) : 0), 'pause')
      while (!guide.done) guide.advance()
      assert.equal(run.elapsed, guide.run.elapsed, l.name)
      const decoded = replayClip(i, trial, clip)
      assert.ok(decoded, l.name)
      assert.equal(decoded.length, recorder.length)
      const copy = new Run(l, trial ? timeLimit(i) : 0)
      for (const c of decoded) copy.tick(c)
      assert.equal(copy.stars, 3, l.name)
      assert.deepEqual([copy.x, copy.y, copy.elapsed], [run.x, run.y, run.elapsed])
    }
})

test('跨关、规则错配、无效角色或伪造终点的录像不能成为个人影子', () => {
  const { clip } = game(0)
  assert.ok(replayClip(0, false, clip))
  for (const value of [
    undefined,
    {},
    { ...clip, actor: 'fake' },
    { ...clip, tape: clip.tape.slice(0, -2) },
    { ...clip, tape: clip.tape + clip.tape },
  ])
    assert.equal(replayClip(0, false, value), null)
  assert.equal(replayClip(0, true, clip), null)
  assert.equal(replayClip(1, false, clip), null)
  assert.notEqual(clipKey(0, true), clipKey(0, false))
})

test('每关普通、星冠独立保留最快完整录像，存储受限时仍可在会话内观看', () => {
  const db = new Map<string, string>()
  const store = {
    getItem: (id: string) => db.get(id) ?? null,
    setItem: (id: string, v: string) => {
      db.set(id, v)
    },
  }
  const lib = new TapeLibrary(store)
  const normal = game(0).clip,
    trial = game(0, true).clip
  assert.equal(lib.read(0, false), undefined)
  assert.equal(lib.save(0, normal), true)
  assert.equal(lib.save(0, trial), true)
  assert.equal(lib.save(0, { ...normal, tape: 'bad' }), false)
  assert.equal(lib.save(0, { ...normal, actor: 'mask' }), false)
  const fresh = new TapeLibrary(store)
  assert.equal(fresh.read(0, true)?.clip.tape, trial.tape)
  assert.equal(fresh.read(0, false)?.clip.actor, normal.actor)
  assert.equal(fresh.read(1, false), undefined)
  db.set(clipKey(0, false), 'broken')
  assert.equal(new TapeLibrary(store).read(0, false), undefined)
  const blocked = new TapeLibrary({
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  })
  assert.equal(blocked.save(0, trial), true)
  assert.equal(blocked.read(0, true)?.clip.actor, 'virtual')
})

test('个人回放可前后定位、保持暂停，接管练习时不改原成绩、示范或录像', () => {
  const { clip, run } = game(2)
  const original = JSON.stringify(run)
  const inputs = decodeTape(clip.tape)!
  const guide = new Guide(2, run, 'finished', { inputs, actor: 'mask', label: '本局回放' })
  assert.equal(guide.actor, 'mask')
  guide.seek(500)
  const position = [guide.run.x, guide.run.y, guide.run.elapsed]
  guide.seek(1600)
  guide.togglePause()
  guide.seek(500)
  guide.advance()
  assert.equal(guide.frame, 500)
  assert.equal(guide.paused, true)
  assert.deepEqual([guide.run.x, guide.run.y, guide.run.elapsed], position)
  assert.deepEqual(guide.run.events, [])
  const trial = guide.fork()
  assert.ok(trial)
  trial.tick(idle)
  assert.notEqual(trial.elapsed, guide.run.elapsed)
  guide.seek(Infinity)
  assert.equal(guide.done, true)
  assert.equal(guide.fork(), undefined)
  assert.equal(guide.run.stars, 3)
  assert.equal(JSON.stringify(run), original)
  guide.seek(-5)
  assert.equal(guide.frame, 0)
  assert.equal(guide.done, false)
})

test('实战只写一次本人完成录像，影子、失败片段与接管分支彼此隔离', async () => {
  const { Race } = await import('../src/game/race.ts')
  const library = new TapeLibrary()
  const r = new Race(0, false, 'pink', library)
  assert.equal(r.best, undefined)
  assert.ok(!r.movie('last', 'pause'))
  let step = 0
  while (r.run.status === 'playing' && step < routes[0].length * 8) r.tick(playRoute(routes[0], step++))
  assert.ok(r.saved)
  const clip = library.read(0, false)
  assert.ok(clip)
  assert.equal(clip.inputs.length, step)
  r.tick(idle)
  assert.equal(r.length, step)
  const review = r.movie('last', 'finished')
  assert.ok(review)
  review.seek(150)
  const exercise = review.fork()
  assert.ok(exercise)
  exercise.tick(idle)
  assert.equal(r.run.stars, 3)
  const again = new Race(0, false, 'mask', library)
  for (let i = 0; i < 240; i++) again.tick(idle)
  assert.equal(again.shade?.actor, 'pink')
  assert.notEqual(again.shade?.x, again.run.x)
  assert.equal(again.best?.clip.actor, 'pink')
  assert.equal(again.movie('best', 'pause')?.actor, 'pink')
  const trial = new Race(0, true, 'frog', library)
  assert.equal(trial.shade, undefined)
  while (trial.run.status !== 'lost') trial.tick(idle)
  const last = trial.movie('last', 'lost')!
  assert.ok(last.frame > 0)
  assert.ok(last.length - last.frame <= 120 * 6)
  last.seek(Infinity)
  assert.equal(last.run.timedOut, true)
  assert.equal(library.read(0, true), undefined)
})

test('暂停页、个人录像、分段练习和普通结算使用独立操作', async () => {
  const { screen } = await import('../src/ui/screens.ts')
  const { readSave } = await import('../src/game/profile.ts')
  const model = {
    index: 0,
    run: new Run(levels[0]),
    profile: readSave(null),
    fullscreen: false,
    cinema: { last: true, best: true, racing: true, saved: false },
  }
  assert.match(screen('pause', model), /data-action="best"/)
  assert.match(screen('pause', model), /data-action="race"/)
  assert.match(screen('finished', model), /data-action="last"/)
  assert.match(screen('lost', model), /失误回放/)
  const player = screen('demo', model)
  for (const name of ['seek-left', 'seek-right', 'practice', 'hold', 'back'])
    assert.ok(player.includes('data-action="' + name + '"'))
  assert.match(screen('practice-end', model), /练习/)
  assert.doesNotMatch(screen('practice-end', model), /data-action="next"/)
})

test('个人影子按玩法独立计时，先玩星冠不会覆盖普通最佳，也能继续旧存档', async () => {
  const { record, readSave } = await import('../src/game/profile.ts')
  const p = readSave(null)
  record(p, 1, 3, 18.25, true)
  const first = readSave(JSON.stringify(p))
  assert.equal(first.records[1].crown, 18.25)
  assert.equal(first.records[1].time, 0)
  assert.equal(first.records[1].stars, 3)
  record(first, 1, 2, 28)
  record(first, 1, 3, 17.33, true)
  const v = readSave(JSON.stringify(first))
  assert.equal(v.records[1].crown, 17.33)
  assert.equal(v.records[1].time, 28)
  assert.equal(v.records[1].stars, 3)
  assert.equal(readSave('{"records":[{"id":"base/0","stars":3,"time":0}]}').records[0].stars, 0)
})

test('工坊、个人录像和通关结算按相同的百分秒显示，处理浮点误差和跨分进位', async () => {
  const { clock } = await import('../src/game/profile.ts')
  assert.equal(clock(2.699999999999993, true), '00:02.70')
  assert.equal(clock(59.99999, true), '01:00.00')
  assert.equal(clock(60 + 1 / 120, true), '01:00.01')
  assert.equal(clock(0.125, true), '00:00.13')
  for (const [i] of levels.entries()) {
    const { run } = game(i)
    const cs = Math.round(run.elapsed * 100 + 1e-6)
    assert.equal(
      clock(run.elapsed, true),
      String(Math.floor(cs / 6000)).padStart(2, '0') +
        ':' +
        String(Math.floor(cs / 100) % 60).padStart(2, '0') +
        '.' +
        String(cs % 100).padStart(2, '0'),
    )
  }
})
