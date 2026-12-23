import { expect, test } from 'bun:test'
import { contextBar, formatTokens, line, type Snapshot } from './line.ts'

const plain = (text: string) => text.replace(/\x1b\[[\d;]*m/g, '')
const snapshot: Snapshot = { model: 'Opus 5.6', isThinking: true, effort: 'high', path: 'repo/src', tokens: 84_213, window: 200_000, compactAt: 167_000 }

test('tokens are shortened', () => {
  expect([842, 8421, 84_213, 1_250_000, 1_000_000].map(formatTokens)).toEqual(['842', '8.42k', '84k', '1.25m', '1m'])
})

test('the bar holds the percentage, and moves it clear of the line', () => {
  expect(plain(contextBar(42))).toBe('    42%     ')
  expect(plain(contextBar(42, 83.5))).toBe('    42%   │ ')
  expect(plain(contextBar(20, 40))).toBe('    │20%    ')
})

test('the path is centered and the context ends at the right edge', () => {
  const drawn = plain(line(snapshot, 80))
  expect(drawn).toHaveLength(80)
  expect(drawn).toStartWith('Opus 5.6 (high) ')
  expect(drawn.indexOf('repo/src')).toBe(36)
  expect(drawn).toEndWith('│  84k/200k')
})

test('thinking that is off replaces the effort, and a vim mode comes first', () => {
  expect(plain(line({ ...snapshot, isThinking: false }, 80, 'VISUAL LINE'))).toStartWith('[VL] Opus 5.6 (no thinking) ')
  expect(plain(line(snapshot, 80, 'some other output'))).toStartWith('Opus 5.6 ')
})

test('a narrow terminal keeps the parts apart', () => {
  expect(plain(line(snapshot, 10))).toStartWith('Opus 5.6 (high) repo/src     42%')
})

test('running agents and shells follow the model', () => {
  expect(plain(line({ ...snapshot, agents: 2, shells: 1 }, 100))).toStartWith('Opus 5.6 (high) 2 agents 1 shell ')
  expect(plain(line({ ...snapshot, agents: 1, shells: 0 }, 100))).toStartWith('Opus 5.6 (high) 1 agent  ')
})

test('the selected count is highlighted', () => {
  const drawn = line({ ...snapshot, agents: 2, shells: 1, selected: 'shells' }, 100)
  expect(drawn).toContain('\x1b[0;7;33m1 shell\x1b[0m')
  expect(drawn).toContain('\x1b[0;36m2 agents\x1b[0m')
})
