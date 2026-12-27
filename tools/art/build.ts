import { launcherIcons } from './icons.ts'
import { postcards } from './postcards.ts'
import { title } from './title.ts'
import { grove } from './grove.ts'
import { valley } from './valley.ts'
import { objects } from './objects.ts'
import { regions } from '../../src/game/schema.ts'

title()
launcherIcons()
objects()
for (let theme = 0; theme <= regions.length; theme++) {
  valley(theme)
  grove(theme)
}
await postcards()
