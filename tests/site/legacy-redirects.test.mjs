/**
 * tests/site/legacy-redirects.test.mjs
 * Checks package legacy aliases against synthetic authored consumer routes.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { canonicalDocsRoutes, legacyRedirects } from '../../src/site/legacy-redirects.mjs';

// @terra-test-id docs.site.legacy-redirects.canonical
test('canonical alias inventory reflects the authored consumer tree without invented routes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'docs-legacy-routes-'));
  try {
    await mkdir(join(root, 'docs/guide/leaf'), { recursive: true });
    await writeFile(join(root, 'docs/guide/start.md'), '# Start');
    await writeFile(join(root, 'docs/guide/leaf/index.mdx'), '# Leaf');
    await writeFile(join(root, 'docs/guide/leaf/SKILL.md'), '# Skill');
    assert.deepEqual([...canonicalDocsRoutes(root)].sort(), ['/', '/guide/leaf', '/guide/start', '/quiz-demo']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// @terra-test-id docs.site.legacy-redirects.flatten
test('legacy aliases flatten to real canonical routes under the root or native mount', () => {
  const canonical = new Set(['/', '/guide', '/occupied']);
  const aliases = [
    ['/old', '/intermediate#part'],
    ['/intermediate', '/guide'],
    ['/root', '/#intro'],
    ['/missing', '/no-page'],
    ['/cycle', '/cycle-2'],
    ['/cycle-2', '/cycle'],
    ['/occupied', '/guide'],
    ['/remote', '//external.invalid/'],
  ];
  assert.deepEqual(legacyRedirects(aliases, canonical, '/'), { '/old': '/guide/#part', '/intermediate': '/guide/', '/root': '/#intro' });
  assert.deepEqual(legacyRedirects(aliases, canonical, '/preview/'), { '/old': '/preview/guide/#part', '/intermediate': '/preview/guide/', '/root': '/preview/#intro' });
});
