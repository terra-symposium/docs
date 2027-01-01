/**
 * tests/static-aliases.test.mjs
 * Exercise the static build hook against an isolated output directory.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { staticAliases } from '../src/site/static-aliases.mjs';

test('static aliases preserve site base, query and fragment without adding navigation pages', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'docs-alias-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'new'));
  writeFileSync(join(root, 'new/index.html'), 'page');
  const pages = [{ pathname: 'new/' }];
  await staticAliases([['/old/guide/', '/new/']]).hooks['astro:build:done']({ dir: pathToFileURL(root + sep), pages });
  assert.deepEqual(pages, [{ pathname: 'new/' }]);
  const html = readFileSync(join(root, 'old/guide/index.html'), 'utf8');
  const href = new URL(html.match(/<a href="([^"]+)"/)[1], 'https://example.org/docs/old/guide/').href;
  assert.equal(href, 'https://example.org/docs/new/');
  let dest;
  runInNewContext(html.match(/<script>(.*?)<\/script>/)[1], {
    document: { querySelector: () => ({ href }) },
    location: {
      search: '?x=1&x=a%20b',
      hash: '#part',
      replace: (url) => {
        dest = url;
      },
    },
  });
  assert.equal(dest, href + '?x=1&x=a%20b#part');
});

test('conflicting, repeated, chained and non-local aliases fail before writing', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'docs-conflict-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['new', 'occupied']) {
    mkdirSync(join(root, path));
    writeFileSync(join(root, path, 'index.html'), 'original');
  }
  const build = { dir: pathToFileURL(root + sep), pages: [{ pathname: 'new/' }] };
  const first = ['/old/', '/new/'];
  for (const conflict of [
    first,
    ['/new/', '/new/'],
    ['/occupied/', '/new/'],
    ['/other/', '/old/'],
    ['/other/', '/occupied/'],
    ['/other/', '/dangling/'],
    ['/other/', '/missing/'],
    ['/../escape/', '/new/'],
    ['//external/', '/new/'],
    ['/other/', 'https://example.org/'],
  ]) {
    await assert.rejects(staticAliases([first, conflict]).hooks['astro:build:done'](build), /Docs/);
    assert.equal(existsSync(join(root, 'old')), false);
  }
  assert.equal(readFileSync(join(root, 'occupied/index.html'), 'utf8'), 'original');
});

for (const [src, tgt] of [
  ['/404/', '/new/'],
  ['/500/', '/new/'],
  ['/file/', '/new/'],
  ['/file/nested/', '/new/'],
  ['/linked/', '/new/'],
  ['/linked/fresh/', '/new/'],
  ['/dangling/', '/new/'],
  ['/occupied/', '/new/'],
  ['/other/', '/linked/'],
  ['/other/', '/linked/nested/'],
  ['/other/', '/index-link/'],
  ['/other/', '/index-dir/'],
  ['/other/', '/file/nested/'],
  ['/other/', '/occupied/'],
  ['/other/', '/dangling/'],
  ['/other/', '/missing/'],
]) {
  test(`preflight rejects ${src} to ${tgt} before writing earlier aliases`, async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'docs-preflight-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const output = join(root, 'output');
    const outside = join(root, 'outside');
    mkdirSync(join(output, 'new'), { recursive: true });
    mkdirSync(join(outside, 'nested'), { recursive: true });
    writeFileSync(join(output, 'new/index.html'), 'page');
    writeFileSync(join(output, 'file'), 'keep');
    writeFileSync(join(outside, 'index.html'), 'original');
    writeFileSync(join(outside, 'nested/index.html'), 'nested');
    symlinkSync(outside, join(output, 'linked'), 'dir');
    symlinkSync(join(root, 'missing'), join(output, 'dangling'), 'dir');
    mkdirSync(join(output, 'occupied'));
    symlinkSync(join(root, 'missing.html'), join(output, 'occupied/index.html'), 'file');
    mkdirSync(join(output, 'index-link'));
    symlinkSync(join(outside, 'index.html'), join(output, 'index-link/index.html'), 'file');
    mkdirSync(join(output, 'index-dir/index.html'), { recursive: true });
    await assert.rejects(
      staticAliases([
        ['/valid/', '/new/'],
        [src, tgt],
      ]).hooks['astro:build:done']({ dir: pathToFileURL(output + sep), pages: [{ pathname: 'new/' }, { pathname: tgt.slice(1) }] }),
      /Docs/,
    );
    assert.equal(existsSync(join(output, 'valid')), false);
    assert.equal(existsSync(join(output, 'other')), false);
    assert.equal(existsSync(join(outside, 'fresh')), false);
    assert.equal(readFileSync(join(outside, 'index.html'), 'utf8'), 'original');
    assert.equal(readFileSync(join(outside, 'nested/index.html'), 'utf8'), 'nested');
    assert.equal(readFileSync(join(output, 'file'), 'utf8'), 'keep');
  });
}
