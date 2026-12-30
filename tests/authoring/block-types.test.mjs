/**
 * tests/authoring/block-types.test.mjs
 * Portable Docs block registry and heading constraints.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { enabledDocsBlocks, mdHeadingDepthIssues } from '../../dist/lib/lib/docs/block-types.js';

// DATA
import { DOCS_BLOCK_TYPES } from '../../dist/lib/lib/docs/block-types.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.authoring.block-types.heading-depth
test('docs.authoring.block-types.heading-depth reports deep prose headings but ignores comments and code', () => {
  assert.deepEqual(
    mdHeadingDepthIssues(
      [
        '#### Deep Markdown heading',
        'Inline `#### code` is not a heading',
        '<!--',
        '#### Hidden Markdown heading',
        '<h4>Hidden HTML heading</h4>',
        '-->',
        '<h4>HTML heading</h4>',
        '<H6 id="another">Case-insensitive heading</H6>',
        '````md',
        '#### Fenced Markdown heading',
        '```',
        '#### Still inside the longer fence',
        '````',
        '~~~html',
        '<h5>Fenced HTML heading</h5>',
        '~~~',
        '#### Heading after the fence',
      ].join('\n'),
    ),
    [1, 7, 8, 17],
  );
});

// @terra-test-id docs.authoring.block-types.enabled-editor-blocks
test('docs.authoring.block-types.enabled-editor-blocks keeps canonical order and excludes syntax groups', () => {
  const editorDefaults = DOCS_BLOCK_TYPES.filter((type) => type !== 'accordion' && type !== 'tabs');

  assert.deepEqual(enabledDocsBlocks(), editorDefaults);
  assert.deepEqual(
    enabledDocsBlocks({ table: false, quiz: false }),
    editorDefaults.filter((type) => type !== 'table' && type !== 'quiz'),
  );
  assert.deepEqual(enabledDocsBlocks({ accordion: true, tabs: true }), editorDefaults);
  assert.deepEqual(DOCS_BLOCK_TYPES, ['accordion', 'tabs', 'table', 'callout', 'code', 'docImage', 'embed', 'math', 'nodes', 'quiz', 'raw', 'tsDocs']);
});
