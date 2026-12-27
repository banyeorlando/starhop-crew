import { classicEntry } from '../classic.ts'
import type { CourseEntry } from '../schema.ts'
import * as trail from './travelTrails.ts'
import * as tower from './travelTowers.ts'
import { spires } from './travelSpires.ts'
import { coasts } from './travelCoasts.ts'
import { longRoutes } from './travelLongRoutes.ts'
import { travelRoutes } from './travelRoutes.ts'

export const trails: CourseEntry[] = [
  classicEntry(0),
  classicEntry(3),
  { level: trail.windport, route: travelRoutes.windport },
  classicEntry(6),
  { level: trail.frostlock, route: travelRoutes.frostlock },
  classicEntry(10),
  { level: trail.canopy, route: travelRoutes.canopy },
  classicEntry(12),
  { level: trail.tide, route: travelRoutes.tide },
  { level: trail.substation, route: travelRoutes.substation },
  { level: trail.caldera, route: travelRoutes.caldera },
  { level: trail.thunderRun, route: travelRoutes.thunderRun },
  ...coasts.map((level) => ({ level, route: longRoutes[level.name] })),
]

export const towers: CourseEntry[] = [
  classicEntry(4),
  { level: tower.geyser, route: travelRoutes.geyser },
  classicEntry(7),
  { level: tower.ivy, route: travelRoutes.ivy },
  { level: tower.relay, route: travelRoutes.relay },
  classicEntry(13),
  { level: tower.stacks, route: travelRoutes.stacks },
  { level: tower.molten, route: travelRoutes.molten },
  { level: tower.glacier, route: travelRoutes.glacier },
  { level: tower.cyclone, route: travelRoutes.cyclone },
  { level: tower.pendulum, route: travelRoutes.pendulum },
  { level: tower.zenith, route: travelRoutes.zenith },
  ...spires.map((level) => ({ level, route: longRoutes[level.name] })),
]
