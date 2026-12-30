/**
 * tests/workspace/nodes.test.mjs
 * Serializer-safe payload contracts for Docs graph blocks.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeNodesPayload, encodeNodesPayload, parseNodesPayload, validateNodesBlockData } from '../../dist/lib/lib/runtime/nodes.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.nodes.encode-payload
test('docs.runtime.nodes.encode-payload sorts object keys and escapes MDX delimiters', () => {
  const payload = [{ z: 'literal ` tick', a: 'cash $5 and slash \\', nested: { y: true, x: 2 } }];
  const encoded = encodeNodesPayload(payload);
  assert.equal(encoded.startsWith('`['), true);
  assert.match(encoded, /"a":/u);
  assert.ok(encoded.indexOf('"a":') < encoded.indexOf('"z":'));
  assert.match(encoded, /\\`/u);
  assert.match(encoded, /\\\$/u);
  assert.deepEqual(decodeNodesPayload(encoded), payload);
  assert.equal(encodeNodesPayload(null), '`[]`');
  assert.equal(encodeNodesPayload({ nodes: [] }), '`[]`');
});

// @terra-test-id docs.runtime.nodes.decode-payload
test('docs.runtime.nodes.decode-payload accepts structured and canonical serialized arrays', () => {
  const payload = [{ id: 'node', data: { title: 'A `quote` and $value' } }];
  assert.deepEqual(decodeNodesPayload(payload), payload);
  assert.deepEqual(decodeNodesPayload(JSON.stringify(payload)), payload);
  assert.deepEqual(decodeNodesPayload(JSON.stringify(JSON.stringify(payload))), []);
  assert.deepEqual(decodeNodesPayload(encodeNodesPayload(payload)), payload);
  assert.deepEqual(decodeNodesPayload(''), []);
  assert.deepEqual(decodeNodesPayload('   '), []);
  assert.deepEqual(decodeNodesPayload('not-json'), []);
  assert.deepEqual(decodeNodesPayload('{"id":"not-an-array"}'), []);
  assert.deepEqual(decodeNodesPayload('"not-json"'), []);
});

// @terra-test-id docs.runtime.nodes.parse-payload
// @terra-test-id docs.runtime.nodes.validation
test('docs.runtime.nodes.validation reports malformed and disconnected diagrams', () => {
  const nodes = [
    { id: 'start', type: 'origin', data: { title: 'Start' } },
    { id: 'finish', type: 'terminator', data: { title: 'Finish' } },
  ];
  assert.deepEqual(parseNodesPayload('not-json'), { items: [], valid: false });
  assert.deepEqual(parseNodesPayload(JSON.stringify(JSON.stringify(nodes))), { items: [], valid: false });
  assert.equal(validateNodesBlockData('not-json', '[]'), 'Diagram data is invalid: nodes must be a JSON array.');
  assert.equal(validateNodesBlockData('[]', '[]'), 'Diagram data is invalid: add at least one node.');
  assert.equal(validateNodesBlockData(nodes, '[{"id":"bad-edge","source":"start","target":"missing"}]'), 'Diagram data is invalid: edge "bad-edge" refers to a missing node.');
  assert.equal(validateNodesBlockData(nodes, 'not-json'), 'Diagram data is invalid: edges must be a JSON array.');
  assert.equal(validateNodesBlockData(nodes, [{ id: 'start-finish', source: 'start', target: 'finish' }]), undefined);
});
