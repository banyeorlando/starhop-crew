import { classicEntry } from '../classic.ts'
import type { CourseEntry } from '../schema.ts'
import { leaders } from './showdownBosses.ts'
import { endurance } from './showdownSurvival.ts'
import { bossRoutes, survivalRoutes } from './showdownRoutes.ts'

export const survival: CourseEntry[] = [
  classicEntry(8),
  ...endurance.map((level, i) => ({ level, route: survivalRoutes[i] })),
]

export const bosses: CourseEntry[] = [
  classicEntry(14),
  ...leaders.map((level, i) => ({ level, route: bossRoutes[i] })),
]
