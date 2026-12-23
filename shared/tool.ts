// What a tool is, in every plugin of this repository.
import { Data, Effect, Schema } from 'effect'
import type { Gh, Git } from './runners.ts'

/** What a handler is given of the call beyond its input. A plugin that needs more extends it. */
export type Call = {
  /** The subagent the call came from; absent for the main conversation. */
  agentId?: string
}

/** A refusal in the tool's own words. */
export class ToolError extends Data.TaggedError('ToolError')<{ message: string }> {}

/** One tool, as the mod registers and runs it. Made with `defineTool`. */
export type Tool<C extends Call = Call> = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  /** Checks the input and runs the handler: succeeds with the text the model reads, fails with the refusal. */
  run: (input: unknown, call: C) => Effect.Effect<string, { readonly message: string }, Git | Gh>
}

/** The JSON Schema the model sees for the fields. */
function inputSchema(fields: Schema.Struct.Fields): Record<string, unknown> {
  // Effect reads a struct without fields as "anything but null", which is no tool input.
  if (Object.keys(fields).length === 0) return { type: 'object', properties: {}, additionalProperties: false }
  const { schema, definitions } = Schema.toJsonSchemaDocument(Schema.Struct(fields), { onExcessProperty: 'error' })
  return Object.keys(definitions).length === 0 ? { ...schema } : { ...schema, $defs: definitions }
}

/**
 * Defines a tool. The fields of `input` give the handler its types, the model
 * its schema, and each call its check.
 */
export function defineTool<const F extends Schema.Struct.Fields, C extends Call = Call>(tool: {
  name: string
  description: string
  input: F
  /** What it succeeds with is the answer: text as it is, anything else as JSON. */
  handler: (input: Schema.Struct<F>['Type'], call: C) => Effect.Effect<unknown, { readonly message: string }, Git | Gh>
}): Tool<C> {
  // The engine's event carries more than the input; decoding drops the rest.
  const decode = Schema.decodeUnknownEffect(Schema.Struct(tool.input) as unknown as Schema.Codec<Schema.Struct<F>['Type']>)
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: inputSchema(tool.input),
    run: (input, call) =>
      decode(input).pipe(
        Effect.flatMap(decoded => tool.handler(decoded, call)),
        Effect.map(out => (typeof out === 'string' ? out : (JSON.stringify(out, null, 2) ?? ''))),
      ),
  }
}
