// The pull request of the current branch, and the issues it is about.
import type { RunProgram } from '@starshell/shared/run'

export type Link = { label: string; url: string }

type Pr = {
  number: number
  url: string
  state: 'OPEN' | 'CLOSED' | 'MERGED'
  isDraft: boolean
  closingIssuesReferences: { number: number; url: string }[]
}

/** The issue number a branch name starts with, after any prefix: `feat/207-count-failures`. */
export function issueInBranch(branch: string): number | undefined {
  const found = /(?:^|\/)(?:issue-|gh-)?(\d+)(?:[-_]|$)/i.exec(branch)?.[1]
  return found === undefined ? undefined : Number(found)
}

/** The branch checked out; empty outside a repository and on a detached HEAD. */
export async function currentBranch(git: RunProgram): Promise<string> {
  return git(['branch', '--show-current']).then(
    out => out.trim(),
    () => '',
  )
}

/** What gh answers as JSON, or undefined when there is no such thing or no gh. */
async function ask<T>(gh: RunProgram, args: string[]): Promise<T | undefined> {
  try {
    return JSON.parse(await gh(args)) as T
  } catch {
    return undefined
  }
}

/**
 * The links for a branch: its pull request, and the issues that closes or else the
 * one the branch names. Issues come first: work often has one before it has a pull
 * request. A branch without either has no links.
 */
export async function findLinks(branch: string, gh: RunProgram): Promise<Link[]> {
  const prs: Link[] = []
  const issues: Link[] = []
  if (branch === '') return []
  const pr = await ask<Pr>(gh, ['pr', 'view', branch, '--json', 'number,url,state,isDraft,closingIssuesReferences'])
  if (pr) {
    const state = pr.state !== 'OPEN' ? ` ${pr.state.toLowerCase()}` : pr.isDraft ? ' draft' : ''
    prs.push({ label: `PR #${pr.number}${state}`, url: pr.url })
    for (const issue of pr.closingIssuesReferences) issues.push({ label: `Issue #${issue.number}`, url: issue.url })
  }
  const named = issueInBranch(branch)
  if (named !== undefined && issues.length === 0) {
    const issue = await ask<{ number: number; url: string }>(gh, ['issue', 'view', String(named), '--json', 'number,url'])
    // gh also answers for a pull request with that number.
    if (issue?.url.includes('/issues/')) issues.push({ label: `Issue #${issue.number}`, url: issue.url })
  }
  return [...issues, ...prs]
}
