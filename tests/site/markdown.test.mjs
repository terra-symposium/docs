/**
 * tests/site/markdown.test.mjs
 * Verifies authored Markdown metadata, asset rewriting, and browser download behavior.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { downloadMdFile, editedMdSrc, mdDownloadName, siteImageUrls, splitMdSrc } from '../../dist/lib/lib/docs/local-markdown.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.local-markdown.core
test('downloaded Markdown retains metadata and relative assets', () => {
  const orig = `---
title: Original
description: Initial description
sidebar:
  label: Short name
---

## Start

![Diagram](./start/diagram.png)
`;
  assert.equal(splitMdSrc(orig).body, '## Start\n\n![Diagram](./start/diagram.png)\n');
  const saved = editedMdSrc({
    original: orig,
    body: '## Changed\n\n![Diagram](./start/diagram.png)',
    title: 'Updated',
    description: 'New description',
    initialTitle: 'Original',
    initialDescription: 'Initial description',
  });
  assert.match(saved, /title: Updated/);
  assert.match(saved, /description: New description/);
  assert.match(saved, /label: Short name/);
  assert.match(saved, /!\[Diagram\]\(\.\/start\/diagram\.png\)/);
  assert.equal(mdDownloadName('docs/usage/2-guide.mdx'), '2-guide.mdx');
  assert.equal(siteImageUrls('![Diagram](./start/diagram.png)', '/docs/usage/guide.md'), '![Diagram](/_docs/assets/usage/start/diagram.png)');
});

// @terra-test-id docs.site.local-markdown.edit
test('edited Markdown preserves unchanged metadata and rejects invalid frontmatter on edits', () => {
  const original = `---\ntitle: Original\ndescription: Keep me\nsidebar:\n  label: Short\n---\n\nBody\n`;

  assert.equal(
    editedMdSrc({
      original,
      body: 'Updated body',
      title: 'Original',
      initialTitle: 'Original',
    }),
    `${original.slice(0, original.indexOf('Body'))}Updated body\n`,
  );
  assert.match(
    editedMdSrc({
      original,
      body: 'Updated body',
      title: 'Changed',
      initialTitle: 'Original',
      description: 'Keep me',
      initialDescription: 'Keep me',
    }),
    /description: Keep me[\s\S]*sidebar:\n {2}label: Short/,
  );
  assert.throws(
    () =>
      editedMdSrc({
        original: '---\ntitle: [broken\n---\n\nBody',
        body: 'Edited',
        title: 'Changed',
        initialTitle: 'Original',
      }),
    /original Markdown frontmatter is invalid/,
  );
});

// @terra-test-id docs.site.local-markdown.rewrite
test('site image rewriting handles HTML and table images while preserving remote and fenced references', () => {
  assert.equal(
    siteImageUrls(
      [
        '![Relative](./images/diagram.png)',
        '<img alt="Inline" src="../assets/inline.svg">',
        '| Note | Image |',
        '| --- | --- |',
        '| stays in its cell | ![Cell](./images/cell.png) |',
        '![Remote](https://example.org/remote.png)',
        '```md',
        '![Example](./images/example.png)',
        '```',
      ].join('\n'),
      '/guide/setup/page.md',
      '/preview/',
    ),
    [
      '![Relative](/preview/_docs/assets/guide/setup/images/diagram.png)',
      '<img alt="Inline" src="/preview/_docs/assets/guide/assets/inline.svg">',
      '| Note | Image |',
      '| --- | --- |',
      '| stays in its cell | ![Cell](/preview/_docs/assets/guide/setup/images/cell.png) |',
      '![Remote](https://example.org/remote.png)',
      '```md',
      '![Example](./images/example.png)',
      '```',
    ].join('\n'),
  );
});

// @terra-test-id docs.site.local-markdown.root-url
test('root-relative raw Markdown routes are mounted without changing code or remote references', () => {
  const src = [
    '[Home](/)',
    '[Section](/guide/#section)',
    '[Mounted](/preview?x=1#anchor)',
    '<a href="/guide/">Guide</a>',
    '![Root](/assets/photo.png)',
    '[External](//example.org/)',
    '`[Literal](/guide/)`',
    '``[Example](/guide/) with `code` ``',
    '```md',
    '[Block](/guide/)',
    '```',
  ].join('\n');
  assert.equal(siteImageUrls(src, '/guide/page.md'), src);
  const marker = ['{/* prettier-ignore */}', '```mdx', '{/* prettier-ignore */}', '```'].join('\n');
  assert.equal(siteImageUrls(marker, '/guide/page.md'), marker);
  assert.equal(siteImageUrls(marker, '/guide/page.mdx'), ['<!-- prettier-ignore -->', '```mdx', '{/* prettier-ignore */}', '```'].join('\n'));

  assert.equal(
    siteImageUrls(src, '/guide/page.md', '/preview/'),
    [
      '[Home](/preview/)',
      '[Section](/preview/guide/#section)',
      '[Mounted](/preview/?x=1#anchor)',
      '<a href="/preview/guide/">Guide</a>',
      '![Root](/preview/assets/photo.png)',
      '[External](//example.org/)',
      '`[Literal](/guide/)`',
      '``[Example](/guide/) with `code` ``',
      '```md',
      '[Block](/guide/)',
      '```',
    ].join('\n'),
  );
});

// @terra-test-id docs.site.local-markdown.download
test('Markdown download creates a named Blob link and revokes its URL after cleanup', async () => {
  const events = [];
  let blob;
  let revoke;
  const link = {
    href: '',
    download: '',
    click() {
      events.push('click');
    },
    remove() {
      events.push('remove');
    },
  };
  const originals = [
    [globalThis, 'document', Object.getOwnPropertyDescriptor(globalThis, 'document')],
    [globalThis, 'window', Object.getOwnPropertyDescriptor(globalThis, 'window')],
    [URL, 'createObjectURL', Object.getOwnPropertyDescriptor(URL, 'createObjectURL')],
    [URL, 'revokeObjectURL', Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')],
  ];
  const replace = (tgt, key, val) => Object.defineProperty(tgt, key, { configurable: true, writable: true, value: val });
  const restore = (tgt, key, descriptor) => {
    if (descriptor) Object.defineProperty(tgt, key, descriptor);
    else delete tgt[key];
  };

  replace(globalThis, 'document', {
    createElement(tag) {
      events.push(`create:${tag}`);
      return link;
    },
    body: {
      append(node) {
        events.push(node === link ? 'append' : 'append:other');
      },
    },
  });
  replace(globalThis, 'window', {
    setTimeout(callback, delay) {
      events.push(`timeout:${delay}`);
      revoke = callback;
    },
  });
  replace(URL, 'createObjectURL', (val) => {
    blob = val;
    events.push('create-url');
    return 'blob:markdown-test';
  });
  replace(URL, 'revokeObjectURL', (val) => events.push(`revoke:${val}`));

  try {
    downloadMdFile('guide.md', '# Guide\n');

    assert.equal(blob.type, 'text/markdown;charset=utf-8');
    assert.equal(await blob.text(), '# Guide\n');
    assert.equal(link.href, 'blob:markdown-test');
    assert.equal(link.download, 'guide.md');
    assert.deepEqual(events, ['create-url', 'create:a', 'append', 'click', 'remove', 'timeout:0']);

    revoke();
    assert.equal(events.at(-1), 'revoke:blob:markdown-test');
  } finally {
    for (const [tgt, key, descriptor] of originals) restore(tgt, key, descriptor);
  }
});
