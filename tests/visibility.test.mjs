/**
 * tests/visibility.test.mjs
 * Checks consistent private-page filtering in navigation and search.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPageHidden } from '../site/src/lib/visibility.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('private paths and authored visibility share one navigation and search rule', () => {
  assert.equal(isPageHidden('1-authoring/_SKILL.md'), true);
  assert.equal(isPageHidden('1-authoring/_draft/page.md'), true);
  assert.equal(isPageHidden('1-authoring/authoring.md'), false);
  assert.equal(isPageHidden('1-authoring/authoring.md', { sidebar: { hidden: true } }), true);
});
