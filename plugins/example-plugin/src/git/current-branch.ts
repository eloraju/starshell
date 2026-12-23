// git_current_branch: the branch checked out in the session's folder.
import { defineTool, Git, ToolError } from '@starshell/shared'
import { Effect } from 'effect'

export const tool = defineTool({
  name: 'git_current_branch',
  description: "Returns the name of the git branch checked out in the session's working folder.",
  input: {},
  handler: () =>
    Effect.gen(function* () {
      const git = yield* Git
      const branch = (yield* git(['branch', '--show-current'])).trim()
      if (branch === '') return yield* new ToolError({ message: 'HEAD is detached, so no branch is checked out' })
      return { branch }
    }),
})
