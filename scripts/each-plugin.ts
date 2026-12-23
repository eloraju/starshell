// Runs a command once for each mod, with the mod's folder as its last
// argument: `bun scripts/each-plugin.ts claude plugin test`.
import { mods, ROOT } from './plugins.ts'

let hasFailed = false
for (const dir of mods) {
  const run = Bun.spawnSync([...process.argv.slice(2), dir], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] })
  if (run.exitCode !== 0) hasFailed = true
}
if (hasFailed) process.exit(1)
