import type { Tool } from '@starshell/shared'
import * as currentBranch from './current-branch.ts'

export const gitTools: readonly Tool[] = [currentBranch.tool]
