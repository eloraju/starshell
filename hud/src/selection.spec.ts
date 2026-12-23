import { expect, test } from 'bun:test'
import { type Item, itemHints, itemRows, press } from './selection.ts'

const DOWN = { key: 'down', action: 'history:next' }
const ENTER = { key: 'return', action: 'chat:submit' }
const key = (name: string) => ({ key: name })
const LINKS = itemRows(0, 0, 2)
const ALL = itemRows(2, 1, 2)

test('a count of zero and an empty row cannot be selected', () => {
  expect(ALL).toEqual([['agents', 'shells'], ['link:0', 'link:1']])
  expect(itemRows(0, 1, 0)).toEqual([['shells']])
  expect(itemRows(0, 0, 0)).toEqual([])
})

test('down goes through the rows, and stays in the last', () => {
  expect(press(DOWN, undefined, ALL, '')).toEqual({ selected: 'agents', isTaken: true })
  expect(press(DOWN, 'shells', ALL, '')).toEqual({ selected: 'link:0', isTaken: true })
  expect(press(DOWN, 'link:1', ALL, '')).toEqual({ selected: 'link:1', isTaken: true })
  expect(press(DOWN, undefined, LINKS, '')).toEqual({ selected: 'link:0', isTaken: true })
  expect(press(DOWN, undefined, [], '')).toEqual({ isTaken: false })
})

test('with the agent list open, down goes on to it from the agent count and the last row', () => {
  expect(press(DOWN, 'agents', ALL, '', true)).toEqual({ isTaken: false })
  expect(press(DOWN, 'link:1', ALL, '', true)).toEqual({ isTaken: false })
  expect(press(DOWN, 'shells', ALL, '', true)).toEqual({ selected: 'link:0', isTaken: true })
})

test("down within Claude Code's own rows is left to them", () => {
  expect(press({ key: 'down', action: 'footer:down' }, undefined, ALL, '')).toEqual({ isTaken: false })
})

test('left and right stay in the row', () => {
  const moved = (name: string, from: Item) => press(key(name), from, ALL, '').selected
  expect([moved('right', 'agents'), moved('right', 'shells'), moved('right', 'link:1')]).toEqual(['shells', 'shells', 'link:1'])
  expect([moved('left', 'shells'), moved('left', 'agents'), moved('left', 'link:0')]).toEqual(['agents', 'agents', 'link:0'])
})

test('up goes back a row, and leaves from the first', () => {
  expect(press(key('up'), 'link:1', ALL, '')).toEqual({ selected: 'agents', isTaken: true })
  expect(press(key('up'), 'shells', ALL, '')).toEqual({ isTaken: true })
  expect(press(key('up'), 'link:1', LINKS, '')).toEqual({ isTaken: true })
})

test('enter opens and escape leaves; the agent count stays selected, to close its list', () => {
  expect(press(ENTER, 'link:1', ALL, '')).toEqual({ isTaken: true, opens: 'link:1' })
  expect(press(ENTER, 'shells', ALL, '')).toEqual({ isTaken: true, opens: 'shells' })
  expect(press(ENTER, 'agents', ALL, '')).toEqual({ selected: 'agents', isTaken: true, opens: 'agents' })
  expect(press(key('escape'), 'link:1', ALL, '')).toEqual({ isTaken: true })
})

test('a prompt with text keeps its keys, and so do keys with a modifier', () => {
  expect(press(ENTER, 'shells', ALL, 'a question')).toEqual({ isTaken: false })
  expect(press(DOWN, undefined, ALL, 'a question')).toEqual({ isTaken: false })
  expect(press({ ...ENTER, shift: true }, 'shells', ALL, '')).toEqual({ isTaken: false })
})

test('without a selection, or with one no longer in view, other keys go on', () => {
  for (const name of ['up', 'left', 'right', 'return', 'escape']) {
    expect(press(key(name), undefined, ALL, '')).toEqual({ isTaken: false })
    expect(press(key(name), 'agents', LINKS, '')).toEqual({ isTaken: false })
  }
})

test('the hints tell what enter does', () => {
  expect(itemHints('agents', false)).toBe('enter to show agents')
  expect(itemHints('agents', true)).toStartWith('enter to hide agents')
  expect(itemHints('shells', false)).toContain('background tasks')
  expect(itemHints('link:0', false)).toContain('enter to open')
})
