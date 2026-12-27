// Coordinates in each grove texture, shared by the paint script and Phaser.
export const frames = {
  tree: [0, 0, 160, 144],
  canopy: [160, 0, 160, 112],
  bush: [320, 0, 96, 56],
  thicket: [416, 0, 96, 56],
  shrub: [320, 56, 64, 32],
  daisy: [384, 56, 32, 32],
  mushroom: [416, 56, 32, 32],
  tulip: [448, 56, 32, 32],
  sprout: [480, 56, 32, 32],
  vine: [320, 96, 32, 80],
  ivy: [352, 96, 64, 80],
  fringe: [416, 96, 96, 56],
  tufts: [0, 144, 128, 16],
  hedge: [0, 160, 256, 96],
  sapling: [160, 112, 96, 48],
  fern: [256, 112, 64, 48],
  willow: [256, 160, 64, 96],
} as const
export type Plant = keyof typeof frames
