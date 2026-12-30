/**
 * tests/tooling/block-fixtures.test.mjs
 * Exercises Docs block fixture serialization and rendering across canonical Markdown examples.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { docsValToMd, mdToDocsVal } from '../../dist/lib/lib/docs/markdown-model.js';
import { renderMd } from '../../dist/lib/lib/docs/markdown.js';

// DATA
import { DOCS_BLOCK_TEST_CASES } from '../harnesses/docs-block-cases.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('data-driven block examples parse and render through the Docs package', () => {
  for (const { name, source: src, types } of DOCS_BLOCK_TEST_CASES) {
    const val = mdToDocsVal(src);
    assert.deepEqual(
      val.map((block) => block._type),
      types,
      name,
    );
    const markdown = docsValToMd(val);
    assert.ok(markdown.trim(), `${name} should serialize to Docs Markdown`);
    assert.doesNotThrow(() => renderMd(markdown), name);
  }
});
