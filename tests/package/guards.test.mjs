/**
 * tests/package/guards.test.mjs
 * Tests implementation-level DataTable guard behavior and type validation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { isBoolean, isFn, isNumber, isRecord, isString, trimmed, validType } from '../../src/components/datatable/core/guards.ts';

// These are implementation-level contracts; public package behavior remains
// covered through the @terra-symposium/docs/datatable consumer tests.

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id datatable.guard.is-record
test('DataTable record guard accepts objects and rejects null, arrays, and primitives', () => {
  assert.equal(isRecord({ field: 'value' }), true);
  assert.equal(isRecord(Object.create(null)), true);
  assert.equal(isRecord(null), false);
  assert.equal(isRecord([]), false);
  assert.equal(isRecord('value'), false);
});

// @terra-test-id datatable.guard.is-boolean
// @terra-test-id datatable.guard.is-function
// @terra-test-id datatable.guard.is-number
// @terra-test-id datatable.guard.is-string
test('DataTable primitive guards distinguish each supported primitive', () => {
  assert.equal(isBoolean(false), true);
  assert.equal(isBoolean(0), false);
  assert.equal(
    isFn(() => undefined),
    true,
  );
  assert.equal(isFn({}), false);
  assert.equal(isNumber(Number.NaN), true);
  assert.equal(isNumber('1'), false);
  assert.equal(isString(''), true);
  assert.equal(isString(new String('value')), false);
});

// @terra-test-id datatable.guard.trimmed
test('DataTable string normalizer trims strings and clears other values', () => {
  assert.equal(trimmed('  value  '), 'value');
  assert.equal(trimmed('  '), '');
  assert.equal(trimmed(null), '');
  assert.equal(trimmed(1), '');
});

// @terra-test-id datatable.guard.valid-type
// @terra-test-id datatable.guard.valid-type.predicate
test('DataTable validType accepts any listed runtime type and rejects misses', () => {
  assert.equal(validType(['string', 'number'], 'value'), true);
  assert.equal(validType(['string', 'number'], 2), true);
  assert.equal(validType(['string'], 2), false);
  assert.equal(validType([], 'value'), false);
});
