import { expect, test } from 'bun:test'
import { Context, Effect, Schema } from 'effect'
import { engineRunners, Gh, Git } from './runners.ts'
import { defineTool } from './tool.ts'

const none = Context.make(Git, () => Effect.succeed('')).pipe(Context.add(Gh, () => Effect.succeed('')))

const tool = defineTool({
  name: 'pr_double',
  description: 'Doubles a PR number.',
  input: { pr: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)) },
  handler: ({ pr }) => Effect.succeed({ doubled: pr * 2 }),
})
const run = (input: unknown) => Effect.runPromise(tool.run(input, {}).pipe(Effect.provide(none)))

test('the model sees an object schema, also for a tool without input', () => {
  expect(tool.inputSchema).toMatchObject({ type: 'object', required: ['pr'], additionalProperties: false })
  const empty = defineTool({ name: 'x', description: 'x', input: {}, handler: () => Effect.succeed('') })
  expect(empty.inputSchema).toEqual({ type: 'object', properties: {}, additionalProperties: false })
})

test('the input is checked, and the fields the engine adds are ignored', async () => {
  expect(JSON.parse(await run({ pr: 2, tool: 'mcp__x__pr_double' }))).toEqual({ doubled: 4 })
  await expect(run({ pr: 0 })).rejects.toThrow('["pr"]')
})

test('a runner says why a run gave no usable output', async () => {
  const fail = (process: () => Promise<any>) =>
    Effect.runPromise(Context.get(engineRunners({ process: { run: process } }), Git)(['status']).pipe(Effect.flip))
  const ran = { exitCode: 0, stdout: 'a', stderr: '' }
  expect(await fail(async () => ({ ...ran, exitCode: 128, stderr: 'no repo\n' }))).toMatchObject({ reason: 'exit', exitCode: 128, message: 'no repo' })
  expect(await fail(async () => ({ ...ran, isStdoutTruncated: true }))).toMatchObject({ reason: 'cut' })
  expect(await fail(async () => { throw new Error('timed out') })).toMatchObject({ reason: 'stopped' })
})
