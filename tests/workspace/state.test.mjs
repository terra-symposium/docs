/**
 * tests/workspace/state.test.mjs
 * Server-side fallback behavior for shared workspace state.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { $mode, $sidebar, $transition, clearTransition, setTransition, transitionStore } from '../../dist/lib/lib/workspace/state.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.state.server-fallback
test('workspace state initializes without browser storage and transitions back to idle', () => {
  assert.equal($mode.get(), 'view');
  assert.equal($sidebar.get(), true);
  assert.equal($transition.get(), false);

  setTransition('remote');
  assert.equal(transitionStore.transition, 'remote');
  assert.equal($transition.get(), true);
  clearTransition();
  assert.equal(transitionStore.transition, 'idle');
  assert.equal($transition.get(), false);
  clearTransition();
  assert.equal(transitionStore.transition, 'idle');
});
