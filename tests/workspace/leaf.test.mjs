/**
 * tests/workspace/leaf.test.mjs
 * Host-shape normalization and editable source extraction for Docs leaves.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { currLeafSrc, toPortableBody } from '../../dist/lib/lib/runtime/leaf.js';

const body = [
  { _type: 'block', style: 'normal', c: [{ _type: 'span', text: 'Heading' }] },
  { _type: 'block', style: 'normal', c: [{ _type: 'span', text: 'Body text' }] },
];

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.leaf.portable-body
test('docs.runtime.leaf.portable-body preserves block arrays and normalizes non-arrays to empty', () => {
  assert.equal(toPortableBody(body), body);
  assert.deepEqual(toPortableBody(undefined), []);
  assert.deepEqual(toPortableBody('markdown'), []);
  assert.deepEqual(toPortableBody({ main: body }), []);
});

// @terra-test-id docs.runtime.leaf.current-source
test('docs.runtime.leaf.current-source preserves Markdown and selects the host body before serialization', () => {
  const markdown = '---\ntitle: Example\n---\n\nText stays verbatim.\n';
  assert.equal(currLeafSrc(markdown), markdown);
  assert.equal(
    currLeafSrc({
      main: body,
      content: [{ _type: 'block', c: [{ _type: 'span', text: 'fallback' }] }],
    }),
    'Heading\n\nBody text',
  );
  assert.equal(currLeafSrc({ main: 'not an array', content: body }), 'Heading\n\nBody text');
  assert.equal(currLeafSrc({ content: body }), 'Heading\n\nBody text');
  assert.equal(currLeafSrc({ source: markdown }), '');
  assert.equal(currLeafSrc({ main: [], content: body }), '');
  assert.equal(currLeafSrc(null), '');
});
