import { mkdirSync } from 'node:fs'
import { whaleSheet } from './whale.ts'
import { poster } from './poster.ts'
import { vistas } from './vistas.ts'
import { fixtures, tiles } from './objects.ts'
import { rims } from './rims.ts'
import { prizes } from './treasures.ts'
import { surges } from './surges.ts'
import { trialArt } from './trials.ts'
import { drawHorizons } from './horizons.ts'

mkdirSync(new URL('../../../public/assets/original/bay/', import.meta.url), { recursive: true })
whaleSheet()
poster()
vistas()
fixtures()
tiles()
rims()
prizes()
surges()
trialArt()
drawHorizons()
