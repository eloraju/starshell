// The status line as text: everything here is a pure function of the snapshot.
import stringWidth from 'string-width'
import type { Item } from './selection.ts'

/** What the line shows. */
export type Snapshot = {
  /** The model's display name. */
  model: string
  isThinking: boolean
  /** Absent for a model without effort, and until it is known. */
  effort?: string
  path: string
  /** Input tokens of the last response; 0 before the first. */
  tokens: number
  /** The model's full context window. */
  window: number
  /** The token count at which auto-compaction runs; absent when it is off. */
  compactAt?: number
  /** Subagents and background shells that run now. */
  agents?: number
  shells?: number
  /** What is selected with the keyboard; a count here is highlighted. */
  selected?: Item
}

const BAR_WIDTH = 12

const VIM_MODES: Record<string, { label: string; color: string }> = {
  NORMAL: { label: 'N', color: '1;33' }, // yellow
  INSERT: { label: 'I', color: '1;32' }, // green
  VISUAL: { label: 'V', color: '1;31' }, // red
  'VISUAL LINE': { label: 'VL', color: '1;31' },
}

export const style = (codes: string, text: string) => `\x1b[${codes}m${text}\x1b[0m`

/** 842 -> 842, 8421 -> 8.42k, 84213 -> 84k, 1250000 -> 1.25m, 1000000 -> 1m */
export function formatTokens(n: number): string {
  if (n < 1000) return `${n}`
  if (n < 9995) return `${(n / 1000).toFixed(2).replace('.00', '')}k`
  if (n < 999_500) return `${Math.round(n / 1000)}k`
  return `${(n / 1_000_000).toFixed(2).replace('.00', '')}m`
}

/** A bar with the percentage drawn inside it and a line at `markerPct`. */
export function contextBar(pct: number, markerPct = 100): string {
  const label = `${Math.round(pct)}%`
  const marker = markerPct < 100 ? Math.floor((markerPct * BAR_WIDTH) / 100) : -1
  let start = Math.floor((BAR_WIDTH - label.length) / 2)
  // Keep the label clear of the line.
  if (marker >= start && marker < start + label.length) start = marker + 1
  const cells = label.padStart(start + label.length).padEnd(BAR_WIDTH)
  const filled = Math.round((pct * BAR_WIDTH) / 100)
  return [...cells]
    .map((char, i) => {
      const isFilled = i < filled
      if (i === marker) return style(isFilled ? '1;93;45' : '1;93;100', '│')
      return style(isFilled ? '1;30;45' : '0;97;100', char) // black on magenta, white on grey
    })
    .join('')
}

/** `<left>   <path, centered>   <context, right-aligned>` in `width` columns. */
export function line(snapshot: Snapshot, width: number, vimMode = ''): string {
  const { model, isThinking, effort, path, tokens, window, compactAt, agents = 0, shells = 0, selected } = snapshot

  const left: string[] = []
  const vim = VIM_MODES[vimMode]
  if (vim) left.push(style(vim.color, `[${vim.label}]`))
  left.push(style('1;34', model))
  if (!isThinking) left.push(style('2;34', '(no thinking)'))
  else if (effort) left.push(style('2;34', `(${effort})`))
  if (agents > 0) left.push(style(selected === 'agents' ? '0;7;36' : '0;36', `${agents} ${agents === 1 ? 'agent' : 'agents'}`))
  if (shells > 0) left.push(style(selected === 'shells' ? '0;7;33' : '0;33', `${shells} ${shells === 1 ? 'shell' : 'shells'}`))
  const leftText = left.join(' ')

  const bar = contextBar((tokens / window) * 100, compactAt && (compactAt / window) * 100)
  const context = `${bar} ${style('0;35', `${formatTokens(tokens)}/${formatTokens(window)}`)}`

  const leftWidth = stringWidth(leftText)
  const pathWidth = stringWidth(path)
  // Don't let the centered path run into the left side.
  const pathStart = Math.max(Math.floor((width - pathWidth) / 2), leftWidth + 1)
  const gap = Math.max(1, width - pathStart - pathWidth - stringWidth(context))
  return leftText + ' '.repeat(pathStart - leftWidth) + style('0;36', path) + ' '.repeat(gap) + context
}
