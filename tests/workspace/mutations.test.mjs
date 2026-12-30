/**
 * tests/workspace/mutations.test.mjs
 * Tests mutation scheduling, failure notification, and shared rate limiting.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { toast } from 'sonner';
import { $transition, transitionStore } from '../../dist/lib/lib/workspace/state.js';
import { runMutation } from '../../dist/lib/lib/workspace/mutations.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.mutations.lifecycle
test('workspace mutations report failures, release transitions, and recover their circuit breaker', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  // hygiene-ignore single-use -- Install the toast mock before invoking mutations; keep the handle for its recorded calls.
  const notify = t.mock.method(toast, 'error');
  const warn = t.mock.method(console, 'warn');
  const events = [];

  await runMutation(
    async () => events.push(['action', transitionStore.transition]),
    'Fallback message',
    () => events.push(['start', transitionStore.transition]),
    () => events.push(['end', transitionStore.transition]),
  );
  assert.deepEqual(events, [
    ['start', 'local'],
    ['action', 'local'],
    ['end', 'local'],
  ]);
  assert.equal(transitionStore.transition, 'idle');
  assert.equal($transition.get(), false);

  for (let index = 0; index < 5; index += 1) {
    await runMutation(
      async () => {
        throw index === 4 ? 'non-error rejection' : new Error(`failure ${index}`);
      },
      'Fallback message',
      undefined,
      () => events.push(['failed-end', transitionStore.transition]),
    );
  }
  assert.deepEqual(
    notify.mock.calls.map((call) => call.arguments[0]),
    ['failure 0', 'failure 1', 'failure 2', 'failure 3', 'Fallback message'],
  );
  assert.deepEqual(events.slice(3), [
    ['failed-end', 'local'],
    ['failed-end', 'local'],
    ['failed-end', 'local'],
    ['failed-end', 'local'],
    ['failed-end', 'local'],
  ]);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(transitionStore.transition, 'idle');
  assert.equal($transition.get(), false);

  let started = false;
  await assert.rejects(
    runMutation(
      async () => assert.fail('an open circuit must block the action'),
      'Fallback',
      () => {
        started = true;
      },
    ),
    /Circuit breaker tripped.*wait 10 seconds/,
  );
  assert.equal(started, false);

  t.mock.timers.tick(10_001);
  await runMutation(async () => {}, 'Fallback message');
  assert.equal(transitionStore.transition, 'idle');
  assert.equal($transition.get(), false);

  for (let index = 0; index < 19; index += 1) await runMutation(async () => {}, 'Fallback message');
  await assert.rejects(
    runMutation(async () => assert.fail('the rate limit must block request 21'), 'Fallback message'),
    /Circuit breaker tripped: Rate limit exceeded/,
  );
  assert.equal(warn.mock.callCount(), 2);

  t.mock.timers.tick(10_001);
  await runMutation(async () => {}, 'Fallback message');
  assert.equal(transitionStore.transition, 'idle');
  assert.equal($transition.get(), false);
});
