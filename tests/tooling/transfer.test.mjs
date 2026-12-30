/**
 * tests/tooling/transfer.test.mjs
 * Tests Docs tree transfer safety, adapter validation and round-trip behavior.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { transferDocs } from '../../bin/transfer.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.tooling.transfer.remote-roundtrip
test('Docs transfer moves an initial tree in both directions without replacing existing documents', async () => {
  const root = await mkdtemp(join(tmpdir(), 'docs-transfer-test-'));
  const origin = join(root, 'origin');
  const dest = join(root, 'destination');
  const store = join(root, 'remote.json');
  try {
    await writeFile(
      join(root, 'adapter.mjs'),
      `import { readFile, writeFile } from 'node:fs/promises';
const store = ${JSON.stringify(store)};
export default {
  async readAll() { try { return Object.fromEntries(Object.entries(JSON.parse(await readFile(store, 'utf8'))).map(([path, value]) => [path, Buffer.from(value, 'base64')])); } catch (err) { if (err.code === 'ENOENT') return {}; throw err; } },
  async writeAll(files) { if (Object.keys(await this.readAll()).length) throw new Error('Remote source already contains documents'); await writeFile(store, JSON.stringify(Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, Buffer.from(bytes).toString('base64')])))); },
};\n`,
    );
    await mkdir(join(origin, 'docs'), { recursive: true });
    await writeFile(join(origin, 'docs', 'index.md'), '# Local page\n');
    await mkdir(join(origin, 'docs', 'images'));
    await writeFile(join(origin, 'docs', 'images', 'icon.bin'), Buffer.from([0, 255, 1, 128]));
    await mkdir(dest);

    await transferDocs(['to-remote', '--adapter', '../adapter.mjs', '--dry-run'], origin);
    await assert.rejects(readFile(store, 'utf8'), { code: 'ENOENT' });
    const cmd = spawnSync(process.execPath, [fileURLToPath(new URL('../../bin/docs.mjs', import.meta.url)), 'transfer', 'to-remote', '--adapter', '../adapter.mjs'], {
      cwd: origin,
      encoding: 'utf8',
    });
    assert.equal(cmd.status, 0, cmd.stderr);
    assert.match(cmd.stdout, /Transferred 2 file/);
    await transferDocs(['from-remote', '--adapter', '../adapter.mjs'], dest);
    assert.equal(await readFile(join(dest, 'docs', 'index.md'), 'utf8'), '# Local page\n');
    assert.deepEqual(await readFile(join(dest, 'docs', 'images', 'icon.bin')), Buffer.from([0, 255, 1, 128]));
    await assert.rejects(transferDocs(['to-remote', '--adapter', '../adapter.mjs'], origin), /Remote Docs destination is not empty/);
    await assert.rejects(transferDocs(['from-remote', '--adapter', '../adapter.mjs'], dest), /Local Docs destination is not empty/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// @terra-test-id docs.tooling.transfer.arguments
test('Docs transfer rejects missing adapter information', async () => {
  await assert.rejects(transferDocs(['to-remote']), /Usage: docs transfer/);
});

// @terra-test-id docs.tooling.transfer.unsafe-path
test('Docs transfer rejects remote paths outside docs/', async () => {
  const root = await mkdtemp(join(tmpdir(), 'docs-transfer-path-'));
  try {
    await writeFile(join(root, 'adapter.mjs'), 'export default { async readAll() { return { "../escape.md": "unsafe" }; }, async writeAll() {} };\n');
    await assert.rejects(transferDocs(['from-remote', '--adapter', 'adapter.mjs'], root), /Invalid Docs path/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
