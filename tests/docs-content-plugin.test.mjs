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
import { adaptDocsGroups } from '../site/docs-content-plugin.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('repository MDX adapts accordions and tab panels into interactive disclosures', () => {
  // hygiene-ignore single-use -- Keep the source fixture named while assertions compare its transformed output.
  const src = [
    '===[Resolve]',
    'A **useful** procedure.',
    '===',
    '',
    '|||[Local]',
    'Edit the source.',
    '|||',
    '',
    '|||[Hosted]',
    'Save through the host.',
    '|||',
  ].join('\n');

  const adapted = adaptDocsGroups(src);
  assert.match(adapted, /<DocsAccordion title=\{"Resolve"\}>/);
  assert.match(adapted, /A \*\*useful\*\* procedure\./);
  assert.match(adapted, /<DocsTab title=\{"Local"\}>[\s\S]*<\/DocsTab>/);
  assert.match(adapted, /<DocsTab title=\{"Hosted"\}>[\s\S]*<\/DocsTab>/);
  assert.doesNotMatch(adapted, /^===|^\|\|\|/m);
});

test('repository MDX adapts nested groups and leaves fenced delimiter examples alone', () => {
  // hygiene-ignore single-use -- Keep the fixture source named while constructing the multiline input.
  const src = [
    '|||[Topic]',
    '=== [Resolve]',
    'Nested procedure.',
    '===',
    '|||',
    '',
    '```md',
    '===[Example syntax]',
    '||[not a Docs delimiter]',
    '===',
    '```',
  ].join('\n');

  const adapted = adaptDocsGroups(src);
  assert.match(adapted, /<DocsTab title=\{"Topic"\}>[\s\S]*<DocsAccordion title=\{"Resolve"\}>/);
  assert.match(adapted, /```md\n===\[Example syntax\]/);
  assert.match(adapted, /```md\n===\[Example syntax\]\n\|\|\[not a Docs delimiter\]/);
});
