import { expect, test } from 'claude-code/testing'

test('/hello greets the name it is given', async $ => {
  const run = (args: string) =>
    $.command.run({
      command: 'hello',
      args,
      origin: { kind: 'composer' },
      presentation: { isFullscreen: false, columns: 120 },
    })
  expect((await run('')).text).toBe('Hello, world!')
  expect((await run('Ada')).text).toBe('Hello, Ada!')
})

test('git_current_branch is served by its handler, and a failure is its refusal', async ($, on) => {
  let out = { exitCode: 0, stdout: 'main\n', stderr: '' }
  const runs: (readonly string[])[] = []
  on('process.run', (_, e) => {
    runs.push(e.argv)
    return { value: { ...out, isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const call = () => $.tool.call({ tool: 'mcp__example-plugin__git_current_branch' })

  expect(JSON.stringify(await call())).toContain('main')
  expect(runs).toEqual([['git', 'branch', '--show-current']])

  out = { exitCode: 128, stdout: '', stderr: 'not a git repository' }
  expect(JSON.stringify(await call())).toContain('git_current_branch: not a git repository')
})
