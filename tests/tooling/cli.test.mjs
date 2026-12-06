import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { parseDocsArguments } from '../../bin/arguments.mjs';
import { initDocsProject } from '../../bin/init.mjs';

// @terra-test-id docs.tooling.arguments.separates-options
test('parseDocsArguments separates Docs options from Astro arguments', () => {
  const { options, passthrough } = parseDocsArguments([
    '--title',
    'Example',
    '--watch',
    '--port',
    '4400',
    '--verbose',
  ]);

  assert.equal(options.get('--title'), 'Example');
  assert.equal(options.get('--port'), '4400');
  assert.deepEqual(passthrough, ['--watch', '--verbose']);
});

// @terra-test-id docs.tooling.arguments.missing-value
test('parseDocsArguments rejects missing values for Docs options', () => {
  assert.throws(() => parseDocsArguments(['--out', '--watch']), /Missing value for --out/);
});

// @terra-test-id docs.tooling.init.no-install
test('initDocsProject copies the starter without installing dependencies when requested', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'docs-init-test-'));
  const destination = join(parent, 'site');

  try {
    await initDocsProject([destination, '--no-install']);

    assert.match(await readFile(join(destination, 'package.json'), 'utf8'), /"name"/);
    assert.match(await readFile(join(destination, 'docs/index.md'), 'utf8'), /#/);
    assert.match(await readFile(join(destination, '.github/workflows/docs.yml'), 'utf8'), /docs/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

// @terra-test-id docs.tooling.init.destination-validation
test('initDocsProject rejects an ambiguous destination before creating it', async () => {
  await assert.rejects(initDocsProject(['first', 'second', '--no-install']), /Usage: docs init/);
});

// @terra-test-id docs.tooling.init.no-overwrite
test('initDocsProject does not overwrite an existing destination', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'docs-init-existing-'));
  const destination = join(parent, 'site');

  try {
    await mkdir(destination);
    await writeFile(join(destination, 'keep.txt'), 'existing content');

    await assert.rejects(initDocsProject([destination, '--no-install']), { code: 'EEXIST' });
    assert.equal(await readFile(join(destination, 'keep.txt'), 'utf8'), 'existing content');
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

// @terra-test-id docs.tooling.init.install-success
test(
  'initDocsProject runs the package installer from the destination',
  {
    skip:
      process.platform === 'win32' ? 'Unix executable shim is not supported on Windows.' : false,
  },
  async () => {
    const result = await withPnpmShim(0, async ({ destination, trace }) => {
      await initDocsProject([destination]);

      return {
        trace: JSON.parse(await readFile(trace, 'utf8')),
        destination: await realpath(destination),
      };
    });

    assert.deepEqual(result.trace, { cwd: result.destination, args: ['install'] });
  },
);

// @terra-test-id docs.tooling.init.install-failure
test(
  'initDocsProject reports package installer failure with its destination',
  {
    skip:
      process.platform === 'win32' ? 'Unix executable shim is not supported on Windows.' : false,
  },
  async () => {
    const result = await withPnpmShim(17, async ({ destination, trace }) => {
      let errorMessage;
      try {
        await initDocsProject([destination]);
      } catch (error) {
        errorMessage = error.message;
      }

      return {
        errorMessage,
        trace: JSON.parse(await readFile(trace, 'utf8')),
        starter: await readFile(join(destination, 'docs/index.md'), 'utf8'),
        destination,
        realDestination: await realpath(destination),
      };
    });

    assert.equal(result.errorMessage, `pnpm install failed in ${result.destination}`);
    assert.deepEqual(result.trace, {
      cwd: result.realDestination,
      args: ['install'],
    });
    assert.match(result.starter, /#/);
  },
);

/* HELPERS */

/**
 * Runs a callback with an isolated `pnpm` executable that records its process contract.
 *
 * @param {number} exitCode Exit code returned by the fake package manager.
 * @param {(paths: { destination: string; trace: string }) => Promise<void>} callback Assertions run while the fake executable is first in `PATH`.
 */
async function withPnpmShim(exitCode, callback) {
  const root = await mkdtemp(join(tmpdir(), 'docs-pnpm-shim-'));
  const bin = join(root, 'bin');
  const trace = join(root, 'trace.json');
  const oldPath = process.env.PATH;
  const oldTrace = process.env.DOCS_INIT_TRACE;
  const oldExit = process.env.DOCS_INIT_EXIT;

  try {
    await mkdir(bin);
    await writeFile(
      join(bin, 'pnpm'),
      '#!/usr/bin/env node\nimport { writeFileSync } from "node:fs";\nwriteFileSync(process.env.DOCS_INIT_TRACE, JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }));\nprocess.exitCode = Number(process.env.DOCS_INIT_EXIT);\n',
      { mode: 0o755 },
    );
    process.env.PATH = `${bin}${delimiter}${oldPath ?? ''}`;
    process.env.DOCS_INIT_TRACE = trace;
    process.env.DOCS_INIT_EXIT = String(exitCode);
    return await callback({ destination: join(root, 'site'), trace });
  } finally {
    if (oldPath === undefined) delete process.env.PATH;
    else process.env.PATH = oldPath;
    if (oldTrace === undefined) delete process.env.DOCS_INIT_TRACE;
    else process.env.DOCS_INIT_TRACE = oldTrace;
    if (oldExit === undefined) delete process.env.DOCS_INIT_EXIT;
    else process.env.DOCS_INIT_EXIT = oldExit;
    await rm(root, { recursive: true, force: true });
  }
}
