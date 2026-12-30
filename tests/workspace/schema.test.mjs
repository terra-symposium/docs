/**
 * tests/workspace/schema.test.mjs
 * Runtime block schema and stored-content guard contract.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { isDocBody } from '../../dist/lib/lib/runtime/schema.js';

// DATA
import { DOCS_BLOCK_SCHEMAS, PROBLEM_BLOCK_TYPES } from '../../dist/lib/lib/runtime/schema.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.schema.is-doc-body
test('docs.runtime.schema.is-doc-body accepts typed block arrays and rejects other host values', () => {
  assert.equal(isDocBody([]), true);
  assert.equal(isDocBody([{ _type: 'block', children: [] }]), true);
  assert.equal(isDocBody([{ _type: 'unknown' }]), true);
  assert.equal(isDocBody(undefined), false);
  assert.equal(isDocBody({ _type: 'block' }), false);
  assert.equal(isDocBody([null]), false);
  assert.equal(isDocBody([{}]), false);
  assert.equal(isDocBody(['block']), false);

  assert.deepEqual(DOCS_BLOCK_SCHEMAS.accordion, { fields: [{ name: 'items', type: 'array' }] });
  assert.ok(PROBLEM_BLOCK_TYPES.includes('prompts'));
  assert.ok(PROBLEM_BLOCK_TYPES.includes('tabs'));
});
