// Bundles each mod, with its packages and what it uses of shared/, into
// hooks/dist/index.js. The bundle is committed, because installing a plugin
// runs no build. With --check it writes nothing and fails on a stale bundle.
import { join } from 'node:path'
import { mods, ROOT } from './plugins.ts'

const isCheck = process.argv.includes('--check')
let isStale = false

for (const dir of mods) {
  const built = await Bun.build({
    entrypoints: [join(ROOT, dir, 'src/index.ts')],
    root: ROOT,
    target: 'browser', // a mod has no Node APIs
    external: ['claude-code'],
  })
  const code = await built.outputs[0]!.text()
  const file = Bun.file(join(ROOT, dir, 'hooks/dist/index.js'))
  if (!isCheck) {
    await Bun.write(file, code)
    console.log(`built ${dir}`)
  } else if (!(await file.exists()) || (await file.text()) !== code) {
    console.error(`${dir}: hooks/dist/index.js is out of date; run \`bun run build\``)
    isStale = true
  }
}

if (isStale) process.exit(1)
