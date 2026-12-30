/**
 * tests/workspace/editor-dom.test.mjs
 * Server-side fallbacks for Docs editor DOM helpers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { document, getCollapsedRange, htmlToMd, pasteMd } from '../../dist/lib/lib/workspace/editor-dom.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.editor-dom.server-fallback
test('DOM helpers keep safe server fallbacks when browser globals are absent', () => {
  const warnings = [];
  // hygiene-ignore single-use -- Capture the original warning method before installing the test stub so teardown restores it.
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args);
  try {
    assert.equal(document, undefined);
    assert.equal(getCollapsedRange(), null);
    assert.equal(htmlToMd('<p>raw markup</p>'), '<p>raw markup</p>');
    const calls = [];
    pasteMd((...args) => calls.push(args), 'inserted');
    assert.deepEqual(calls, [['inserted', false, null]]);
    assert.deepEqual(warnings, [['[htmlToMd] Window context unavailable; returning raw markup.', '']]);
  } finally {
    console.warn = originalWarn;
  }
});
