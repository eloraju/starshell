// The vim mode and the session's effort have no API. Claude Code draws both,
// though, and a mod is given the text of what is drawn. A wording this file
// does not know hides that part of the line.

const VIM_LABEL = /^-- ([A-Z ]+) --(?: · )? ?/

/** The vim mode in the hint line under the prompt; normal mode has no label there. */
export function vimMode(hint: string): string {
  return VIM_LABEL.exec(hint)?.[1] ?? 'NORMAL'
}

/** The hint line without the vim mode, which the status line shows, and the key for the permission mode, which it does not. */
export function hintsOf(hint: string): string {
  return hint.replace(VIM_LABEL, '').replace(/^\(shift\+tab to cycle\)(?: · )?/, '')
}

/** The effort in the header's model, `Opus 5.6 with max effort`; it names none for a model's default. */
export function headerEffort(model: string): string | undefined {
  return / with (\w+) effort$/.exec(model)?.[1]
}

const MODE_LABELS: Record<string, string> = {
  default: '⏸ manual mode on',
  plan: '⏸ plan mode on',
  acceptEdits: '⏵⏵ accept edits on',
  auto: '⏵⏵ auto mode on',
}

/**
 * The columns the permission mode takes in the hint line, with the ` · ` after it.
 * Undefined for a mode not known here, and for bypassing permissions, which should
 * never go unseen.
 */
export function modeLabelWidth(mode: string): number | undefined {
  const label = MODE_LABELS[mode]
  return label === undefined ? undefined : label.length + ' · '.length
}
