export const heroes = {
  frog: '忍者蛙',
  pink: '粉红侠',
  virtual: '蓝星人',
  mask: '面具客',
}
export type Hero = keyof typeof heroes
export function isHero(id: unknown): id is Hero {
  return typeof id === 'string' && Object.hasOwn(heroes, id)
}
export function heroKey(hero: Hero, pose: string) {
  return 'hero/' + hero + '/' + pose
}
