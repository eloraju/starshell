import { expect, test } from 'bun:test'
import { headerEffort, hintsOf, modeLabelWidth, vimMode } from './drawn.ts'

test('reads the vim mode from the hint line', () => {
  expect(vimMode('-- INSERT -- (shift+tab to cycle) · ← for agents')).toBe('INSERT')
  expect(vimMode('-- VISUAL LINE -- (shift+tab to cycle)')).toBe('VISUAL LINE')
  expect(vimMode('-- INSERT --')).toBe('INSERT')
  expect(vimMode('(shift+tab to cycle) · esc to interrupt')).toBe('NORMAL')
})

test("reads the effort from the header's model", () => {
  expect(headerEffort('Opus 5.6 with max effort')).toBe('max')
  expect(headerEffort('Opus 5.6')).toBeUndefined()
})

test('the hints leave out the vim mode and the key for the permission mode', () => {
  expect(hintsOf('-- INSERT -- (shift+tab to cycle) · ← for agents')).toBe('← for agents')
  expect(hintsOf('-- INSERT -- (shift+tab to cycle)')).toBe('')
  expect(hintsOf('-- VISUAL LINE -- · esc to interrupt')).toBe('esc to interrupt')
  expect(hintsOf('-- INSERT --')).toBe('')
  expect(hintsOf('← for agents')).toBe('← for agents')
})

test('knows the width of a mode label, but not for bypassed permissions or unknown modes', () => {
  expect(['default', 'plan', 'acceptEdits', 'auto'].map(modeLabelWidth)).toEqual([19, 17, 21, 18])
  expect(['bypassPermissions', 'dontAsk', ''].map(modeLabelWidth)).toEqual([undefined, undefined, undefined])
})
