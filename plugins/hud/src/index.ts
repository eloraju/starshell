// Draws two status rows: the session, and under it links to the issue and pull
// request with the hints at the right. They replace Claude Code's own hint line,
// which is read here for what only it tells. Its agent list shows only when opened
// from the agent count. Events refresh what is shown; drawing only reads it, so a redraw
// starts no process.
import { atom, type EngineInterface, type On, read, type RenderElement } from 'claude-code'
import { programRunner } from '@starshell/shared/run'
import { headerEffort, hintsOf, modeLabelWidth, vimMode } from './drawn.ts'
import { line, type Snapshot } from './line.ts'
import { currentBranch, findLinks, type Link } from './links.ts'
import { displayPath } from './path.ts'
import { fit, linksRow, SEPARATOR } from './row.ts'
import { countAgents, countOthers, countShells } from './running.ts'
import { type Item, itemHints, itemRows, KEYS, press } from './selection.ts'

/** How long links are kept before the end of a turn looks them up again. */
const LINKS_FRESH_MS = 30_000
/** The columns Claude Code leaves free beside the rows. */
const MARGIN = 4

const permissionMode = atom({ plugin: 'engine', key: 'mode' } as const, '')

let snapshot: Omit<Snapshot, 'effort' | 'agents' | 'shells'> | undefined
let hasVim = false
/** The hint line and the header's model, as Claude Code last drew them. */
let hint: string | undefined
let header: string | undefined
/** The effort of the last request since the header changed, for when the header names none. */
let ran: string | undefined
/** Background shells, and tasks that are neither shells nor agents. */
let shells = 0
let others = 0
let links: Link[] = []
/** The folder and branch the links are for, and when they were looked up. */
let linksFor = { key: '', at: 0 }
/** What is selected with the keyboard, and what is in view to select. */
let selected: Item | undefined
let inView: Item[][] = []
/** Whether Claude Code draws its agent list at all, and whether it is opened. */
let hasList = false
let isListOpen = false
/** Whether the rows were drawn: without them nothing could open the agent list. */
let isDrawn = false
let running = false
let isStale = false

async function take($: EngineInterface): Promise<Omit<Snapshot, 'effort' | 'agents' | 'shells'>> {
  const [{ context }, config, settings, cwd, home, model] = await Promise.all([
    $.session.usage({ breakdown: 'summary' }),
    $.config.list(),
    $.settings.read(),
    $.session.cwd(),
    $.env.get('HOME'),
    $.session.model(),
  ])
  // With the indicator hidden, the hint line does not tell the mode.
  const isHidden = (settings.statusLine as { hideVimModeIndicator?: boolean } | undefined)?.hideVimModeIndicator === true
  hasVim = !isHidden && config.find(row => row.key === 'editor')?.value === 'vim'
  const path = await displayPath(cwd, home ?? '', programRunner($, 'git'))
  const { breakdown } = context
  return {
    model: breakdown?.modelLabel ?? model,
    isThinking: config.find(row => row.key === 'thinking')?.value !== false,
    path,
    tokens: context.tokens ?? 0,
    window: context.window,
    compactAt: breakdown?.isAutoCompactEnabled ? breakdown.autoCompactThreshold : undefined,
  }
}

/** Looks the links up when the branch changed or they are old. GitHub is slow, so nothing waits for this. */
async function refreshLinks($: EngineInterface): Promise<void> {
  const branch = await currentBranch(programRunner($, 'git'))
  const key = `${await $.session.cwd()} ${branch}`
  const at = await $.clock.now()
  if (linksFor.key === key && at - linksFor.at < LINKS_FRESH_MS) return
  if (linksFor.key !== key) links = []
  linksFor = { key, at }
  const found = await findLinks(branch, programRunner($, 'gh'))
  if (linksFor.key !== key) return // the branch changed meanwhile
  links = found
  $.ui.invalidate('ui.render')
}

/** Opens a link in the browser. `open` is macOS's command, `xdg-open` Linux's. */
async function openLink($: EngineInterface, { label, url }: Link): Promise<void> {
  for (const command of ['open', 'xdg-open']) {
    const result = await $.process.run([command, url]).catch(() => undefined)
    if (result?.exitCode === 0) return
  }
  $.ui.toast(`Could not open ${label}: ${url}`)
}

/** What the second row says at its right: Claude Code's hints, or the keys for what is selected. */
const rowHints = () => (selected === undefined ? hintsOf(hint ?? '') : itemHints(selected, isListOpen))

/**
 * Puts `/tasks` in the empty prompt, for the Enter being handled to send: that opens
 * Claude Code's tasks view in the middle of a turn too, where `$.command.run` waits
 * for the turn to end. Tells whether it is there.
 */
async function fillTasks($: EngineInterface): Promise<boolean> {
  return (await $.prompt.fill({ text: '/tasks' })).isFilled
}

/**
 * How far left of its place the hint line must start to cover the permission mode,
 * which Claude Code draws before it; the second row can then stand there. Undefined
 * where that cannot be done: outside fullscreen the mode is painted over the row.
 */
async function coverWidth($: EngineInterface, viewport: { isFullscreen?: boolean } | undefined) {
  return viewport?.isFullscreen ? modeLabelWidth(await read($, permissionMode)) : undefined
}

