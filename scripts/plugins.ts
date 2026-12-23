// The plugins this repository serves, read from the marketplace file.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import marketplace from '../.claude-plugin/marketplace.json'

export const ROOT = join(import.meta.dir, '..')

/** The folder of each plugin, relative to the root. */
export const plugins = marketplace.plugins.map(p => p.source)

/** The plugins that have a mod; the others hold only skills or agents. */
export const mods = plugins.filter(dir => existsSync(join(ROOT, dir, 'src/index.ts')))
