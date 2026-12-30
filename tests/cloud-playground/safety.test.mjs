/**
 * tests/cloud-playground/safety.test.mjs
 * Verifies test-only database, network and listener-port guards without opening connections.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { validateBindHost, validateDatabaseUrl, validatePort } from './safety.mjs';

const safeUrl = 'postgres://playground:playground@127.0.0.1:5432/terra_docs_playground_test_012345abcdef';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('requires explicit disposable database opt-in', () => {
  assert.throws(() => validateDatabaseUrl(safeUrl, undefined), /DISPOSABLE_DB=1/);
  assert.throws(() => validateDatabaseUrl(safeUrl, 'true'), /DISPOSABLE_DB=1/);
});

test('accepts a loopback PostgreSQL URL with a unique test-only database name', () => {
  assert.equal(validateDatabaseUrl(safeUrl, '1').hostname, '127.0.0.1');
  assert.equal(validateDatabaseUrl('postgresql://u:p@localhost/terra_docs_playground_test_abcdef012345', '1').pathname, '/terra_docs_playground_test_abcdef012345');
});

test('rejects non-PostgreSQL, remote, and non-test database targets', () => {
  assert.throws(() => validateDatabaseUrl('https://127.0.0.1/terra_docs_playground_test_012345abcdef', '1'), /PostgreSQL/);
  assert.throws(() => validateDatabaseUrl('postgres://u:p@db.example/terra_docs_playground_test_012345abcdef', '1'), /loopback/);
  assert.throws(() => validateDatabaseUrl('postgres://u:p@127.0.0.1/production', '1'), /test_<12 hex>/);
});

test('defaults HTTP binding to loopback and requires explicit opt-in for another host', () => {
  assert.equal(validateBindHost(undefined), '127.0.0.1');
  assert.equal(validateBindHost('127.0.0.1'), '127.0.0.1');
  assert.throws(() => validateBindHost('0.0.0.0'), /ALLOW_NON_LOOPBACK_BIND=1/);
  assert.equal(validateBindHost('0.0.0.0', true), '0.0.0.0');
});

test('validates the HTTP port', () => {
  assert.equal(validatePort(undefined), 3000);
  assert.equal(validatePort('4100'), 4100);
  assert.throws(() => validatePort('0'), /integer from 1 to 65535/);
  assert.throws(() => validatePort('3000oops'), /integer from 1 to 65535/);
});
