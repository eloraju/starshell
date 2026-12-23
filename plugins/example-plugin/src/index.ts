// Wiring only: registers the commands and tools, and passes each run to its
// handler. The logic is in the folders beside this file.
import type { On } from 'claude-code'
import { engineRunners } from '@starshell/shared'
import { Effect } from 'effect'
import { hello } from './commands/hello.ts'
import { gitTools } from './git/index.ts'

const TOOLS = [...gitTools]

// A function declaration: Claude Code finds no other form in the bundle.
export function register(on: On) {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: hello.name, description: hello.description })
    for (const { name, description, inputSchema } of TOOLS) {
      await $.tool.register({ name, description, inputSchema })
    }
    return next(e)
  })

  on('command.run', { command: 'hello' }, async ($, e) => ({ text: hello.run(e.args) }))

  // The model sees each tool as mcp__example-plugin__<name>.
  for (const tool of TOOLS) {
    on('tool.run', { tool: `mcp__example-plugin__${tool.name}` }, async ($, e) => {
      const call = e.agentId === undefined ? {} : { agentId: e.agentId }
      return { result: await Effect.runPromise(tool.run(e, call).pipe(Effect.provide(engineRunners($)))) }
    }).catch(($, e, next) => ({
      deny: `${tool.name}: ${next.error.message?.replace(/^Error: ?/, '') || 'its handler failed'}`,
    }))
  }
}
