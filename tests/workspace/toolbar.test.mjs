/**
 * tests/workspace/toolbar.test.mjs
 * Docs editor selection to toolbar block mapping.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { toolbarFocusValue } from '../../dist/lib/lib/workspace/toolbar.js';

/**
 * Builds a minimal element-shaped fixture for toolbar selection without a browser.
 *
 * @param tagName Element tag name supplied by the fixture.
 * @param text Nearest text ancestor, or null.
 * @param cell Nearest table cell, or null.
 * @param block Nearest structured editor block, or null.
 * @param matches Selector strings accepted by the fixture.
 *
 * @return Element-like fixture supporting the selection predicates.
 */
const element = ({ tagName = 'SPAN', text = null, cell = null, block = null, matches = [] } = {}) => ({
  tagName,
  closest(selector) {
    if (selector === 'h1, h2, h3, h4, h5, h6, p') return text;
    if (selector === 'td, th') return cell;
    if (selector.includes('[data-docs-editor-block]')) return block;
    return null;
  },
  matches(selector) {
    return matches.includes(selector);
  },
});

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.toolbar.heading-and-table
test('docs.workspace.toolbar.heading-and-table gives text semantics precedence', () => {
  assert.equal(toolbarFocusValue(element({ text: { tagName: 'H2' } }), []), 'h2');
  assert.equal(
    toolbarFocusValue(
      element({
        cell: { closest: () => ({}) },
        block: { getAttribute: () => 'DocsTable' },
      }),
      [],
    ),
    'p',
  );
});

// @terra-test-id docs.workspace.toolbar.block-kind
test('docs.workspace.toolbar.block-kind maps known Docs blocks and allowed custom kinds', () => {
  const block = (kind) => ({
    getAttribute: (name) => (name === 'data-docs-editor-block' ? kind : null),
    matches: () => false,
  });
  assert.equal(toolbarFocusValue(element({ block: block('Nodes') }), []), 'nodes');
  assert.equal(toolbarFocusValue(element({ block: block('callout') }), []), 'aside');
  assert.equal(toolbarFocusValue(element({ block: block('CustomGraph') }), ['customgraph']), 'customgraph');
  assert.equal(toolbarFocusValue(element({ block: block('CustomGraph') }), []), null);
});

// @terra-test-id docs.workspace.toolbar.data-attribute-fallback
test('docs.workspace.toolbar.data-attribute-fallback reads legacy data-block kinds', () => {
  assert.equal(
    toolbarFocusValue(
      element({
        block: {
          getAttribute: (name) => (name === 'data-block' ? 'table' : null),
          matches: () => false,
        },
      }),
      [],
    ),
    'table',
  );
});

// @terra-test-id docs.workspace.toolbar.math-and-component
test('docs.workspace.toolbar.math-and-component recognizes editor roots and math wrappers', () => {
  const block = (selector) => ({
    getAttribute: () => null,
    matches: (candidate) => candidate.includes(selector),
  });
  assert.equal(toolbarFocusValue(element({ block: block('.math-wrapper') }), []), 'math');
  assert.equal(toolbarFocusValue(element({ block: block('[data-docs-view-root="true"]') }), []), 'component');
  assert.equal(toolbarFocusValue(element(), []), null);
});
