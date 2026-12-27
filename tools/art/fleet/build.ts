import { mkdirSync } from 'node:fs'
import { scenery } from './scenery.ts'
import { items } from './items.ts'

mkdirSync(new URL('../../../public/assets/original/fleet/', import.meta.url), { recursive: true })
scenery()
items()
