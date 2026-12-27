import type { EnemyKind } from '../game/enemies.ts'

export interface AnimationStrip {
  path: string
  width: number
  height: number
}
export const enemySheets: Record<string, AnimationStrip> = {}

function strips(kind: EnemyKind, directory: string, w: number, h: number, actions: Record<string, string>) {
  for (const [pose, file] of Object.entries({ hit: 'Hit', ...actions })) {
    const name = file.endsWith('.png') ? file : file + ' (' + w + 'x' + h + ').png'
    enemySheets['enemy/' + kind + '/' + pose] = {
      path: 'Enemies/' + directory + '/' + name,
      width: w,
      // The ghost hit strip has one extra row despite its original filename.
      height: kind === 'ghost' && pose === 'hit' ? 31 : h,
    }
  }
}

strips('mushroom', 'Mushroom', 32, 32, { idle: 'Idle', run: 'Run' })
strips('snail', 'Snail', 38, 24, { idle: 'Idle', run: 'Walk' })
strips('slime', 'Slime', 44, 30, { idle: 'Idle-Run' })
strips('chicken', 'Chicken', 32, 34, { idle: 'Idle', run: 'Run' })
strips('bunny', 'Bunny', 34, 44, { idle: 'Idle', jump: 'Jump.png', fall: 'Fall.png' })
strips('pig', 'AngryPig', 36, 30, { idle: 'Idle', run: 'Run', hit: 'Hit 2' })
strips('bird', 'BlueBird', 32, 32, { idle: 'Flying' })
strips('bat', 'Bat', 46, 30, { idle: 'Flying' })
strips('bee', 'Bee', 36, 34, { idle: 'Idle', attack: 'Attack' })
strips('duck', 'Duck', 36, 36, { idle: 'Idle', jump: 'Jump', fall: 'Fall' })
strips('fatBird', 'FatBird', 40, 48, { idle: 'Idle', ground: 'Ground', fall: 'Fall' })
strips('ghost', 'Ghost', 44, 30, { idle: 'Idle' })
strips('plant', 'Plant', 44, 42, { idle: 'Idle', attack: 'Attack' })
strips('trunk', 'Trunk', 64, 32, { idle: 'Idle', attack: 'Attack' })
strips('chameleon', 'Chameleon', 84, 38, { idle: 'Idle', attack: 'Attack' })
strips('turtle', 'Turtle', 44, 26, { idle: 'Idle 2', spikes: 'Idle 1' })
strips('rino', 'Rino', 52, 34, { idle: 'Idle', run: 'Run' })
strips('rock', 'Rocks', 38, 34, { idle: 'Rock1_Idle', run: 'Rock1_Run', hit: 'Rock1_Hit.png' })
strips('radish', 'Radish', 30, 38, { idle: 'Idle 1', run: 'Run' })
strips('skull', 'Skull', 52, 54, { idle: 'Idle 2', shield: 'Idle 1' })
