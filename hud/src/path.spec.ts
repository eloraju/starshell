import { expect, test } from 'bun:test'
import { displayPath } from './path.ts'

const show = (cwd: string, root?: string) =>
  displayPath(cwd, '/home/ada', async () => {
    if (root === undefined) throw new Error('not a git repository')
    return `${root}\n`
  })

test('in a repository, its name and the path inside it', async () => {
  expect(await show('/home/ada/code/app/src/ui', '/home/ada/code/app')).toBe('app/src/ui')
  expect(await show('/home/ada/code/app', '/home/ada/code/app')).toBe('app')
})

test('elsewhere, the path with the home folder as ~', async () => {
  expect(await show('/home/ada')).toBe('~')
  expect(await show('/home/ada/notes')).toBe('~/notes')
  expect(await show('/home/adam')).toBe('/home/adam')
})
