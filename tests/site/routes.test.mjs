/**
 * tests/site/routes.test.mjs
 * Checks base-aware route generation, fallback navigation, and asset URL rewriting.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { firstAvailableLeafHref, notFoundHomeHref, pageHref } from '../../src/site/src/lib/routes.ts';
import { basePathRemarkPlugin } from '../../src/site/base-path-remark-plugin.mjs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.site.routes.page-href
test('Docs page routes preserve a non-root deployment base', () => {
  assert.equal(pageHref('', '/preview/'), '/preview/');
  assert.equal(pageHref('guide/start', 'preview'), '/preview/guide/start/');
});

// @terra-test-id docs.site.routes.catalog-fallback
test('404 fallback selects a visible catalog leaf under its configured base', () => {
  assert.equal(
    firstAvailableLeafHref(
      [],
      [
        { slug: '', hidden: false },
        { slug: '404', hidden: false },
        { slug: 'guide/start', hidden: false },
        { slug: 'guide/hidden', hidden: true },
      ],
      '/preview/',
    ),
    '/preview/guide/start/',
  );
});

// @terra-test-id docs.site.routes.not-found-home
test('404 home uses the same base-aware leaf selection and root fallback', () => {
  assert.equal(notFoundHomeHref([], [{ slug: 'guide/start', hidden: false }], '/preview/'), '/preview/guide/start/');
  assert.equal(notFoundHomeHref([], [], '/preview/'), '/preview/');
});

// @terra-test-id docs.site.routes.navigation-leaf
test('404 fallback prefers a non-agent navigation leaf and ignores the base root', () => {
  assert.equal(
    firstAvailableLeafHref(
      [
        {
          id: 'agents/introduction',
          title: 'Agent introduction',
          href: '/preview/agents/introduction/',
        },
        {
          id: 'guide',
          title: 'Guide',
          href: '/preview/',
          children: [{ id: 'guide/start', title: 'Start', href: '/preview/guide/start/' }],
        },
      ],
      [],
      '/preview/',
    ),
    '/preview/guide/start/',
  );
});

// @terra-test-id docs.site.routes.agent-fallback
test('404 fallback retains an agent leaf when no other navigation leaf exists', () => {
  // Keep the first agent leaf when every available navigation leaf is agent-only.
  assert.equal(
    firstAvailableLeafHref(
      [
        { id: 'agents/introduction', title: 'Agent introduction', href: '/agents/introduction/' },
        {
          id: 'agents/reference',
          title: 'Agent reference',
          href: '/agents/reference/',
        },
      ],
      [],
    ),
    '/agents/introduction/',
  );
});

// @terra-test-id docs.site.routes.empty-catalog
test('empty Docs catalogs have no fallback leaf', () => {
  assert.equal(firstAvailableLeafHref([], [], '/preview/'), undefined);
  assert.equal(notFoundHomeHref([], [], '/preview/'), '/preview/');
});

// @terra-test-id docs.site.base-path.rewrite
test('non-root base rewriting prefixes Markdown and MDX asset URLs without duplicating the base', () => {
  const tree = {
    type: 'root',
    children: [
      { type: 'link', url: '/' },
      { type: 'link', url: '/guide/start/' },
      { type: 'link', url: '/preview/' },
      { type: 'image', url: '/assets/diagram.svg' },
      { type: 'definition', url: '/assets/reference.pdf' },
      {
        type: 'html',
        value: '<img src="/assets/raw.png?size=2#crop"><a href="/preview/guide/?q=1">Guide</a>',
      },
      { type: 'mdxJsxAttribute', name: 'src', value: '/preview/assets/already.png' },
      { type: 'mdxJsxAttribute', name: 'href', value: 'https://example.com/guide' },
      {
        type: 'mdxJsxFlowElement',
        name: 'a',
        attributes: [
          { type: 'mdxJsxAttribute', name: 'href', value: '/guide/start/' },
          { type: 'mdxJsxAttribute', name: 'src', value: '/preview?mode=1#anchor' },
          { type: 'mdxJsxAttribute', name: 'href', value: { type: 'mdxJsxAttributeValueExpression', value: `'/untouched/'` } },
        ],
        children: [{ type: 'mdxJsxTextElement', name: 'img', attributes: [{ type: 'mdxJsxAttribute', name: 'src', value: '/assets/diagram.svg' }], children: [] }],
      },
      {
        type: 'paragraph',
        children: [
          { type: 'link', url: '//cdn.example.com/guide' },
          { type: 'link', url: '#section' },
          { type: 'link', url: 'relative/guide' },
          { type: 'link', url: 42 },
        ],
      },
    ],
  };

  basePathRemarkPlugin({ base: '/preview/' })(tree);

  assert.deepEqual(
    tree.children.map((n) => n.url ?? n.value),
    [
      '/preview/',
      '/preview/guide/start/',
      '/preview/',
      '/preview/assets/diagram.svg',
      '/preview/assets/reference.pdf',
      '<img src="/preview/assets/raw.png?size=2#crop"><a href="/preview/guide/?q=1">Guide</a>',
      '/preview/assets/already.png',
      'https://example.com/guide',
      undefined,
      undefined,
    ],
  );
  assert.equal(tree.children.at(-2).attributes[0].value, '/preview/guide/start/');
  assert.equal(tree.children.at(-2).attributes[1].value, '/preview/?mode=1#anchor');
  assert.equal(tree.children.at(-2).attributes[2].value.value, `'/untouched/'`);
  assert.equal(tree.children.at(-2).children[0].attributes[0].value, '/preview/assets/diagram.svg');
  assert.deepEqual(
    tree.children.at(-1).children.map((n) => n.url),
    ['//cdn.example.com/guide', '#section', 'relative/guide', 42],
  );
});
