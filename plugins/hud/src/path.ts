// The directory as the line shows it.
import type { RunProgram } from '@starshell/shared/run'

/** `<repo>/<path inside it>` in a git repository, otherwise with the home folder as `~`. */
export async function displayPath(cwd: string, home: string, git: RunProgram): Promise<string> {
  const root = await git(['-C', cwd, 'rev-parse', '--show-toplevel']).then(
    out => out.trim(),
    () => '', // no repository, or no git
  )
  if (root) return root.slice(root.lastIndexOf('/') + 1) + (cwd.startsWith(root) ? cwd.slice(root.length) : '')
  return home && (cwd === home || cwd.startsWith(`${home}/`)) ? `~${cwd.slice(home.length)}` : cwd
}
