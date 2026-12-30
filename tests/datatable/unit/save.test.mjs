/**
 * tests/datatable/unit/save.test.mjs
 * DataTable save change-detection contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasChanges } from '../../../dist/lib/components/datatable/features/save.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.datatable.save.change-detection
test('save change detection normalizes record counts, mutation ordering, and UI key ordering', () => {
  const view = {
    sources: [
      {
        id: 'primary',
        name: 'Primary',
        source: 'local',
        type: 'primary',
        mergeMode: 'upsert',
        recordCount: 9,
        status: 'active',
        mapping: { name: 'name' },
        defaults: {},
        overrides: {},
      },
    ],
    fields: [{ name: 'name', type: 'text' }],
    mergeKey: '_id',
  };
  const ui = {
    filter: 'name:contains:A',
    columns: {
      order: ['name', 'score'],
      sizing: { score: 120, name: 220 },
      visibility: { score: false, name: true },
    },
  };
  const ctx = {
    view,
    payload: {
      interface: {
        ...view,
        sources: view.sources.map((src) => ({ ...src, recordCount: 3 })),
      },
      updates: [{ _id: '2', name: 'Grace', merge: 'group-b' }, { _id: '1', merge: 'group-a', name: 'Ada' }, { note: 'second anonymous mutation' }, { note: 'first anonymous mutation' }],
      ui,
      schema: [],
    },
    compareInterface: view,
    compareMutations: [
      { note: 'first anonymous mutation' },
      { _id: '1', name: 'Ada', merge: 'group-a', ignored: 'outside the edit mask' },
      { _id: '2', merge: 'group-b', name: 'Grace' },
      { note: 'second anonymous mutation' },
    ],
    compareUi: {
      ...ui,
      columns: {
        order: ['name', 'score'],
        sizing: { name: 220, score: 120 },
        visibility: { name: true, score: false },
      },
    },
  };

  assert.equal(hasChanges({}), false);
  assert.equal(hasChanges({ changed: false, changeContext: ctx }), false);
  assert.equal(hasChanges({ changed: true }), true);
  assert.equal(hasChanges({ changeContext: ctx }), false);

  assert.equal(
    hasChanges({
      changeContext: {
        ...ctx,
        compareMutations: ctx.compareMutations.map((record) => (record._id === '1' ? { ...record, name: 'Grace' } : record)),
      },
    }),
    true,
    'a changed field in the captured mutation mask remains a save-worthy change',
  );
  assert.equal(hasChanges({ changeContext: { ...ctx, compareUi: { ...ctx.compareUi, filter: '' } } }), true, 'a changed filter remains a save-worthy UI change');
});
