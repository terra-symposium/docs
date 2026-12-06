/**
 * tests/workspace/nodes.test.mjs
 * Serializer-safe payload contracts for Docs graph blocks.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeNodesPayload,
  encodeNodesPayload,
  parseNodesMarkup,
} from '../../dist/lib/lib/runtime/nodes.js';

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
test('docs.runtime.nodes.decode-payload accepts raw, JSON, nested JSON, and quoted literal arrays', () => {
  const payload = [{ id: 'node', data: { title: 'A `quote` and $value' } }];
  assert.deepEqual(decodeNodesPayload(payload), payload);
  assert.deepEqual(decodeNodesPayload(JSON.stringify(payload)), payload);
  assert.deepEqual(decodeNodesPayload(JSON.stringify(JSON.stringify(payload))), payload);
  assert.deepEqual(decodeNodesPayload(encodeNodesPayload(payload)), payload);
  assert.deepEqual(decodeNodesPayload(''), []);
  assert.deepEqual(decodeNodesPayload('   '), []);
  assert.deepEqual(decodeNodesPayload('not-json'), []);
  assert.deepEqual(decodeNodesPayload('{"id":"not-an-array"}'), []);
  assert.deepEqual(decodeNodesPayload('"not-json"'), []);
});

// @terra-test-id docs.runtime.nodes.parse-markup.tag
// @terra-test-id docs.runtime.nodes.parse-markup.field-index
// @terra-test-id docs.runtime.nodes.parse-markup.scalar
// @terra-test-id docs.runtime.nodes.parse-markup.jsx
// @terra-test-id docs.runtime.nodes.parse-markup.jsx-field
test('docs.runtime.nodes.parse-markup converts Nodes JSX tags and resolves metadata values', () => {
  const source = [
    "import Nodes from '@src/pages/docs/_components/blocks/nodes';",
    '<Nodes direction={metadata.direction} nodes={[{ id: "a", data: { title: "A > B" } }]} edges={[]} height={metadata.height} proximityConnect />',
  ].join('\n');
  const result = parseNodesMarkup(source, { direction: 'LR', height: 320 });
  assert.doesNotMatch(result, /import Nodes/u);
  assert.match(result, /direction="LR"/u);
  assert.match(result, /height=\{320\}/u);
  assert.match(result, /proximityConnect/u);
  assert.match(result, /"title": "A > B"/u);
  assert.match(result, /edges=\{`\[\s*\]`\}/u);
  assert.equal(
    parseNodesMarkup('<Nodes direction="TB" unknown={value} />'),
    '<Nodes direction="TB" />',
  );
});

// @terra-test-id docs.runtime.nodes.parse-markup.block
// @terra-test-id docs.runtime.nodes.parse-markup.strip-quote-prefix
// @terra-test-id docs.runtime.nodes.parse-markup.attribute-entry
// @terra-test-id docs.runtime.nodes.parse-markup.attribute-key
test('docs.runtime.nodes.parse-markup parses fenced YAML records and quoted block lines', () => {
  const source = [
    '^^^',
    '> direction: LR',
    '> height: 300',
    '> nodes:',
    '>   - id: start',
    '>     type: origin',
    '>     data:',
    '>       title: Start',
    '> edges: []',
    '^^^',
  ].join('\n');
  const result = parseNodesMarkup(source);
  assert.match(result, /direction="LR"/u);
  assert.match(result, /height=\{300\}/u);
  assert.match(result, /"id": "start"/u);
  assert.match(result, /edges=\{`\[\s*\]`\}/u);
});

// @terra-test-id docs.runtime.nodes.parse-markup.assignment-line
test('docs.runtime.nodes.parse-markup parses JSX-style assignment lines alongside YAML', () => {
  const source = [
    '^^^',
    'direction: TB',
    'nodes = [{ id: "node-a", type: "origin", data: { title: "Input" } }] edges = [] height = 420 proximityConnect = true',
    '^^^',
  ].join('\n');
  const result = parseNodesMarkup(source);
  assert.match(result, /direction="TB"/u);
  assert.match(result, /height=\{420\}/u);
  assert.match(result, /proximityConnect/u);
  assert.match(result, /"id": "node-a"/u);
  assert.match(result, /"title": "Input"/u);
});

// @terra-test-id docs.runtime.nodes.parse-markup.loose-literal
test('docs.runtime.nodes.parse-markup quotes bare JS-like values and falls back safely', () => {
  const looseRecord = [
    '^^^',
    'nodes: [{ id: start, type: origin, data: { title: Start } }]',
    'edges: []',
    'direction: LR',
    '^^^',
  ].join('\n');
  const result = parseNodesMarkup(looseRecord);
  assert.match(result, /"id": "start"/u);
  assert.match(result, /"type": "origin"/u);
  assert.match(
    parseNodesMarkup('^^^\n\n^^^'),
    /<Nodes nodes=\{`\[\s*\{ "data": \{ "title": "Start" \}, "id": "start", "type": "terminator" \}\s*\]`\} edges=\{`\[\s*\]`\} \/>/u,
  );
  const malformed = '^^^\nnodes:\n  - id: [invalid\n^^^';
  assert.equal(parseNodesMarkup(malformed), malformed);
  assert.equal(parseNodesMarkup('ordinary text'), 'ordinary text');
});
