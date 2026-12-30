/**
 * tests/workspace/runtime.test.mjs
 * Tests shared runtime guards, diagnostics, events, theme detection, and title updates.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { configureDocsHost } from '@terra-symposium/docs';
import {
  canonicalId,
  cn,
  createTrace,
  errorMessage,
  isDarkMode,
  isNumber,
  isRec,
  isString,
  logErr,
  normArcGraph,
  notify,
  resolvedEdges,
  setDocumentTitle,
  validateType,
  warn,
} from '../../dist/lib/lib/runtime/runtime.js';

/**
 * Installs a temporary global value without losing the original property descriptor.
 *
 * @param key Global property name.
 * @param val Disposable test value.
 *
 * @return Cleanup function restoring or deleting the property.
 */
const setGlobal = (key, val) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: val });
  return () => {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  };
};

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.cn
// @terra-test-id docs.runtime.is-rec
// @terra-test-id docs.runtime.is-string
// @terra-test-id docs.runtime.is-number
// @terra-test-id docs.runtime.validate-type
test('runtime classes and guards preserve the supported values and reject mismatches', () => {
  assert.equal(cn('p-2', 'p-4', 'text-sm'), 'p-4 text-sm');
  assert.equal(isRec({ value: 1 }), true);
  assert.equal(isRec(Object.create(null)), true);
  assert.equal(isRec(null), false);
  assert.equal(isRec([]), false);
  assert.equal(isString(''), true);
  assert.equal(isString(new String('value')), false);
  assert.equal(isNumber(3), true);
  assert.equal(isNumber(Number.NaN), false);
  assert.equal(isNumber(Number.POSITIVE_INFINITY), false);
  assert.equal(validateType(['string', 'number'], 3), true);
  assert.equal(validateType(['string'], null), false);
});

// @terra-test-id docs.runtime.warn
// @terra-test-id docs.runtime.log-err
// @terra-test-id docs.runtime.create-trace
// @terra-test-id docs.runtime.create-trace.logger
test('runtime diagnostics add their scope and keep disabled traces silent', () => {
  const calls = [];
  // hygiene-ignore single-use -- Install the console stub before exercising the code; retain its exact cleanup closure.
  const restoreWarn = setGlobal('console', {
    warn: (...args) => calls.push(['warn', ...args]),
    error: (...args) => calls.push(['error', ...args]),
    debug: (...args) => calls.push(['debug', ...args]),
  });
  try {
    warn('Docs', 'careful', { id: 2 });
    logErr('Docs', 'broken');
    createTrace('editor', true)('save', { path: '/guide' });
    createTrace('quiet', false)('ignored');
    assert.deepEqual(calls, [
      ['warn', '[Docs] careful', { id: 2 }],
      ['error', '[Docs] broken', ''],
      ['debug', '[editor] save', { path: '/guide' }],
    ]);
  } finally {
    restoreWarn();
  }
});

// @terra-test-id docs.runtime.error-message
test('runtime error messages prefer Error and host-record messages over fallback text', () => {
  assert.equal(errorMessage(new Error('thrown'), 'fallback'), 'thrown');
  assert.equal(errorMessage({ message: 'host response' }, 'fallback'), 'host response');
  assert.equal(errorMessage({ message: 4 }, 'fallback'), 'fallback');
  assert.equal(errorMessage(null, 'fallback'), 'fallback');
});

// @terra-test-id docs.runtime.notify
test('runtime notifications dispatch the error detail only when a document exists', () => {
  const events = [];
  // hygiene-ignore single-use -- Install the document fixture before exercising the code; retain its exact cleanup closure.
  const restoreDocument = setGlobal('document', {
    dispatchEvent: (event) => events.push(event),
  });
  // hygiene-ignore single-use -- Install the event constructor fixture before exercising the code; retain its exact cleanup closure.
  const restoreEvent = setGlobal(
    'CustomEvent',
    class {
      constructor(type, init) {
        this.type = type;
        this.detail = init.detail;
      }
    },
  );
  try {
    notify({ error: new Error('save failed'), fallback: 'fallback' });
    notify({ error: 'unknown', fallback: 'try again' });
    assert.deepEqual(
      events.map(({ type, detail }) => ({ type, detail })),
      [
        { type: 'docs:notify', detail: { message: 'save failed', variant: 'error' } },
        { type: 'docs:notify', detail: { message: 'try again', variant: 'error' } },
      ],
    );
  } finally {
    restoreEvent();
    restoreDocument();
  }
});

