// git and gh as Effect services. A handler asks for the one it needs, the mod
// provides them from the engine's `$`, and a test provides a fake.
import { Context, Data, Effect } from 'effect'

/** A run that gave no usable output. */
export class CommandError extends Data.TaggedError('CommandError')<{
  /**
   * `exit`: the program ran and failed. `stopped`: it did not start, or was
   * stopped, so a write may already have gone through. `cut`: its output was
   * too long to read whole.
   */
  reason: 'exit' | 'stopped' | 'cut'
  message: string
  exitCode?: number
}> {}

/** Runs a program in the session's working folder and succeeds with its standard output. */
export type Run = (args: readonly string[]) => Effect.Effect<string, CommandError>

export class Git extends Context.Service<Git, Run>()('starshell/Git') {}
export class Gh extends Context.Service<Gh, Run>()('starshell/Gh') {}

/** The part of the engine the runners use. */
type Engine = {
  process: {
    run: (
      argv: readonly string[],
      init?: { timeoutMs?: number },
    ) => Promise<{ exitCode: number; stdout: string; stderr: string; isStdoutTruncated?: boolean }>
  }
}

const TIMEOUT_MS = 120_000

function engineRun($: Engine, program: string): Run {
  return args =>
    Effect.tryPromise({
      try: () => $.process.run([program, ...args], { timeoutMs: TIMEOUT_MS }),
      catch: error =>
        new CommandError({
          reason: 'stopped',
          message: `${program} did not start, or was stopped before it ended: ${error instanceof Error ? error.message : String(error)}`,
        }),
    }).pipe(
      Effect.flatMap(ran => {
        if (ran.exitCode !== 0) {
          const message = ran.stderr.trim() || ran.stdout.trim() || `${program} exited with ${ran.exitCode}`
          return Effect.fail(new CommandError({ reason: 'exit', message, exitCode: ran.exitCode }))
        }
        // A cut output would read as a complete but shorter one.
        if (ran.isStdoutTruncated) {
          return Effect.fail(new CommandError({ reason: 'cut', message: `the output of ${program} is too long to read whole` }))
        }
        return Effect.succeed(ran.stdout)
      }),
    )
}

/** Both services, on the engine. */
export function engineRunners($: Engine): Context.Context<Git | Gh> {
  return Context.make(Git, engineRun($, 'git')).pipe(Context.add(Gh, engineRun($, 'gh')))
}
