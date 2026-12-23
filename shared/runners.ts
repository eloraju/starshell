// git and gh as Effect services. A handler asks for the one it needs, the mod
// provides them from the engine's `$`, and a test provides a fake.
import { Context, Effect } from 'effect'
import { CommandError, type Engine, programRunner } from './run.ts'

/** Runs a program in the session's working folder and succeeds with its standard output. */
export type Run = (args: readonly string[]) => Effect.Effect<string, CommandError>

export class Git extends Context.Service<Git, Run>()('starshell/Git') {}
export class Gh extends Context.Service<Gh, Run>()('starshell/Gh') {}

function engineRun($: Engine, program: string): Run {
  const run = programRunner($, program)
  // It rejects with nothing else.
  return args => Effect.tryPromise({ try: () => run(args), catch: error => error as CommandError })
}

/** Both services, on the engine. */
export function engineRunners($: Engine): Context.Context<Git | Gh> {
  return Context.make(Git, engineRun($, 'git')).pipe(Context.add(Gh, engineRun($, 'gh')))
}
