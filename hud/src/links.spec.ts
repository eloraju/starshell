import { expect, test } from 'bun:test'
import { findLinks, issueInBranch } from './links.ts'

const issue = (number: number) => ({ number, url: `https://github.com/o/r/issues/${number}` })
const pr = { number: 12, url: 'https://github.com/o/r/pull/12', state: 'OPEN', isDraft: false, closingIssuesReferences: [issue(7)] }

/** The labels found, with gh answering from `answers` by its first word. */
const labels = async (branch: string, answers: { pr?: object; issue?: object }) => {
  const links = await findLinks(branch, async args => {
    const found = answers[args[0] as 'pr' | 'issue']
    if (!found) throw new Error('none')
    return JSON.stringify(found)
  })
  return links.map(link => link.label)
}

test('an issue number is read where a branch name starts with it', () => {
  expect(['feat/207-count', '207-count', 'fix/gh-9', 'issue-31_x', '42'].map(issueInBranch)).toEqual([207, 207, 9, 31, 42])
  expect(['main', 'release/v2', 'feat/utf8-names', 'bump-3-deps'].map(issueInBranch)).toEqual([undefined, undefined, undefined, undefined])
})

test('a pull request comes with the issues it closes', async () => {
  expect(await labels('feat/7-x', { pr })).toEqual(['Issue #7', 'PR #12'])
  expect(await labels('x', { pr: { ...pr, isDraft: true } })).toEqual(['Issue #7', 'PR #12 draft'])
  expect(await labels('x', { pr: { ...pr, state: 'MERGED' } })).toEqual(['Issue #7', 'PR #12 merged'])
})

test("without one, the branch's own issue", async () => {
  expect(await labels('feat/7-x', { issue: issue(7) })).toEqual(['Issue #7'])
  expect(await labels('feat/7-x', { pr: { ...pr, closingIssuesReferences: [] }, issue: issue(7) })).toEqual(['Issue #7', 'PR #12'])
  expect(await labels('feat/12-x', { issue: { number: 12, url: pr.url } })).toEqual([])
})

test('a branch without an issue or pull request has no links', async () => {
  expect(await labels('main', {})).toEqual([])
  expect(await labels('', { pr })).toEqual([])
  expect(await labels('x', { pr: { ...pr, closingIssuesReferences: [] } })).toEqual(['PR #12'])
})
