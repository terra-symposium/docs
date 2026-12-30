/**
 * tests/workspace/workspace.test.mjs
 * Tests exported workspace dispatch, host action permissions, and shared component registry behavior.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { configureDocsHost, getDocsHostAdapter } from '@terra-symposium/docs';
import { actionProxy } from '../../dist/lib/lib/runtime/action-proxy.js';
import { components } from '../../dist/lib/lib/docs/custom-components.js';

// COMPONENTS
import { DocsWorkspace } from '@terra-symposium/docs';
import React from 'react';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const trees = [
  {
    title: 'Development',
    branches: [
      {
        title: 'Guides',
        leaves: [{ title: 'Intro', href: '/intro', attachments: [{ title: 'Notes', href: '/notes.pdf' }] }],
      },
    ],
  },
];

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.static.forwards-props
// @terra-test-id docs.workspace.static.optional-props
test('public static workspace forwards host and leaf data to its shared renderer', () => {
  const body = React.createElement('p', null, 'Body text');
  const attchs = [{ title: 'Notes', href: '/notes.pdf' }];
  const quiz = { title: 'Check your understanding' };
  const el = DocsWorkspace({
    variant: 'static',
    title: 'Docs',
    homeHref: '/home',
    pageTitle: 'Intro',
    description: 'Site tagline stays in the sidebar.',
    nodes: [],
    hue: null,
    trees,
    currentPath: '/intro',
    rootPath: '/manual/',
    markdown: '',
    sourceMarkdown: 'Original source',
    sourcePath: '',
    content: null,
    quiz,
    attachments: attchs,
    children: body,
  });
  assert.equal(typeof el.type, 'function');
  assert.equal(el.type.name, 'DocsStaticWorkspace');
  assert.equal(el.props.title, 'Docs');
  assert.equal(el.props.homeHref, '/home');
  assert.equal(el.props.pageTitle, 'Intro');
  assert.equal(el.props.description, 'Site tagline stays in the sidebar.');
  assert.equal(el.props.hue, null);
  assert.equal(el.props.trees, trees);
  assert.equal(el.props.currentPath, '/intro');
  assert.equal(el.props.rootPath, '/manual/');
  assert.equal(el.props.markdown, '');
  assert.equal(el.props.sourceMarkdown, 'Original source');
  assert.equal(el.props.sourcePath, '');
  assert.equal(el.props.content, null);
  assert.equal(el.props.quiz, quiz);
  assert.equal(el.props.attachments, attchs);
  assert.equal(el.props.children, body);
});
// @terra-test-id docs.workspace.host.configure-capabilities
// @terra-test-id docs.workspace.host.custom-blocks
// @terra-test-id docs.workspace.host.get-adapter
// @terra-test-id docs.workspace.host.get-adapter-unconfigured
// @terra-test-id docs.workspace.custom-components.registry
test('public host adapter forwards allowed operations and enforces write capabilities', async () => {
  const calls = [];
  const host = {
    capabilities: { read: true, write: true, attachments: false, reorder: false, history: false },
    invoke: async (op, input) => {
      calls.push({ operation: op, input });
      return { data: op };
    },
  };
  assert.equal(getDocsHostAdapter(), undefined);
  // hygiene-ignore single-use -- Capture the component array identity before registration to prove it is retained.
  const componentRegistry = components;
  const firstBlock = { name: 'first', render: () => 'first renderer' };
  const secondBlock = { name: 'second', render: () => 'second renderer' };
  configureDocsHost(host, [firstBlock]);
  assert.equal(components, componentRegistry, 'registration keeps the shared array identity');
  assert.deepEqual(components, [firstBlock]);
  configureDocsHost(host, [secondBlock]);
  assert.deepEqual(components, [secondBlock], 'a new host registration replaces old blocks');
  configureDocsHost(host);
  assert.deepEqual(components, [], 'omitting custom blocks clears host registrations');

  assert.equal(getDocsHostAdapter(), host);
  const payload = { path: 'guides/intro.md' };
  assert.deepEqual(await actionProxy.invoke('read.doc.get', payload), { data: 'read.doc.get' });
  assert.deepEqual(await actionProxy.invoke('write.doc.save', payload), { data: 'write.doc.save' });

  const denied = [
    ['write.attachment.add', /Attachment changes are disabled/],
    ['write.doc.reorder', /Reordering is disabled/],
    ['write.doc.versions.get', /History is disabled/],
  ];
  for (const [op, message] of denied) {
    assert.match((await actionProxy.invoke(op, payload)).error.message, message);
  }

  assert.deepEqual(calls, [
    { operation: 'read.doc.get', input: payload },
    { operation: 'write.doc.save', input: payload },
  ]);

  const fullCapabilityCalls = [];
  configureDocsHost({
    capabilities: { write: true, attachments: true, reorder: true, history: true },
    invoke: async (op, input) => {
      fullCapabilityCalls.push({ operation: op, input });
      return { data: op };
    },
  });
  for (const op of ['write.attachment.add', 'write.doc.reorder', 'write.doc.versions.get']) {
    assert.deepEqual(await actionProxy.invoke(op, payload), { data: op });
  }
  assert.deepEqual(
    fullCapabilityCalls,
    ['write.attachment.add', 'write.doc.reorder', 'write.doc.versions.get'].map((op) => ({
      operation: op,
      input: payload,
    })),
  );

  const readOnlyCalls = [];
  const readOnlyHost = {
    capabilities: { write: false },
    invoke: async (...args) => readOnlyCalls.push(args),
  };
  configureDocsHost(readOnlyHost);
  assert.match((await actionProxy.invoke('write.doc.save', payload)).error.message, /read-only/);
  assert.deepEqual(readOnlyCalls, []);
  assert.equal(getDocsHostAdapter(), readOnlyHost);
});
