/**
 * bin/arguments.mjs
 * Separates Docs-owned flags from switches forwarded to Astro.
 */

// hygiene-ignore single-use -- The CLI and its argument-parser contract tests import this named function across module boundaries.
/**
 * Routes flags consumed by Docs away from Astro-only switches so each process
 * receives the options it owns.
 *
 * @param args Arguments after the Docs mode; recognized value-taking options
 *   are removed while Astro flags retain their original order.
 *
 * @returns Docs option values and the remaining arguments for Astro.
 *
 * @throws {Error} When a Docs option that requires a value is missing one.
 */
// @terra-test-source docs.tooling.arguments.parse
export function parseDocsArguments(args) {
  const opts = new Map();
  const passthrough = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (
      [
        '--title',
        '--description',
        '--site',
        '--base',
        '--out',
        '--port',
        '--host',
        '--skills',
        '--agents',
      ].includes(arg)
    ) {
      const val = args[index + 1];
      if (!val || val.startsWith('--')) throw new Error(`Missing value for ${arg}`);
      opts.set(arg, val);
      index += 1;
    } else {
      passthrough.push(arg);
    }
  }
  return { options: opts, passthrough };
}