// @terra-test-id docs.runtime.canonical-id
// @terra-test-id docs.runtime.norm-arc-graph
test('runtime identifiers normalize route labels and graph normalization preserves identity', () => {
  assert.equal(canonicalId('  My Guide / Intro  '), 'my-guide---intro');
  assert.equal(canonicalId('A_B-2'), 'a_b-2');
  const graph = { nodes: [{ _key: 'a' }] };
  assert.equal(normArcGraph(graph), graph);
});

// @terra-test-id docs.runtime.is-dark-mode
test('runtime dark-mode probe reflects the document root class and is safe without a document', () => {
  // hygiene-ignore single-use -- Install the document fixture before exercising the code; retain its exact cleanup closure.
  const restoreDocument = setGlobal('document', {
    documentElement: { classList: { contains: (name) => name === 'dark' } },
  });
  try {
    assert.equal(isDarkMode(), true);
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      writable: true,
      value: { documentElement: { classList: { contains: () => false } } },
    });
    assert.equal(isDarkMode(), false);
  } finally {
    restoreDocument();
  }
});

// @terra-test-id docs.runtime.resolved-edges
// @terra-test-id docs.runtime.resolved-edges.visible-nodes
// @terra-test-id docs.runtime.resolved-edges.node-keys
// @terra-test-id docs.runtime.resolved-edges.valid-edges
// @terra-test-id docs.runtime.resolved-edges.find-terminal
// @terra-test-id docs.runtime.resolved-edges.connect-content
// @terra-test-id docs.runtime.resolved-edges.has-outgoing-edge
test('runtime graph edges discard hidden or dangling links and connect unlinked content to terminal', () => {
  assert.deepEqual(
    resolvedEdges({
      nodes: [
        { _key: 'hidden', type: 'content', hidden: true },
        { _key: 'intro', type: 'content' },
        { _key: 'next', type: 'content' },
        { _key: 'existing', type: 'content' },
        { _key: 'terminal', type: 'terminal' },
        { type: 'content' },
        null,
      ],
      edges: [
        { _key: 'ok', source: 'intro', target: 'next' },
        { _key: 'hidden-link', source: 'hidden', target: 'terminal' },
        { _key: 'dangling', source: 'missing', target: 'terminal' },
        { _key: 'bad-shape', source: 1, target: 'terminal' },
        null,
      ],
    }),
    [
      { _key: 'ok', source: 'intro', target: 'next' },
      { _key: 'terminal:next', _type: 'edge', source: 'next', target: 'terminal' },
      { _key: 'terminal:existing', _type: 'edge', source: 'existing', target: 'terminal' },
    ],
  );
  assert.deepEqual(resolvedEdges({ nodes: [{ _key: 'a', type: 'content' }], edges: [] }), []);
  assert.deepEqual(resolvedEdges(null), []);
});

// @terra-test-id docs.runtime.set-document-title
test('runtime title uses host branding as its suffix and alone for an empty title', () => {
  const titles = [];
  // hygiene-ignore single-use -- Install the document fixture before exercising the code; retain its exact cleanup closure.
  const restoreDocument = setGlobal('document', {
    set title(val) {
      titles.push(val);
    },
  });
  try {
    configureDocsHost({
      capabilities: {},
      siteTitle: 'Docs Manual',
      invoke: async () => ({ data: null }),
    });
    setDocumentTitle('Getting started');
    setDocumentTitle('');
    assert.deepEqual(titles, ['Getting started | Docs Manual', 'Docs Manual']);
  } finally {
    restoreDocument();
  }
});
