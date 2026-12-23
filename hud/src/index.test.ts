import { expect, mock, test } from 'claude-code/testing'

const COMMAND = { args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } } as const

/** Stands in for the session, whose values the test changes, and draws the line. */
function standIn($: any, on: any) {
  const now = { settings: {} as Record<string, unknown>, thinking: true, header: 'Opus 5.6 with medium effort', hint: '-- INSERT -- (shift+tab to cycle)', tokens: undefined as number | undefined, runs: 0, branch: 'feat/7-x', agents: [] as string[] }
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/ada' })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      rateLimits: [],
      context: {
        window: 200_000,
        tokens: now.tokens,
        breakdown: { modelLabel: 'Opus 5.6', isAutoCompactEnabled: true, autoCompactThreshold: 167_000 },
      },
    },
  }))
  on('config.list', () => ({ value: [{ key: 'thinking', value: now.thinking }, { key: 'editor', value: 'vim' }] }))
  on('settings.read', () => ({ value: now.settings }))
  on('session.cwd', () => ({ value: '/code/app/src' }))
  on('agent.list', () => ({ value: now.agents.map(status => ({ status, hasRow: true })) }))
  on('session.model', () => ({ value: 'claude-opus-5-6' }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    now.runs++
    const issue = { number: 7, url: 'https://github.com/o/r/issues/7' }
    const pr = { number: 12, url: 'https://github.com/o/r/pull/12', state: 'OPEN', isDraft: false, closingIssuesReferences: [issue] }
    const stdout = e.argv.includes('branch') ? now.branch : e.argv[0] === 'git' ? '/code/app' : now.branch === 'main' ? '' : JSON.stringify(pr)
    return { value: { exitCode: stdout ? 0 : 1, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('command.run', () => ({ text: '' }))
  on('session.measure', (_: unknown, e: { changed: unknown }) => ({ changed: e.changed }))

  // The hook passes its text on to Claude Code's own drawing: this stands there.
  let passedOn: string | null = null
  on('ui.render', { component: 'StatusLine' }, (_: unknown, e: any, next: any) => {
    passedOn = e.props.text
    return next(e)
  })
  const drawn = async (text: string | null = null, maxRows = 5): Promise<string> => {
    await clock.settle()
    const show = async (component: string, props: object) =>
      (await $.ui.mount({ plugin: 'hud', surface: 'terminal', component, props })).unmount()
    await show('Welcome', { version: '2', model: now.header, plan: '', cwd: '', agent: null, isLive: true })
    await show('PromptHint', { isDraft: false, isWorking: false, hint: now.hint })
    const props = { text, isManaged: false, isWorking: false, maxRows, columns: 100 }
    const ui = await $.ui.mount({ plugin: 'hud', surface: 'terminal', component: 'StatusLine', props })
    await ui.unmount()
    return (passedOn ?? '').replace(/\x1b\]8;;.*?\x1b\\/g, '').replace(/\x1b\[[\d;]*m/g, '')
  }
  const start = () => $.session.start({ cwd: '/code/app/src', surface: 'terminal', isInteractive: true })
  return { now, clock, drawn, start }
}

test('draws the session, and follows its settings and tokens', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  const first = await drawn()
  expect(first).toContain('[I] Opus 5.6 (medium) ')
  expect(first).toContain(' app/src ')
  expect(first).toContain('0/200k')

  now.tokens = 84_213
  now.thinking = false
  await $.session.measure({ context: { window: 200_000, tokens: now.tokens }, rateLimits: [], changed: ['context'] })
  const last = await drawn()
  expect(last).toContain('(no thinking)')
  expect(last).toContain('84k/200k')
})

test('follows the vim mode and the effort as Claude Code draws them', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  now.hint = '(shift+tab to cycle)'
  now.header = 'Opus 5.6 with max effort'
  expect(await drawn()).toContain('[N] Opus 5.6 (max) ')
  now.header = 'Opus 5.6' // as after /effort auto
  expect(await drawn()).toContain('[N] Opus 5.6  ')
})

test('shows no vim mode when its indicator is hidden, and replaces a statusLine command', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  now.settings = { statusLine: { type: 'command', command: 'x', hideVimModeIndicator: true } }
  await start()
  const line = await drawn('my old line')
  expect(line).toContain('Opus 5.6 (medium)')
  expect(line).not.toContain('[')
  expect(line).not.toContain('my old line')
})

test('a redraw starts no process', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  await drawn()
  const before = now.runs
  await drawn()
  await drawn()
  expect(now.runs).toBe(before)
})

test('the second row has the hints but not the permission mode, where there is room for it', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  now.hint = '-- INSERT -- 1 shell'
  const rows = (await drawn()).split('\n')
  expect(rows).toHaveLength(2)
  expect(rows[1]).toMatch(/^Issue #7 · PR #12 +1 shell$/)
  expect((await drawn(null, 1)).split('\n')).toHaveLength(1)
})

test("the second row takes the hint line's place in fullscreen, unless permissions are bypassed", async ($, on) => {
  const { clock, drawn, start } = standIn($, on)
  let mode = 'plan'
  on('state.get', { plugin: 'engine', key: 'mode' }, () => ({ value: { value: mode, version: 1 } }))
  await start()
  await drawn()
  await clock.settle()
  const hintLine = async (isFullscreen: boolean) => {
    const ui = await $.ui.mount({
      plugin: 'hud',
      surface: 'terminal',
      component: 'PromptHint',
      props: { isDraft: false, isWorking: false, hint: '-- INSERT -- 1 shell' },
      viewport: { columns: 100, rows: 40, isFullscreen },
    })
    const tree = JSON.stringify(await ui.drawn())
    await ui.unmount()
    return tree
  }
  const covering = await hintLine(true)
  expect(covering).toContain('"left":-17')
  expect(covering).toContain('PR #12')
  expect(covering).toContain('1 shell')
  expect(await hintLine(false)).not.toContain('1 shell')
  mode = 'bypassPermissions'
  expect(await hintLine(true)).not.toContain('PR #12')
})

test('links to the pull request and issue, and follows the branch', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  expect(await drawn()).toContain('Issue #7 · PR #12')
  now.branch = 'main'
  await $.command.run({ command: 'x', ...COMMAND })
  expect(await drawn()).not.toMatch(/Issue|PR/)
})

test('counts running agents and shells, also while the hints show something else', async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  await start()
  now.agents = ['running', 'running', 'completed']
  now.hint = '-- INSERT -- 3 background tasks'
  expect(await drawn()).toContain('(medium) 2 agents 1 shell ')
  now.hint = '-- INSERT -- ↑/↓ to select'
  expect(await drawn()).toContain('2 agents 1 shell ')
  now.agents = []
  now.hint = '-- INSERT -- (shift+tab to cycle)'
  expect(await drawn()).not.toMatch(/agent|shell/)
})

test("Claude Code's agent list is hidden until it is opened, but not before the rows are drawn", async ($, on) => {
  const { now, drawn, start } = standIn($, on)
  let isHidden: boolean | undefined
  on('ui.render', { component: 'AgentRow' }, (_: unknown, e: any, next: any) => {
    isHidden = e.props.isHidden
    return next(e)
  })
  const row = async () => {
    const props = { id: 'a1', status: 'running', hasRow: true, rowIds: ['a1'], isHidden: false } as any
    await (await $.ui.mount({ plugin: 'hud', surface: 'terminal', component: 'AgentRow', props })).unmount()
    return isHidden
  }
  expect(await row()).toBe(false)
  now.agents = ['running']
  await start()
  await drawn()
  expect(await row()).toBe(true)
})