/** Takes a new snapshot and redraws. One at a time: a call during one makes it run once more. */
async function refresh($: EngineInterface): Promise<void> {
  isStale = true
  if (running) return
  running = true
  try {
    while (isStale) {
      isStale = false
      snapshot = await take($)
      $.ui.invalidate('ui.render')
      void refreshLinks($).catch(() => {})
    }
  } catch (error) {
    $.ui.log(`hud: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    running = false
  }
}

// A function declaration: Claude Code finds no other form in the bundle.
export function register(on: On) {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    void refresh($)
    return started
  })
  // Also after /clear, a resume and a compaction, which raise no session.start.
  on('classic.SessionStart', async ($, e, next) => {
    const result = await next(e)
    void refresh($)
    return result
  })
  on('session.measure', async ($, e, next) => {
    void refresh($)
    return next(e)
  })
  on('classic.CwdChanged', async ($, e, next) => {
    void refresh($)
    return next(e)
  })
  // /model, /effort and the settings menu.
  on('command.run', async ($, e, next) => {
    const result = await next(e)
    void refresh($)
    return result
  })
  on('config.set', async ($, e, next) => {
    const result = await next(e)
    void refresh($)
    return result
  })
  on('classic.PostModelSwitch', async ($, e, next) => {
    void refresh($)
    return next(e)
  })

  on('classic.SubagentStart', async ($, e, next) => {
    const result = await next(e)
    $.ui.invalidate('ui.render')
    return result
  })
  on('classic.SubagentStop', async ($, e, next) => {
    const result = await next(e)
    $.ui.invalidate('ui.render')
    return result
  })
  on('classic.Stop', async ($, e, next) => {
    others = countOthers(e.background_tasks ?? [])
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    const effort = e.effort === undefined ? undefined : String(e.effort)
    if (e.agentId === undefined && ran !== effort) {
      ran = effort
      $.ui.invalidate('ui.render')
    }
    return yield* next(e)
  })

  on('ui.key', { component: 'Prompt', key: KEYS }, async ($, e, next) => {
    if (selected === undefined && e.key !== 'down') return next(e)
    const { text } = await $.prompt.read()
    const { selected: moved, isTaken, opens } = press(e, selected, inView, text, isListOpen)
    const opensList = opens === 'agents' && hasList
    if (opensList) isListOpen = !isListOpen
    if (selected !== moved || opensList) {
      selected = moved
      $.ui.invalidate('ui.render')
    }
    if (opens === undefined) return isTaken ? {} : next(e)
    if (opens === 'shells' || (opens === 'agents' && !hasList)) return (await fillTasks($)) ? next(e) : {}
    const link = links[Number(opens.replace('link:', ''))]
    if (link) void openLink($, link)
    return {}
  })

  on('ui.render', { component: 'AgentRow' }, ($, e, next) =>
    isDrawn && !isListOpen ? next({ ...e, props: { ...e.props, isHidden: true } }) : next(e),
  )

  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    // Typing leaves the rows.
    if (e.props.isDraft && selected !== undefined) {
      selected = undefined
      $.ui.invalidate('ui.render')
    }
    if (hint !== e.props.hint) {
      hint = e.props.hint
      $.ui.invalidate('ui.render')
    }
    if (!isDrawn) return next(e)
    const { Box, Link, Text } = $.ui.resolve(e)
    const cover = await coverWidth($, e.viewport)
    // The second row is in the status line then, and only the permission mode stays here.
    if (cover === undefined || e.viewport === undefined) return h(Box, { height: 0 }) as RenderElement
    const width = e.viewport.columns - MARGIN
    const row = fit(links, rowHints(), width)
    return h(
      // This Box holds the row's place; the one in it takes no room beside the mode, so nothing wraps.
      Box,
      { height: 1, width: 0 },
      h(
        Box,
        // In shell mode there is no permission mode to cover.
        { position: 'absolute', left: e.props.isShellMode ? 0 : -cover, width },
        ...row.links.flatMap(({ label, url }, i) => [
          ...(i > 0 ? [h(Text, { dimColor: true }, SEPARATOR)] : []),
          h(Link, { href: url }, h(Text, { inverse: selected === `link:${i}` }, label)),
        ]),
        h(Text, null, ' '.repeat(row.gap)),
        h(Text, { dimColor: true }, row.hints),
      ),
    ) as RenderElement
  })

  on('ui.render', { component: 'Welcome' }, ($, e, next) => {
    if (e.props.isLive && header !== e.props.model) {
      header = e.props.model
      ran = undefined
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (snapshot === undefined) return next(e)
    const effort = headerEffort(header ?? '') ?? ran
    const mode = hasVim && hint !== undefined ? vimMode(hint) : undefined
    const list = await $.agent.list()
    const agents = countAgents(list)
    const hints = hintsOf(hint ?? '')
    const { columns, maxRows } = e.props
    shells = countShells(hints, agents, others) ?? shells
    hasList = list.some(({ hasRow }) => hasRow)
    // Not when the last agent ends: from the view of an ended agent, the list is the way back.
    if (!hasList) isListOpen = false
    // Otherwise the second row stands in the hint line's place.
    const hasBoth = (await coverWidth($, e.viewport)) === undefined
    inView = itemRows(agents, shells, hasBoth && maxRows < 2 ? 0 : fit(links, hints, columns).links.length)
    // A count that is gone, or a link, takes its selection with it.
    if (selected !== undefined && !inView.flat().includes(selected)) selected = undefined
    isDrawn = true
    const rows = [line({ ...snapshot, effort, agents, shells, selected }, columns, mode)]
    if (hasBoth) rows.push(linksRow(links, rowHints(), columns, selected))
    return next({ ...e, props: { ...e.props, text: rows.slice(0, Math.max(1, maxRows)).join('\n') } })
  })
}
