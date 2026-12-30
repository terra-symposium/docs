/**
 * tests/site/dev-cache.test.mjs
 * Verifies the local development cache lifecycle and preserved installed dependencies.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { clearDocsDevCaches } from '../../bin/dev-cache.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('Docs dev clears generated caches and keeps installed packages', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terra-docs-dev-cache-'));
  try {
    for (const cachePath of ['.astro', 'node_modules/.astro', 'node_modules/.vite']) {
      const path = join(root, cachePath);
      await mkdir(path, { recursive: true });
      await writeFile(join(path, 'stale'), 'old');
    }
    const installed = join(root, 'node_modules', 'package', 'index.js');
    await mkdir(join(root, 'node_modules', 'package'), { recursive: true });
    await writeFile(installed, 'current');

    await clearDocsDevCaches(root);

    for (const cachePath of ['.astro', 'node_modules/.astro', 'node_modules/.vite']) {
      assert.equal(existsSync(join(root, cachePath)), false);
    }
    assert.equal(existsSync(installed), true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('Docs dev clears linked caches without removing their links', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terra-docs-linked-cache-'));
  try {
    const tgt = join(root, 'dist/cache/vite');
    await mkdir(tgt, { recursive: true });
    await mkdir(join(root, 'node_modules'), { recursive: true });
    await writeFile(join(tgt, 'stale'), 'old');
    const link = join(root, 'node_modules/.vite');
    await symlink('../dist/cache/vite', link);

    await clearDocsDevCaches(root);

    assert.equal(await readlink(link), '../dist/cache/vite');
    assert.equal(existsSync(join(tgt, 'stale')), false);
    assert.equal(existsSync(tgt), true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('Docs dev accepts a workspace cache link within the repository', async () => {
  const root = await mkdtemp(join(tmpdir(), 'terra-docs-workspace-cache-'));
  try {
    const consumer = join(root, 'config');
    const tgt = join(root, 'dist/cache/config');
    await mkdir(join(consumer, 'node_modules'), { recursive: true });
    await mkdir(tgt, { recursive: true });
    await writeFile(join(tgt, 'stale'), 'old');
    const link = join(consumer, 'node_modules/.cache');
    await symlink('../../dist/cache/config', link);

    await clearDocsDevCaches(consumer, root);

    assert.equal(existsSync(join(tgt, 'stale')), false);
    assert.equal(existsSync(tgt), true);
    assert.equal(await readlink(link), '../../dist/cache/config');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
