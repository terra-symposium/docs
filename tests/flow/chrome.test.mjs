/**
 * tests/flow/chrome.test.mjs
 * Layout helpers and shared React Flow node chrome.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getGroupId, getNodeSize, topLeftFromCenter } from '../../dist/lib/components/docs/blocks/nodes/_chrome.js';

// COMPONENTS
import { ReactFlowProvider } from '@xyflow/react';
import { Handles, SkeletonCard } from '../../dist/lib/components/docs/blocks/nodes/_chrome.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.flow.chrome.group-id
test('flow chrome group id prefers parent metadata and accepts embedded group ids', () => {
  assert.equal(getGroupId({ parentId: 'parent', data: { groupId: 'embedded' } }), 'parent');
  assert.equal(getGroupId({ parentId: null, data: { groupId: 'embedded' } }), 'embedded');
  assert.equal(getGroupId({ parentId: '  ', data: {} }), '  ');
  assert.equal(getGroupId({ data: { groupId: 3 } }), undefined);
  assert.equal(getGroupId({ data: null }), undefined);
});

// @terra-test-id docs.flow.chrome.node-size
// @terra-test-id docs.flow.chrome.top-left-from-center
test('flow chrome node size respects measured and styled dimensions before type defaults', () => {
  assert.deepEqual(getNodeSize({ type: 'group' }), { w: 160, h: 100 });
  assert.deepEqual(getNodeSize({ type: 'erd' }), { w: 224, h: 60 });
  assert.deepEqual(getNodeSize({ type: 'task' }), { w: 175, h: 60 });
  assert.deepEqual(
    getNodeSize({
      type: 'group',
      measured: { width: 300 },
      style: { width: 250, height: '85' },
    }),
    { w: 300, h: 85 },
  );
  assert.deepEqual(topLeftFromCenter({ x: 250, y: 100 }, getNodeSize({ type: 'process', measured: { width: 300, height: 80 } })), { x: 100, y: 60 });
  assert.deepEqual(
    getNodeSize({ type: 'erd', style: { width: 'invalid', height: 40 } }, { width: 120, height: 45, erdWidth: 210, groupHeight: 90 }, () => 75),
    { w: 120, h: 75 },
  );
});

// @terra-test-id docs.flow.chrome.handles
// @terra-test-id docs.flow.chrome.handle-types
// @terra-test-id docs.flow.chrome.handle-positions
test('flow chrome renders eight handles with read-only direction visibility and editable interaction', () => {
  const readonly = renderToStaticMarkup(createElement(ReactFlowProvider, null, createElement(Handles, { sources: ['left'], tgts: ['top'] })));
  assert.equal((readonly.match(/data-handleid=/g) ?? []).length, 8);
  for (const id of ['top', 'right', 'bottom', 'left']) {
    assert.match(readonly, new RegExp(`data-handleid="${id}"`));
  }
  assert.match(readonly, /data-handleid="top"[^>]*style="opacity:1;pointer-events:none/);
  assert.match(readonly, /data-handleid="left"[^>]*style="opacity:1;pointer-events:none/);
  assert.match(readonly, /data-handleid="right"[^>]*style="opacity:0;pointer-events:none/);

  assert.equal((renderToStaticMarkup(createElement(ReactFlowProvider, null, createElement(Handles, { editable: true }))).match(/style="opacity:1;pointer-events:auto/g) ?? []).length, 8);
});

// @terra-test-id docs.flow.chrome.skeleton-card
test('flow chrome skeleton forwards attributes, element choice, classes, and style overrides', () => {
  const html = renderToStaticMarkup(
    createElement(SkeletonCard, {
      as: 'section',
      'aria-label': 'Loading graph node',
      className: 'custom-card',
      style: { width: 240, borderColor: 'purple' },
    }),
  );
  assert.match(html, /^<section aria-label="Loading graph node"/);
  assert.match(html, /custom-card/);
  assert.match(html, /style="background-color:#eaf8f9;border-color:purple;width:240px"/);
  assert.match(html, /animate-pulse/);
});
