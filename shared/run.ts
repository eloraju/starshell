// Runs git, gh and other programs through the engine's `$`. Plain functions, for
// plugins without Effect; runners.ts makes Effect services of them for tools.

/** A run that gave no usable output. */
export class CommandError extends Error {
  readonly _tag = 'CommandError'
  /**
   * `exit`: the program ran and failed. `stopped`: it did not start, or was
   * stopped, so a write may already have gone through. `cut`: its output was
   * too long to read whole.
   */
  readonly reason: 'exit' | 'stopped' | 'cut'
  readonly exitCode?: number

  constructor({ reason, message, exitCode }: { reason: CommandError['reason']; message: string; exitCode?: number }) {
    super(message)
    this.reason = reason
    this.exitCode = exitCode
  }
}

/** Runs a program with these arguments in the session's working folder. Resolves to its standard output, or rejects with a `CommandError`. */
export type RunProgram = (args: readonly string[]) => Promise<string>

/** The part of the engine that runs programs. */
export type Engine = {
  process: {
    run: (
      argv: readonly string[],
      init?: { timeoutMs?: number },
    ) => Promise<{ exitCode: number; stdout: string; stderr: string; isStdoutTruncated?: boolean }>
  }
}

const TIMEOUT_MS = 120_000

export function programRunner($: Engine, program: string): RunProgram {
  return async args => {
    const ran = await $.process.run([program, ...args], { timeoutMs: TIMEOUT_MS }).catch((error: unknown) => {
      throw new CommandError({
        reason: 'stopped',
        message: `${program} did not start, or was stopped before it ended: ${error instanceof Error ? error.message : String(error)}`,
      })
    })
    if (ran.exitCode !== 0) {
      const message = ran.stderr.trim() || ran.stdout.trim() || `${program} exited with ${ran.exitCode}`
      throw new CommandError({ reason: 'exit', message, exitCode: ran.exitCode })
    }
    // A cut output would read as a complete but shorter one.
    if (ran.isStdoutTruncated) {
      throw new CommandError({ reason: 'cut', message: `the output of ${program} is too long to read whole` })
    }
    return ran.stdout
  }
}
