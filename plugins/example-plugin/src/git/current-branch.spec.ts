import { expect, test } from 'bun:test'
import { CommandError, Gh, Git, type Run } from '@starshell/shared'
import { Context, Effect } from 'effect'
import { tool } from './current-branch.ts'

const run = (git: Run) =>
  Effect.runPromise(tool.run({}, {}).pipe(Effect.provide(Context.make(Git, git).pipe(Context.add(Gh, git)))))

test('returns the branch name', async () => {
  expect(JSON.parse(await run(() => Effect.succeed('main\n')))).toEqual({ branch: 'main' })
})

test('refuses on a detached HEAD, and with what git said when git fails', async () => {
  await expect(run(() => Effect.succeed('\n'))).rejects.toThrow('HEAD is detached')
  const failed = new CommandError({ reason: 'exit', exitCode: 128, message: 'not a git repository' })
  await expect(run(() => Effect.fail(failed))).rejects.toThrow('not a git repository')
})
