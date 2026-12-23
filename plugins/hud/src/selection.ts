// Moving through the two rows with the keyboard, as in Claude Code's own rows
// under the prompt.

/** The keys that `press` knows. */
export const KEYS = ['down', 'up', 'left', 'right', 'return', 'escape']

export type Key = { key: string; action?: string; ctrl?: true; shift?: true; meta?: true }

/** What can be selected: a count in the first row, or a link in the second by its place. */
export type Item = 'agents' | 'shells' | `link:${number}`

export type Press = {
  /** The item selected afterwards, if any. */
  selected?: Item
  /** Whether the key is used up here; otherwise it goes on to Claude Code. */
  isTaken: boolean
  /** The item to open. */
  opens?: Item
}

/** The items in view, by row. A row without any is left out. */
export function itemRows(agents: number, shells: number, links: number): Item[][] {
  const counts: Item[] = []
  if (agents > 0) counts.push('agents')
  if (shells > 0) counts.push('shells')
  return [counts, Array.from({ length: links }, (_, i): Item => `link:${i}`)].filter(row => row.length > 0)
}

/**
 * What a key does at the prompt with the items of `rows` in view. A prompt with
 * text in it keeps every key, Enter above all. `isListOpen` tells whether the
 * agent list is shown: down from the agent count then goes on to it.
 */
export function press(e: Key, selected: Item | undefined, rows: readonly Item[][], draft: string, isListOpen = false): Press {
  if (draft !== '' || e.ctrl || e.shift || e.meta) return { isTaken: false }
  const y = selected === undefined ? -1 : rows.findIndex(row => row.includes(selected))
  const row = rows[y]
  if (selected === undefined || row === undefined) {
    // What down is bound to at the prompt; within Claude Code's own rows it is something else.
    const first = e.key === 'down' && e.action === 'history:next' ? rows[0]?.[0] : undefined
    return first === undefined ? { isTaken: false } : { selected: first, isTaken: true }
  }
  const x = row.indexOf(selected)
  switch (e.key) {
    case 'left':
      return { selected: row[x - 1] ?? selected, isTaken: true }
    case 'right':
      return { selected: row[x + 1] ?? selected, isTaken: true }
    case 'return':
      // The agent list opens below, so its count stays selected to close it again.
      return { ...(selected === 'agents' && { selected }), isTaken: true, opens: selected }
    case 'up':
      return { selected: rows[y - 1]?.[0], isTaken: true }
    case 'escape':
      return { isTaken: true }
    default: {
      // Below the last row is the agent list, when it is open. Otherwise down would
      // select the background tasks in Claude Code's hint line, which is not drawn.
      const below = selected === 'agents' && isListOpen ? undefined : rows[y + 1]?.[0]
      if (below !== undefined) return { selected: below, isTaken: true }
      return isListOpen ? { isTaken: false } : { selected, isTaken: true }
    }
  }
}

/** What the hints say while `selected` is selected. */
export function itemHints(selected: Item, isListOpen: boolean): string {
  // The first down is spent on the background tasks in the hint line, which is not drawn.
  if (selected === 'agents') return isListOpen ? 'enter to hide agents · ↓↓ to select one' : 'enter to show agents'
  if (selected === 'shells') return 'enter to view background tasks'
  return '←/→ to select · enter to open'
}
