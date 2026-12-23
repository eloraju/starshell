// What runs in the background, as far as Claude Code tells a mod.

/** A subagent that has not ended; `idle` is a teammate waiting for a message. */
export function countAgents(agents: readonly { status: string }[]): number {
  return agents.filter(({ status }) => ['pending', 'running', 'waiting'].includes(status)).length
}

/** Background tasks that are neither shells nor subagents, such as monitors. */
export function countOthers(tasks: readonly { type: string }[]): number {
  return tasks.filter(({ type }) => type !== 'shell' && type !== 'subagent').length
}

/**
 * The shells in the hints: `2 shells`, or what is left of `3 background tasks`
 * without the agents and others. Undefined while the hints show something else
 * in that place, which says nothing about the shells.
 */
export function countShells(hints: string, agents: number, others: number): number | undefined {
  if (/^(! for shell mode|↑\/↓ to select|enter to view)/.test(hints)) return undefined
  const shells = /\b(\d+) shells?\b/.exec(hints)?.[1]
  if (shells !== undefined) return Number(shells)
  const tasks = /\b(\d+) background tasks?\b/.exec(hints)?.[1]
  return tasks === undefined ? 0 : Math.max(0, Number(tasks) - agents - others)
}
