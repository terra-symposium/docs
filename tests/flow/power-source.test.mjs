/**
 * tests/flow/power-source.test.mjs
 * Deterministic placement of Power Source graph nodes.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import assert from 'node:assert/strict';
import test from 'node:test';
import { withPowerSrcPositions } from '../../dist/lib/lib/flow/powerSource.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.flow.power-source.positions
test('flow.power-source.positions derives rows, preserves explicit positions, and places endpoints', () => {
  const graph = {
    title: 'Fixture graph',
    nodes: [
      { type: 'origin', id: 'origin' },
      { type: 'content', id: 'first', question: { _ref: 'q1' } },
      {
        type: 'content',
        id: 'explicit',
        question: { _ref: 'q2' },
        position: { row: 8, column: 2 },
      },
      { type: 'content', id: 'malformed', question: { _ref: 'q3' } },
      { type: 'spacer', id: 'spacer', position: { row: 4 } },
      { type: 'terminal', id: 'terminal' },
    ],
  };
  const result = withPowerSrcPositions(graph, [
    { _id: 'q1', question: '  02.3 Introduction' },
    { _id: 'q2', question: '07.1 Explicit row is kept' },
    { _id: 'q3', question: 'Appendix without a numbered title' },
    { _id: 'ignored', question: '' },
  ]);

  assert.deepEqual(result.nodes, [
    { type: 'origin', id: 'origin', position: { row: 0 } },
    { type: 'content', id: 'first', question: { _ref: 'q1' }, position: { row: 2 } },
    { type: 'content', id: 'explicit', question: { _ref: 'q2' }, position: { row: 8 } },
    { type: 'content', id: 'malformed', question: { _ref: 'q3' }, position: { row: 9 } },
    { type: 'spacer', id: 'spacer', position: { row: 4 } },
    { type: 'terminal', id: 'terminal', position: { row: 10 } },
  ]);
  assert.equal(result.title, graph.title);
  assert.deepEqual(graph.nodes[2].position, { row: 8, column: 2 });
});

// @terra-test-id docs.flow.power-source.positions.no-trailing
test('flow.power-source.positions places the terminal after the greatest numbered row when no row is trailing', () => {
  const result = withPowerSrcPositions(
    { nodes: [{ type: 'content', question: { _ref: 'q1' } }, { type: 'terminal' }] },
    [{ _id: 'q1', question: '0004.2 Title' }],
  );
  assert.deepEqual(result.nodes, [
    { type: 'content', question: { _ref: 'q1' }, position: { row: 4 } },
    { type: 'terminal', position: { row: 5 } },
  ]);
});

// @terra-test-id docs.flow.power-source.positions.endpoints-only
test('flow.power-source.positions puts the terminal directly after the origin when there is no content', () => {
  const result = withPowerSrcPositions({ nodes: [{ type: 'origin' }, { type: 'terminal' }] }, []);
  assert.deepEqual(result.nodes, [
    { type: 'origin', position: { row: 0 } },
    { type: 'terminal', position: { row: 1 } },
  ]);
});

// @terra-test-id docs.flow.power-source.positions.duplicate-question-id
test('flow.power-source.positions uses the last question title for duplicate document IDs', () => {
  const graph = {
    nodes: [
      { type: 'content', id: 'numbered', question: { _ref: 'q1' } },
      { type: 'content', id: 'trailing', question: { _ref: 'q2' } },
      { type: 'terminal' },
    ],
  };
  const result = withPowerSrcPositions(graph, [
    { _id: 'q1', question: '01.1 Earlier title' },
    { _id: 'q1', question: '0006.4 Latest title' },
    { _id: 'q2' },
  ]);

  assert.deepEqual(result.nodes, [
    { type: 'content', id: 'numbered', question: { _ref: 'q1' }, position: { row: 6 } },
    { type: 'content', id: 'trailing', question: { _ref: 'q2' }, position: { row: 7 } },
    { type: 'terminal', position: { row: 8 } },
  ]);
  assert.equal(graph.nodes[0].position, undefined);
});
