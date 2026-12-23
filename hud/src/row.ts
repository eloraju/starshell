// The second row of the status line: links on the left, and Claude Code's
// hints on the right.
import stringWidth from 'string-width'
import { style } from './line.ts'
import type { Link } from './links.ts'
import type { Item } from './selection.ts'

export const SEPARATOR = ' · '

const linksWidth = (links: readonly Link[]) =>
  links.reduce((sum, { label }) => sum + stringWidth(label), 0) + SEPARATOR.length * Math.max(0, links.length - 1)

/** Fits the row in `width` columns, which it fills. When it is too narrow the hints go first, then the last links. */
export function fit(links: readonly Link[], hints: string, width: number) {
  const free = width - linksWidth(links)
  if (hints !== '' && free >= stringWidth(hints) + 2) return { links, hints, gap: free - stringWidth(hints) }
  let shown = links
  while (shown.length > 0 && linksWidth(shown) > width) shown = shown.slice(0, -1)
  return { links: shown, hints: '', gap: width - linksWidth(shown) }
}

const drawLink = ({ label, url }: Link) => `\x1b]8;;${url}\x1b\\${label}\x1b]8;;\x1b\\`

/** The row in `width` columns, with the link that is `selected` highlighted. */
export function linksRow(links: readonly Link[], hints: string, width: number, selected?: Item): string {
  const row = fit(links, hints, width)
  return (
    row.links.map((link, i) => (`link:${i}` === selected ? style('7', drawLink(link)) : drawLink(link))).join(style('2', SEPARATOR)) +
    (row.hints ? ' '.repeat(row.gap) + style('2', row.hints) : '')
  )
}
