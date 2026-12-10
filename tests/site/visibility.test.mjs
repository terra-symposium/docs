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
import { findContainerIndex, isPageHidden, isSidebarHidden } from '../../src/site/src/lib/visibility.mjs';

// @terra-test-id docs.site.visibility.container-index
test('folder indexes belong only to leaves, never trees or branches', () => {
  assert.equal(findContainerIndex(['index.md', 'developer/index.md', 'developer/repository/overview.md']), 'developer/index.md');
  assert.equal(findContainerIndex(['authoring/tree/index.mdx', 'authoring/tree/SKILL.md', 'authoring/tree/_diagram.svg']), undefined);
  assert.equal(findContainerIndex(['guide/index.md', 'guide/index.mdx']), undefined);
  assert.equal(findContainerIndex(['manual\\index.md', 'manual\\chapter.md']), 'manual/index.md');
});

// @terra-test-id docs.site.catalog.exclude-agent-pages
test('agent pages are hidden only from the sidebar', () => {
  assert.equal(isSidebarHidden('agents/review/index.md'), true);
  assert.equal(isSidebarHidden('agents\\review\\index.md'), true);
  assert.equal(isPageHidden('agents/review/index.md'), false);
  assert.equal(isSidebarHidden('guides/index.md'), false);
});

// @terra-test-id docs.site.visibility.page-hidden
test('private paths and authored visibility share one navigation and search rule', () => {
  assert.equal(isPageHidden('1-authoring/_SKILL.md'), true);
  assert.equal(isPageHidden('1-authoring/_draft/page.md'), true);
  assert.equal(isPageHidden('1-authoring/authoring.md'), false);
  assert.equal(isPageHidden('1-authoring/authoring.md', { sidebar: { hidden: true } }), true);
  assert.equal(isPageHidden('1-authoring\\_draft\\page.md'), true);
  assert.equal(isPageHidden('1-authoring/authoring.md', { sidebar: { hidden: false }, hidden: true }), false);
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
