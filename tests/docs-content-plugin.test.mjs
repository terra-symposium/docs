/**
 * tests/docs-content-plugin.test.mjs
 * Verifies repository-authored MDX transformations used by the site build.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptDocsGroups, adaptMdxCodeFences, docsAssetContentType } from '../src/site/docs-content-plugin.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('repository MDX adapts accordions and grouped tabs with distinct semantics', () => {
  // hygiene-ignore single-use -- Keep the source fixture named while assertions compare its transformed output.
  const src = ['===[Resolve]', 'A **useful** procedure.', '===', '', '|||[Local]', 'Edit the source.', '|||', '', '|||[Hosted]', 'Save through the host.', '|||'].join('\n');

  const adapted = adaptDocsGroups(src);
  assert.match(adapted, /<DocsAccordion title=\{"Resolve"\}>/);
  assert.match(adapted, /A \*\*useful\*\* procedure\./);
  assert.match(adapted, /role="tablist"/);
  assert.match(adapted, /role="tab"[^>]*>\{"Local"\}<\/button>/);
  assert.match(adapted, /role="tab"[^>]*>\{"Hosted"\}<\/button>/);
  assert.match(adapted, /role="tabpanel"[^>]*>\s*Edit the source/);
  assert.doesNotMatch(adapted, /<details[^>]*data-docs-tab|<DocsTab/);
  assert.doesNotMatch(adapted, /^===|^\|\|\|/m);
});

test('repository MDX adapts nested groups and leaves fenced delimiter examples alone', () => {
  // hygiene-ignore single-use -- Keep the fixture source named while constructing the multiline input.
  const src = ['|||[Topic]', '=== [Resolve]', 'Nested procedure.', '===', '|||', '', '```md', '===[Example syntax]', '||[not a Docs delimiter]', '===', '```'].join('\n');

  const adapted = adaptDocsGroups(src);
  assert.match(adapted, /role="tabpanel"[^>]*>[\s\S]*<DocsAccordion title=\{"Resolve"\}>/);
  assert.match(adapted, /```md\n===\[Example syntax\]/);
  assert.match(adapted, /```md\n===\[Example syntax\]\n\|\|\[not a Docs delimiter\]/);
});

test('repository MDX routes fenced code through the Styling Code component', () => {
  const adapted = adaptMdxCodeFences('```sh\npnpm run build\n```');
  assert.match(adapted, /<Code language=\{"sh"\} code=\{"pnpm run build"\} \/>/);
  assert.doesNotMatch(adapted, /```|<pre/);
});

test('local Docs assets use inline PDF content type for browser embeds', () => {
  assert.equal(docsAssetContentType('/docs/marketing/checklist.PDF'), 'application/pdf');
  assert.equal(docsAssetContentType('/docs/marketing/logo.svg'), 'image/svg+xml');
  assert.equal(docsAssetContentType('/docs/marketing/archive.zip'), 'application/octet-stream');
});
