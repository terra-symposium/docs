/**
 * tests/tooling/hosted-content.test.mjs
 * Checks actual hosted visual and raw editor payload serialization before database persistence.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { hostedWriteSource, canPersistHostedSource } from '../../runtime/content.mjs';
import { mdToDocsVal } from '../../dist/lib/lib/docs/markdown-model.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('hosted visual editor body edits serialize new Docs blocks rather than retaining old source', () => {
  const content = mdToDocsVal('## Edited heading\n\nActual editor marker.');
  const src = hostedWriteSource({ title: 'Edited', content }, 'Unchanged obsolete content.');
  assert.match(src, /## Edited heading/);
  assert.match(src, /Actual editor marker\./);
  assert.doesNotMatch(src, /Unchanged obsolete content/);
  assert.deepEqual(
    mdToDocsVal(src).map((b) => b._type),
    content.map((b) => b._type),
  );
});

test('hosted raw source deliberately wins over visual blocks and metadata-only writes preserve current bytes', () => {
  assert.equal(hostedWriteSource({ source: '# Raw\n', content: mdToDocsVal('Different visual content.') }, 'Old.'), '# Raw\n');
  assert.equal(hostedWriteSource({ title: 'New title' }, 'Existing source.\n'), 'Existing source.\n');
  assert.equal(hostedWriteSource({ source: '', content: mdToDocsVal('Visual should not override explicit empty raw.') }, 'Old.'), '');
});

test('hosted malformed editor content rejects before it can be treated as a successful unchanged save', () => {
  assert.throws(() => hostedWriteSource({ content: 'invalid' }, 'Old.'), /Docs block array/);
  assert.throws(() => hostedWriteSource({ content: [null] }, 'Old.'), /Docs block array/);
});

test('only new blank editor drafts may persist, and ordinary saved sources reject blank and oversize input', () => {
  assert.equal(canPersistHostedSource('', 'write.doc.editor', false), true);
  assert.equal(canPersistHostedSource('', 'write.doc.editor', true), false);
  assert.equal(canPersistHostedSource('', 'write.doc.save', false), false);
  assert.equal(canPersistHostedSource('  ', 'write.doc.editor', false), false);
  assert.equal(canPersistHostedSource('Some text.', 'write.doc.save', true), true);
  assert.equal(canPersistHostedSource('x'.repeat(1_000_001), 'write.doc.save', true), false);
});
