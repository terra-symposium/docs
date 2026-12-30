/**
 * tests/datatable/unit/class-names.test.mjs
 * Exercises DataTable behavior and public contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';

// DATA
import { CLASS_FLEX_ITEMS_CENTER_GAP_2, MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS } from '../../../src/components/datatable/class-names.ts';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.datatable.class-names.flex-items-center-gap-2
test('DataTable source and field controls share the compact row contract', () => {
  assert.equal(CLASS_FLEX_ITEMS_CENTER_GAP_2, 'flex items-center gap-2');
});

// @terra-test-id docs.datatable.class-names.min-h-scroll-area
test('DataTable editor panels keep a shrinkable scroll area', () => {
  assert.equal(MIN_H_0_FLEX_1_OVERFLOW_Y_AUTO_CLASS, 'min-h-0 flex-1 overflow-y-auto');
});
