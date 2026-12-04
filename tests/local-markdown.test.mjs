/**
 * tests/local-markdown.test.mjs
 * Checks Markdown editing and conversion for local workspace documents.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  editedMdSrc,
  mdDownloadName,
  siteImageUrls,
  splitMdSrc,
} from '../dist/lib/lib/docs/local-markdown.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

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
  assert.equal(
    siteImageUrls('![Diagram](./start/diagram.png)', '/docs/usage/guide.md'),
    '![Diagram](/_docs/assets/usage/start/diagram.png)',
  );
});
