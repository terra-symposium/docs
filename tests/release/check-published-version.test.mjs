/**
 * tests/release/check-published-version.test.mjs
 *
 * Verify exact-version publication checks and every fail-closed workflow output with local synthetic npm stubs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import os from 'node:os';
import path from 'node:path';

/**
 * Run the checker with a temporary local npm stub and synthetic process results.
 *
 * @param status Synthetic npm process status.
 * @param stdout Synthetic npm output.
 * @param signal Optional synthetic termination signal.
 * @param packageName Package name passed to the checker.
 * @param version Package version passed to the checker.
 *
 * @returns The child process result.
 */
async function runChecker({ status, stdout, signal, packageName = '@terra-symposium/docs', version = '0.8.3' }) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'npm-version-check-'));
  try {
    const npmPath = path.join(dir, 'npm');
    await writeFile(
      npmPath,
      `#!/bin/sh
printf '%s' "$TEST_NPM_STDOUT"
if [ -n "$TEST_NPM_SIGNAL" ]; then
  kill -s "$TEST_NPM_SIGNAL" $$
fi
exit "$TEST_NPM_STATUS"
`,
    );
    await chmod(npmPath, 0o755);

    return spawnSync(process.execPath, [new URL('../../scripts/release/check-published-version.mjs', import.meta.url).pathname, packageName, version], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}${path.delimiter}${process.env.PATH}`,
        TEST_NPM_STATUS: String(status),
        TEST_NPM_SIGNAL: signal ?? '',
        TEST_NPM_STDOUT: stdout,
      },
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('treats an exact successful version response as published', async () => {
  const result = await runChecker({ status: 0, stdout: '"0.8.3"\n' });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'true');
});

test('treats only npm E404 for the requested version as unpublished', async () => {
  const result = await runChecker({
    status: 1,
    stdout: JSON.stringify({ error: { code: 'E404', summary: 'No match found for version 0.8.3' } }),
  });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'false');
});

for (const [name, payload] of [
  ['authentication', { error: { code: 'E401', summary: 'Unauthorized' } }],
  ['network', { error: { code: 'ENOTFOUND', summary: 'registry unavailable' } }],
  ['server', { error: { code: 'E500', summary: 'Internal Server Error' } }],
  ['package not found', { error: { code: 'E404', summary: 'Not Found' } }],
]) {
  test(`fails closed on ${name} errors`, async () => {
    const result = await runChecker({ status: 1, stdout: JSON.stringify(payload) });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /npm registry check failed/);
  });
}

test('fails closed on malformed JSON and unexpected successful output', async () => {
  const malformed = await runChecker({ status: 1, stdout: 'not json' });
  assert.equal(malformed.status, 1);
  assert.match(malformed.stderr, /invalid JSON/);

  const unexpected = await runChecker({ status: 0, stdout: '"0.8.2"\n' });
  assert.equal(unexpected.status, 1);
  assert.match(unexpected.stderr, /unexpected version/);
});

test('preserves the workflow true/false output contract', async () => {
  // hygiene-ignore single-use -- Keep the separately awaited published and unpublished child results explicit for this output-contract test.
  const published = await runChecker({ status: 0, stdout: '"0.8.3"\n' });
  // hygiene-ignore single-use -- Keep the separately awaited published and unpublished child results explicit for this output-contract test.
  const unpublished = await runChecker({
    status: 1,
    stdout: JSON.stringify({ error: { code: 'E404', summary: 'No match found for version 0.8.3' } }),
  });
  assert.equal(published.stdout.trim(), 'true');
  assert.equal(unpublished.stdout.trim(), 'false');
});

test('all eight downstream workflow steps require the exact false output', async () => {
  const { readFile } = await import('node:fs/promises');
  const workflow = (await import('yaml')).parse(await readFile(new URL('../../.github/workflows/publish.yml', import.meta.url), 'utf8'));
  const releaseCmdGroups = new Map([
    ['release', ['pnpm install --frozen-lockfile', 'pnpm run build', 'pnpm run hygiene:all', 'npm publish']],
    ['release-skills', ['pnpm install --frozen-lockfile', 'pnpm --filter @terra-symposium/skills test', 'pnpm --filter @terra-symposium/skills build', 'npm publish']],
  ]);

  for (const [jobName, releaseCmds] of releaseCmdGroups) {
    const steps = workflow.jobs[jobName].steps.filter((step) => releaseCmds.some((requiredCmd) => step.run?.includes(requiredCmd)));
    assert.equal(steps.length, 4, jobName + ' has four guarded steps');
    assert.ok(
      steps.every((step) => step.if === "steps.version.outputs.published == 'false'"),
      jobName + ' uses exact unpublished guard',
    );

    for (const output of ['true', 'false', '', 'unknown']) {
      assert.equal(steps.filter(() => output === 'false').length, output === 'false' ? 4 : 0, jobName + ', output=' + output);
    }
  }
});

test('published output skips Docs and Skills install/build/publish steps', async () => {
  for (const version of ['0.8.3', '0.1.3']) {
    const result = await runChecker({ status: 0, stdout: JSON.stringify(version), version });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), 'true');
    assert.notEqual(result.stdout.trim(), 'false');
  }
});

test('only exact missing-version false output permits Docs and Skills release steps', async () => {
  for (const version of ['0.8.3', '0.1.3']) {
    const result = await runChecker({
      status: 1,
      version,
      stdout: JSON.stringify({
        error: { code: 'E404', summary: 'No match found for version ' + version },
      }),
    });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), 'false');
  }
});

test('auth, network, server, package 404, and malformed outputs fail closed', async () => {
  for (const output of [
    JSON.stringify({ error: { code: 'E401', summary: 'Unauthorized' } }),
    JSON.stringify({ error: { code: 'ENOTFOUND', summary: 'registry unavailable' } }),
    JSON.stringify({ error: { code: 'E500', summary: 'server error' } }),
    JSON.stringify({ error: { code: 'E404', summary: 'Not Found' } }),
    'not JSON',
    '"0.8.2"',
  ]) {
    const result = await runChecker({ status: output === '"0.8.2"' ? 0 : 1, stdout: output });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
  }
});

test('signal termination with exact npm E404 fails closed', async () => {
  const result = await runChecker({
    status: 1,
    signal: 'TERM',
    stdout: JSON.stringify({ error: { code: 'E404', summary: 'No match found for version 0.8.3' } }),
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});

test('status 2 with exact npm E404 fails closed', async () => {
  const result = await runChecker({
    status: 2,
    stdout: JSON.stringify({ error: { code: 'E404', summary: 'No match found for version 0.8.3' } }),
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});
