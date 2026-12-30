/**
 * tests/tooling/hosted-navigation.test.mjs
 * Verifies the packaged hosted Docs route, tree and search functions against actual-style stored paths.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { routeFor, pathForRoute, buildHostedTree, buildHostedRoute, resolveHostedRoute, hostedSearchIndex } from '../../runtime/navigation.mjs';

const pages = [
  { path: 'index.md', title: 'Docs', description: 'Repository overview', source: 'Public home.' },
  { path: '0-consumer/0-installation/0-getting-started.mdx', title: 'Getting Started', description: '', source: 'Choose a workflow and document source.' },
  { path: '0-consumer/1-authoring/1-leaf/index.md', title: 'Leaf', description: '', source: 'Write a clear Docs page.' },
  { path: '1-developer/0-overview/0-overview.mdx', title: 'Overview', description: '', source: 'Restricted developer document.' },
];

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('hosted routes resolve real direct Markdown leaves, nested indexes and the home page', () => {
  for (const page of pages) {
    assert.equal(pathForRoute(routeFor(page.path), pages), page.path);
    assert.equal(pathForRoute(page.path, pages), page.path);
  }
  assert.equal(pathForRoute('/0-consumer/0-installation/0-getting-started/?mode=edit#intro', pages), pages[1].path);
  assert.equal(pathForRoute('/not-found/', pages), 'not-found/index.md');
  assert.equal(routeFor('index.mdx'), '/');
  assert.equal(pathForRoute('/broken%ZZ/', pages), null);
  assert.equal(pathForRoute('/broken%ZZ.mdx', pages), null);
  assert.equal(pathForRoute('/' + pages[1].path, pages), pages[1].path);
});

test('hosted navigation keeps actual tree hierarchy and excludes every unreadable document', () => {
  const tree = buildHostedTree(
    pages,
    (path) => path === 'index.md' || path.startsWith('0-consumer/'),
    (path) => path === '0-consumer' || path.startsWith('0-consumer/'),
  );
  assert.deepEqual(
    tree.map((n) => n.origName),
    ['pages', '0-consumer'],
  );
  const consumer = tree[1];
  assert.deepEqual(
    consumer.children.map((n) => n.origName),
    ['0-consumer/0-installation', '0-consumer/1-authoring'],
  );
  assert.equal(consumer.children[0].children[0].path, pages[1].path);
  assert.equal(consumer.children[0].children[0].permission, 'write');
  assert.equal(tree[0].children[0].permission, 'read');
  assert.ok(!JSON.stringify(tree).includes('1-developer'));
  assert.equal(buildHostedRoute(tree, '0-consumer', '0-consumer/0-installation', pages[1].path), routeFor(pages[1].path));
  assert.equal(buildHostedRoute(tree, '0-consumer', '0-consumer/1-authoring'), routeFor(pages[2].path));
  assert.equal(buildHostedRoute(tree, '1-developer', undefined, pages[3].path), '/');
  assert.deepEqual(resolveHostedRoute(`${routeFor(pages[1].path)}?mode=edit#intro`, tree), {
    treeId: '0-consumer',
    branchId: '0-consumer/0-installation',
    leafId: pages[1].path,
    targetId: pages[1].path,
    pathname: `${routeFor(pages[1].path)}?mode=edit#intro`,
  });
});

test('hosted search never serializes denied paths, titles or text and follows current path access', () => {
  const index = hostedSearchIndex(pages, (path) => path.startsWith('0-consumer/'));
  assert.deepEqual(
    index.map((p) => p.href),
    [routeFor(pages[1].path), routeFor(pages[2].path)],
  );
  assert.ok(!JSON.stringify(index).includes('Restricted developer document.'));
  assert.ok(!JSON.stringify(index).includes('1-developer'));
  assert.deepEqual(
    hostedSearchIndex(pages, () => false),
    [],
  );
  assert.deepEqual(
    hostedSearchIndex(pages, (path) => path.startsWith('1-developer/')).map((p) => p.title),
    ['Overview'],
  );
});

test('nested repeated branch names resolve by globally stable authoring paths', () => {
  const repeated = [
    { path: '0-consumer/0-installation/shared/a.mdx', title: 'Alpha', description: '', source: 'Alpha.' },
    { path: '0-consumer/1-authoring/shared/b.mdx', title: 'Beta', description: '', source: 'Beta.' },
  ];
  const tree = buildHostedTree(
    repeated,
    () => true,
    () => true,
  );
  assert.equal(tree[0].children[0].children[0].title, 'Shared');
  assert.equal(tree[0].children[1].children[0].title, 'Shared');
  assert.notEqual(tree[0].children[0].children[0].origName, tree[0].children[1].children[0].origName);
  assert.equal(buildHostedRoute(tree, '0-consumer', '0-consumer/1-authoring/shared'), routeFor(repeated[1].path));
  assert.equal(resolveHostedRoute(routeFor(repeated[0].path), tree).branchId, '0-consumer/0-installation/shared');
  assert.equal(resolveHostedRoute(routeFor(repeated[1].path), tree).branchId, '0-consumer/1-authoring/shared');
});
