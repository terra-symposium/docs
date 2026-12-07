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
import { isPageHidden } from '../../site/src/lib/visibility.mjs';

// @terra-test-id docs.site.visibility.page-hidden
test('private paths and authored visibility share one navigation and search rule', () => {
  assert.equal(isPageHidden('1-authoring/_SKILL.md'), true);
  assert.equal(isPageHidden('1-authoring/_draft/page.md'), true);
  assert.equal(isPageHidden('1-authoring/authoring.md'), false);
  assert.equal(isPageHidden('1-authoring/authoring.md', { sidebar: { hidden: true } }), true);
  assert.equal(isPageHidden('1-authoring\\_draft\\page.md'), true);
  assert.equal(
    isPageHidden('1-authoring/authoring.md', { sidebar: { hidden: false }, hidden: true }),
    false,
  );
  assert.equal(isPageHidden('1-authoring/authoring.md', { visibility: 'hidden' }), true);
});

// @terra-test-id docs.site.visibility.metadata-precedence
test('sidebar visibility overrides page metadata and nullish sidebar values fall through', () => {
  const path = '1-authoring/page.md';

  assert.equal(isPageHidden(path, { sidebar: { hidden: false }, visibility: 'hidden' }), false);
  assert.equal(isPageHidden(path, { sidebar: { hidden: null }, hidden: true }), true);
  assert.equal(isPageHidden(path, { hidden: false, visibility: 'hidden' }), false);
  assert.equal(isPageHidden(path, { hidden: null, visibility: 'hidden' }), true);
});
