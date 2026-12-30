/**
 * tests/workspace/attachments.test.mjs
 * Shared attachment category and filter defaults.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { $attachmentFilter } from '../../dist/lib/lib/workspace/attachments.js';

// DATA
import { ATTCH_TYPES } from '../../dist/lib/lib/workspace/attachments.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.attachments.filter-defaults
test('docs.workspace.attachments.filter-defaults exposes all categories and initializes an independent active filter', () => {
  assert.deepEqual(ATTCH_TYPES, ['document', 'image', 'youtube', 'website', 'tsdocs', 'other']);
  assert.deepEqual($attachmentFilter.get(), ATTCH_TYPES);
  assert.notEqual($attachmentFilter.get(), ATTCH_TYPES);

  $attachmentFilter.set(['image']);
  assert.deepEqual($attachmentFilter.get(), ['image']);
  assert.deepEqual(ATTCH_TYPES, ['document', 'image', 'youtube', 'website', 'tsdocs', 'other']);
});
