import { expect, test } from 'bun:test'
import { linksRow } from './row.ts'

const links = [
  { label: 'Issue #7', url: 'https://github.com/o/r/issues/7' },
  { label: 'PR #12', url: 'https://github.com/o/r/pull/12' },
]
/** The row without its styles and link addresses. */
const row = (width: number, hints = '← for agents', of = links) =>
  linksRow(of, hints, width).replace(/\x1b\]8;;.*?\x1b\\/g, '').replace(/\x1b\[[\d;]*m/g, '')

test('links are on the left, and the hints end at the right edge', () => {
  expect(row(60)).toBe(`Issue #7 · PR #12${' '.repeat(31)}← for agents`)
  expect(row(30, '1 shell', [])).toBe(`${' '.repeat(23)}1 shell`)
  expect(row(60, '')).toBe('Issue #7 · PR #12')
})

test('when narrow, the hints go first, then the last link', () => {
  expect(row(31)).toBe('Issue #7 · PR #12  ← for agents')
  expect(row(30)).toBe('Issue #7 · PR #12')
  expect(row(16)).toBe('Issue #7')
  expect(row(3)).toBe('')
})

test('links are clickable', () => {
  expect(linksRow(links, '', 60)).toContain('\x1b]8;;https://github.com/o/r/pull/12\x1b\\PR #12\x1b]8;;\x1b\\')
})

test('only the selected link is highlighted', () => {
  const drawn = linksRow(links, '1 shell', 60, 'link:1')
  expect(drawn).toContain('\x1b[7m\x1b]8;;https://github.com/o/r/pull/12\x1b\\PR #12\x1b]8;;\x1b\\\x1b[0m')
  expect(drawn.match(/\x1b\[7m/g)).toHaveLength(1)
  expect(linksRow(links, '1 shell', 60, 'shells')).not.toContain('\x1b[7m')
})
