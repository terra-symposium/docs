/**
 * tests/workspace/action-proxy.test.mjs
 * Host action proxy dispatch boundaries.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { actionProxy, actions } from '../../dist/lib/lib/runtime/action-proxy.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.action-proxy.default-error
test('workspace.action-proxy default handler fails closed with the requested operation', async () => {
  const result = await actionProxy.invoke('read.doc.get', { path: 'guide.md' });
  assert.equal(result.data, undefined);
  assert.equal(result.error.message, 'Docs host action is not configured: read.doc.get');
});

// @terra-test-id docs.runtime.action-proxy.root-call
test('workspace.action-proxy root call forwards only its first argument to the empty operation', async () => {
  const calls = [];
  // hygiene-ignore single-use -- Capture the original function before installing the test stub so cleanup can restore it exactly.
  const original = actionProxy.invoke;
  actionProxy.invoke = async (op, input) => {
    calls.push({ operation: op, input });
    return { data: 'root result' };
  };
  try {
    const payload = { value: 1 };
    assert.deepEqual(await actions(payload, 'ignored'), { data: 'root result' });
    assert.deepEqual(calls, [{ operation: '', input: payload }]);
  } finally {
    actionProxy.invoke = original;
  }
});

// @terra-test-id docs.runtime.action-proxy.nested-get
test('workspace.action-proxy nested property access composes paths and ignores symbol keys', async () => {
  const calls = [];
  // hygiene-ignore single-use -- Capture the original function before installing the test stub so cleanup can restore it exactly.
  const original = actionProxy.invoke;
  actionProxy.invoke = async (op, input) => {
    calls.push({ operation: op, input });
    return { data: ['guide.md'] };
  };
  try {
    assert.equal(actions[Symbol.toStringTag], undefined);
    assert.equal(actions.read.doc[Symbol.toStringTag], undefined);
    const input = { type: 'nav', pathname: '/docs' };
    assert.deepEqual(await actions.read.doc.list(input), { data: ['guide.md'] });
    assert.deepEqual(calls, [{ operation: 'read.doc.list', input }]);
  } finally {
    actionProxy.invoke = original;
  }
});

// @terra-test-id docs.runtime.action-proxy.nested-call
test('workspace.action-proxy nested callable forwards its composed path and payload', async () => {
  const calls = [];
  // hygiene-ignore single-use -- Capture the original function before installing the test stub so cleanup can restore it exactly.
  const original = actionProxy.invoke;
  actionProxy.invoke = async (op, input) => {
    calls.push({ operation: op, input });
    return { data: { path: input.path, name: 'report.pdf' } };
  };
  try {
    const payload = { path: 'docs/report.pdf' };
    assert.deepEqual(await actions.read.asset.get(payload), { data: { path: payload.path, name: 'report.pdf' } });
    assert.deepEqual(calls, [{ operation: 'read.asset.get', input: payload }]);
  } finally {
    actionProxy.invoke = original;
  }
});
