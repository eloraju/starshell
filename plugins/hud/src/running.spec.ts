import { expect, test } from 'bun:test'
import { countAgents, countOthers, countShells } from './running.ts'

test('agents count until they end', () => {
  expect(countAgents(['pending', 'running', 'waiting', 'idle', 'completed', 'failed', 'killed'].map(status => ({ status })))).toBe(3)
})

test('shells are read from the hints', () => {
  expect(countShells('1 shell', 0, 0)).toBe(1)
  expect(countShells('esc to interrupt · 12 shells', 2, 0)).toBe(12)
  expect(countShells('(shift+tab to cycle) · ← for agents', 2, 0)).toBe(0)
})

test('mixed tasks leave out the agents and the other kinds', () => {
  const others = countOthers([{ type: 'shell' }, { type: 'subagent' }, { type: 'monitor' }])
  expect(others).toBe(1)
  expect(countShells('4 background tasks', 2, others)).toBe(1)
  expect(countShells('1 background task', 2, 0)).toBe(0)
})

test('hints in place of the count do not tell', () => {
  expect(countShells('↑/↓ to select', 2, 0)).toBeUndefined()
  expect(countShells('! for shell mode', 0, 0)).toBeUndefined()
})

test('the hints of the agent list say nothing about the shells', () => {
  expect(countShells('↑/↓ to select', 2, 0)).toBeUndefined()
  expect(countShells('enter to view · x to stop · ctrl+x ctrl+k to stop all agents', 2, 0)).toBeUndefined()
})
