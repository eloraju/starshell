// /hello [name]: prints a greeting.
export const hello = {
  name: 'hello',
  description: 'Print a greeting: /hello [name]',
  run: (args: string) => `Hello, ${args.trim() || 'world'}!`,
}
