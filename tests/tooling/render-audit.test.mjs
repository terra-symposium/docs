/**
 * tests/tooling/render-audit.test.mjs
 * Checks normalization helpers used by rendered-code comparisons.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';

// UTILITIES
import { normCodeForAudit } from '../../scripts/audit-utils.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.tooling.render-audit.normalize
test('normalizes CR, CRLF, trailing line whitespace, and final newlines', () => {
  assert.equal(normCodeForAudit('first\r\nsecond\rthird  \n\t\n\n'), 'first\nsecond\nthird');
});

// @terra-test-id docs.tooling.render-audit.leading-lines
test('keeps leading line breaks while trimming only the end of the code value', () => {
  assert.equal(normCodeForAudit('\nfirst\n'), '\nfirst');
});

// @terra-test-id docs.tooling.render-audit.nullish
test('converts nullish input to an empty string', () => {
  assert.equal(normCodeForAudit(null), '');
});
