/**
 * tests/tooling/source.test.mjs
 * Exercises Docs source commands and PostgreSQL adapter transactions using synthetic data and temporary files.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { sourceDocs } from '../../bin/source.mjs';
import { withPostgresTree } from '../../bin/postgres-source.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.tooling.source.postgres-roundtrip
test('PostgreSQL source connects, pushes, pulls and protects changes on either side', async () => {
  const root = await mkdtemp(join(tmpdir(), 'docs-source-'));
  // Each test owns its in-memory remote tree and replacement operations.
  let files = {};
  const tree = {
    async run(_config, action) {
      return action({
        remote: Object.fromEntries(Object.entries(files).map(([p, val]) => [p, Buffer.from(val)])),
        async replace(next) {
          files = Object.fromEntries(Object.entries(next).map(([p, val]) => [p, Buffer.from(val)]));
        },
      });
    },
    set(next) {
      files = next;
    },
    get() {
      return files;
    },
  };
  const opts = { withPostgresTree: tree.run };
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'test', docs: { title: 'Example' } }));
    await mkdir(join(root, 'docs'));
    await writeFile(join(root, 'docs', 'index.md'), '# Local\n');
    await writeFile(join(root, 'docs', 'asset.bin'), Buffer.from([0, 255, 128]));

    await sourceDocs(['connect', 'postgres', '--url-env', 'TEST_DATABASE_URL', '--tree', 'handbook'], root, opts);
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    assert.deepEqual(manifest.docs.source, { provider: 'postgres', urlEnv: 'TEST_DATABASE_URL', tree: 'handbook' });
    assert.equal(JSON.stringify(manifest).includes('password'), false);

    await sourceDocs(['push'], root, opts);
    assert.equal(tree.get()['index.md'].toString(), '# Local\n');
    assert.deepEqual(tree.get()['asset.bin'], Buffer.from([0, 255, 128]));
    await writeFile(join(root, 'docs', 'index.md'), '# Revised local\n');
    await sourceDocs(['push'], root, opts);
    assert.equal(tree.get()['index.md'].toString(), '# Revised local\n');

    tree.set({ ...tree.get(), 'index.md': Buffer.from('# Revised remote\n') });
    await assert.rejects(sourceDocs(['push'], root, opts), /changed since the last sync/);
    await sourceDocs(['pull'], root, opts);
    assert.equal(await readFile(join(root, 'docs', 'index.md'), 'utf8'), '# Revised remote\n');

    await writeFile(join(root, 'docs', 'index.md'), '# Unsynced local\n');
    tree.set({ ...tree.get(), 'index.md': Buffer.from('# Another remote edit\n') });
    await assert.rejects(sourceDocs(['pull'], root, opts), /changed since the last sync/);
    await sourceDocs(['pull', '--force'], root, opts);
    assert.equal(await readFile(join(root, 'docs', 'index.md'), 'utf8'), '# Another remote edit\n');

    tree.set({ 'index.md': Buffer.from('# Remote without asset\n') });
    await sourceDocs(['pull'], root, opts);
    await assert.rejects(readFile(join(root, 'docs', 'asset.bin')), { code: 'ENOENT' });

    await sourceDocs(['disconnect'], root, opts);
    assert.equal(JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).docs.source, undefined);
    assert.equal(tree.get()['index.md'].toString(), '# Remote without asset\n');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// @terra-test-id docs.tooling.source.postgres-transaction
test('PostgreSQL adapter stores a tree as binary rows in one transaction', async () => {
  const queries = [];
  /**
   * Records SQL calls and returns synthetic rows for the transaction test.
   */
  class FakeClient {
    async connect() {}
    async end() {}
    async query(sql, vals = []) {
      queries.push({ sql, values: vals });
      if (sql.startsWith('SELECT path, content')) return { rows: [{ path: 'index.md', content: Buffer.from('# Remote\n') }] };
      return { rows: [] };
    }
  }
  await withPostgresTree(
    { provider: 'postgres', urlEnv: 'TEST_DATABASE_URL', tree: 'handbook' },
    async ({ remote, replace }) => {
      assert.equal(remote['index.md'].toString(), '# Remote\n');
      await replace({ 'image.bin': Buffer.from([0, 255]) });
    },
    { Client: FakeClient, env: { TEST_DATABASE_URL: 'postgres://example.invalid/docs' } },
  );
  assert.equal(queries[0].sql, 'BEGIN');
  assert.equal(queries.at(-1).sql, 'COMMIT');
  assert.deepEqual(queries.find((i) => i.sql.startsWith('INSERT INTO')).values, ['handbook', 'image.bin', Buffer.from([0, 255])]);
});

// @terra-test-id docs.tooling.source.cli-dispatch
test('Docs CLI dispatches source commands before starting the site', () => {
  const cmd = spawnSync(process.execPath, [fileURLToPath(new URL('../../bin/docs.mjs', import.meta.url)), 'source', 'unknown'], {
    encoding: 'utf8',
  });
  assert.equal(cmd.status, 1);
  assert.match(cmd.stderr, /Usage: docs source/);
});
