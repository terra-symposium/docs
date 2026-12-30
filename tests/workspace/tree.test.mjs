/**
 * tests/workspace/tree.test.mjs
 * Canonical navigation path and identity contracts.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractAllNodeIds, getSiblings, getStableKey, isIndexFile, keepDeepPath, parseDocsRoute, sanitizeName } from '../../dist/lib/lib/workspace/tree.js';

/*//////////////////////////////////////////////////
FIXTURES
//////////////////////////////////////////////////*/

/**
 * Constructs a read-only navigation leaf for tree resolution tests.
 *
 * @param origName Authored navigation label.
 * @param path Document path, which may be omitted.
 *
 * @return The leaf with the canonical URL and read permission.
 */
const leaf = (origName, path = '') => ({
  type: 'leaf',
  origName,
  path,
  url: `/${origName}`,
  permission: 'read',
});
const tree = [
  {
    type: 'branch',
    origName: 'Guides',
    permission: 'read',
    children: [leaf('Intro', 'guides/index.md'), leaf('Intro', 'guides/intro.md')],
  },
  leaf('Reference', 'reference/index.mdx'),
];

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.tree.parse-route
test('workspace.tree.parse-route treats empty path as the configured root', () => {
  assert.deepEqual(parseDocsRoute(''), {
    sectionId: 'index',
    targetId: 'index',
    pathname: '/docs',
  });
  assert.deepEqual(parseDocsRoute('/docs/guides/intro/index.html?mode=view#examples'), {
    sectionId: 'guides',
    groupId: 'intro',
    targetId: 'intro',
    pathname: '/docs/guides/intro',
  });
});

// @terra-test-id docs.workspace.tree.sanitize-name
test('workspace.tree.sanitize-name replaces each unsupported character while retaining hyphens', () => {
  assert.equal(sanitizeName('Hello, World!'), 'hello--world-');
  assert.equal(sanitizeName(' déjà vu '), '-d-j--vu-');
});

// @terra-test-id docs.workspace.tree.index-file
test('workspace.tree.index-file recognizes index markdown variants only at the path end', () => {
  for (const path of ['index.md', 'guide/index.mdx', '/a/INDEX.MD']) assert.equal(isIndexFile(path), true);
  for (const path of ['index.md.bak', 'my-index.md', 'guide/index.html', '']) assert.equal(isIndexFile(path), false);
});

// @terra-test-id docs.workspace.tree.stable-key
test('workspace.tree.stable-key uses source identity for leaves and branches', () => {
  assert.equal(getStableKey(tree[0]), 'Guides');
  assert.equal(getStableKey(tree[1]), 'Reference');
});

// @terra-test-id docs.workspace.tree.stable-key-fallback
test('workspace.tree.stable-key gives unsupported runtime nodes a generated key', () => {
  // hygiene-ignore single-use -- Capture the original random function before installing the deterministic stub for teardown.
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    assert.equal(getStableKey({ type: 'spacer' }), '0.5');
  } finally {
    Math.random = originalRandom;
  }
});

// @terra-test-id docs.workspace.tree.keep-deep-path
test('workspace.tree.keep-deep-path preserves complete matching suffix segments only', () => {
  assert.equal(keepDeepPath('/docs/guides/intro', '/docs/intro'), '/docs/guides/intro');
  assert.equal(keepDeepPath('/docs/other-intro', '/docs/intro'), '/docs/intro');
  assert.equal(keepDeepPath('/docs/guides/intro', '/docs'), '/docs');
});

// @terra-test-id docs.workspace.tree.extract-node-ids
test('workspace.tree.extract-node-ids returns unique depth-first names and leaf paths', () => {
  assert.deepEqual(extractAllNodeIds(tree), ['Guides', 'Intro', 'guides/index.md', 'guides/intro.md', 'Reference', 'reference/index.mdx']);
});

// @terra-test-id docs.workspace.tree.siblings
test('workspace.tree.get-siblings resolves original-name branches and safe misses', () => {
  assert.equal(getSiblings(tree, ''), tree);
  assert.equal(getSiblings(tree, '.'), tree);
  assert.deepEqual(getSiblings(tree, 'Guides'), tree[0].children);
  assert.deepEqual(getSiblings(tree, 'Guides/missing'), []);
  assert.deepEqual(getSiblings(tree, 'Reference'), []);
  const hosted = [
    {
      type: 'branch',
      origName: 'consumer',
      path: 'consumer',
      permission: 'read',
      children: [
        { type: 'branch', origName: 'consumer/shared', path: 'consumer/shared', permission: 'read', children: [] },
        {
          type: 'branch',
          origName: 'consumer/other',
          path: 'consumer/other',
          permission: 'read',
          children: [{ type: 'branch', origName: 'consumer/other/shared', path: 'consumer/other/shared', permission: 'read', children: [tree[0].children[0]] }],
        },
      ],
    },
  ];
  assert.equal(getSiblings(hosted, 'consumer/shared'), hosted[0].children[0].children);
  assert.equal(getSiblings(hosted, 'consumer/other/shared'), hosted[0].children[1].children[0].children);
});

// @terra-test-id docs.workspace.tree.siblings-empty-branch
test('workspace.tree.get-siblings returns empty for a matching branch without children', () => {
  assert.deepEqual(getSiblings([{ type: 'branch', origName: 'Empty', permission: 'read' }], 'Empty'), []);
});
