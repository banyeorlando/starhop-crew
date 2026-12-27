import { classicEntry } from '../classic.ts'
import type { CourseEntry } from '../schema.ts'
import { leaders } from './showdownBosses.ts'
import { circuit } from './showdownCircuit.ts'
import { endurance } from './showdownSurvival.ts'
import { gauntlet } from './showdownGauntlet.ts'
import { bossRoutes, circuitRoutes, survivalRoutes, gauntletRoutes } from './showdownRoutes.ts'

export const survival: CourseEntry[] = [
  classicEntry(8),
  ...endurance.map((level, i) => ({ level, route: survivalRoutes[i] })),
  ...gauntlet.map((level, i) => ({ level, route: gauntletRoutes[i] })),
]

export const bosses: CourseEntry[] = [
  classicEntry(14),
  ...leaders.map((level, i) => ({ level, route: bossRoutes[i] })),
  ...circuit.map((level, i) => ({ level, route: circuitRoutes[i] })),
]
