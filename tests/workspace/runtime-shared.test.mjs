/**
 * tests/workspace/runtime-shared.test.mjs
 * Shared route and path utility contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { configureDocsHost } from '@terra-symposium/docs';
import { actionProxy } from '../../dist/lib/lib/runtime/action-proxy.js';
import { bName, buildRoute, cTitle, dirname, docsPath, docsRootPath, isDocsPath, isEndpointVal, parseRoute, toNodeLabel, toPaths, trimTrailingSlashes } from '../../dist/lib/lib/runtime/shared.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.runtime.shared.root-path
// @terra-test-id docs.runtime.shared.trim-trailing-slashes
test('runtime.shared.root-path defaults to Docs and strips trailing slash runs', () => {
  assert.equal(docsRootPath(), '/docs');
  assert.equal(trimTrailingSlashes('/docs///'), '/docs');
  assert.equal(trimTrailingSlashes('////'), '');
  assert.equal(trimTrailingSlashes('guide'), 'guide');
});

// @terra-test-id docs.runtime.shared.docs-path
test('runtime.shared.docs-path adds the Docs root once for empty and rooted inputs', () => {
  assert.equal(docsPath(), '/docs');
  assert.equal(docsPath('/guide/start'), '/docs/guide/start');
  assert.equal(docsPath('///guide/start'), '/docs/guide/start');
  assert.equal(docsPath('/docs/guide/start'), '/docs/guide/start');
});

// @terra-test-id docs.runtime.shared.is-docs-path
test('runtime.shared.is-docs-path matches only the root and its descendants', () => {
  assert.equal(isDocsPath('/docs'), true);
  assert.equal(isDocsPath('/docs/guide'), true);
  assert.equal(isDocsPath('/docs-old/guide'), false);
  assert.equal(isDocsPath('/'), false);
});

// @terra-test-id docs.runtime.shared.to-paths
// @terra-test-id docs.runtime.shared.to-paths.node-callback
test('runtime.shared.to-paths flattens nested leaves and omits leaves without paths', () => {
  assert.deepEqual(
    toPaths([
      { type: 'leaf', path: 'root.md' },
      { type: 'leaf', title: 'No route' },
      {
        type: 'branch',
        children: [
          { type: 'leaf', path: 'guide/start.md' },
          { type: 'branch', children: [{ type: 'leaf', path: 'guide/deep/topic.mdx' }] },
        ],
      },
    ]),
    ['root.md', 'guide/start.md', 'guide/deep/topic.mdx'],
  );
  assert.deepEqual(toPaths([]), []);
});

// @terra-test-id docs.runtime.shared.endpoint-value
test('runtime.shared.endpoint-value recognizes trimmed API paths and HTTP URLs only', () => {
  for (const value of ['/api/items', ' /API/items ', 'http://example.test', 'HTTPS://example.test']) assert.equal(isEndpointVal(value), true, value);
  for (const value of ['', '/api', 'api/items', 'mailto:a@example.test', 'relative/path']) assert.equal(isEndpointVal(value), false, value);
});

// @terra-test-id docs.runtime.shared.node-label
test('runtime.shared.node-label removes leading underscores without trimming the remainder', () => {
  assert.equal(toNodeLabel('__Hidden title'), 'Hidden title');
  assert.equal(toNodeLabel('Visible'), 'Visible');
  assert.equal(toNodeLabel('___'), '');
});

// @terra-test-id docs.runtime.shared.dirname
test('runtime.shared.dirname preserves root and handles slashless and trailing-slash paths', () => {
  assert.equal(dirname('guide/start.md'), 'guide');
  assert.equal(dirname('start.md'), '.');
  assert.equal(dirname('/guide/'), '/');
  assert.equal(dirname('/'), '.');
});

// @terra-test-id docs.runtime.shared.basename
test('runtime.shared.basename removes only the requested exact suffix', () => {
  assert.equal(bName('/guide/start.md', '.md'), 'start');
  assert.equal(bName('/guide/start.mdx', '.md'), 'start.mdx');
  assert.equal(bName('guide/'), 'guide');
  assert.equal(bName(''), '');
});

// @terra-test-id docs.runtime.shared.title
test('runtime.shared.title trims provided titles and normalizes absent titles to empty', () => {
  assert.equal(cTitle('  A guide  '), 'A guide');
  assert.equal(cTitle(''), '');
  assert.equal(cTitle(), '');
});

// @terra-test-id docs.runtime.shared.build-route
test('runtime.shared.build-route builds root, section, group, and leaf paths', () => {
  assert.equal(buildRoute('index'), '/docs');
  assert.equal(buildRoute('guide'), '/docs/guide');
  assert.equal(buildRoute('guide', 'reference'), '/docs/guide/reference');
  assert.equal(buildRoute('guide', 'reference', 'start'), '/docs/guide/reference/start');
});

// @terra-test-id docs.runtime.shared.parse-route
// @terra-test-id docs.runtime.shared.parse-route.segment-callback
test('runtime.shared.parse-route normalizes URLs, draft/index suffixes, and invalid input', () => {
  assert.deepEqual(parseRoute('/docs/guides/start/index.html?mode=edit#top'), {
    sectionId: 'guides',
    groupId: 'start',
    targetId: 'start',
    pathname: '/docs/guides/start',
  });
  assert.deepEqual(parseRoute('/docs/guides/reference/intro.html.draft'), {
    sectionId: 'guides',
    groupId: 'reference',
    leafId: 'intro',
    targetId: 'intro',
    pathname: '/docs/guides/reference/intro',
  });
  assert.deepEqual(parseRoute('http://[invalid'), {
    sectionId: 'index',
    targetId: 'index',
    pathname: '/docs',
  });
});

// @terra-test-id docs.runtime.shared.host-routing
test('runtime.shared routes defer to the installed host adapters', () => {
  // hygiene-ignore single-use -- Capture the original host action before installing the fixture so teardown restores it.
  const originalInvoke = actionProxy.invoke;
  configureDocsHost({
    capabilities: { read: true },
    invoke: async () => ({ data: null }),
    rootPath: '/manual',
    routePath: (path) => `/manual/custom/${path}`,
    buildRoute: (section, group, leaf) => `/host/${[section, group, leaf].filter(Boolean).join('/')}`,
    resolveRoute: () => ({
      treeId: 'section',
      branchId: 'group',
      leafId: 'leaf',
      targetId: 'leaf',
      pathname: '/host/section/group/leaf',
    }),
  });
  try {
    assert.equal(docsRootPath(), '/manual');
    assert.equal(docsPath('guide/start'), '/manual/custom/guide/start');
    assert.equal(buildRoute('section', 'group', 'leaf'), '/host/section/group/leaf');
    assert.deepEqual(parseRoute('/any/path'), {
      sectionId: 'section',
      groupId: 'group',
      leafId: 'leaf',
      targetId: 'leaf',
      pathname: '/host/section/group/leaf',
    });
  } finally {
    actionProxy.invoke = originalInvoke;
  }
});
