/**
 * tests/audit-utils.test.mjs
 * Checks normalization helpers used by rendered-code comparisons.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { normCodeForAudit } from '../scripts/audit-utils.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('normalizes CR, CRLF, trailing line whitespace, and final newlines', () => {
  assert.equal(normCodeForAudit('first\r\nsecond\rthird  \n\t\n\n'), 'first\nsecond\nthird');
});

test('keeps leading line breaks while trimming only the end of the code value', () => {
  assert.equal(normCodeForAudit('\nfirst\n'), '\nfirst');
});

test('converts nullish input to an empty string', () => {
  assert.equal(normCodeForAudit(null), '');
});
