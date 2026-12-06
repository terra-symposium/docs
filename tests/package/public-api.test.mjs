import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as Docs from '@terra-symposium/docs';

// @terra-test-id docs.authoring.math.inline.render
test('package entry point exposes the supported renderer and workspace contracts', () => {
  for (const name of [
    'Docs',
    'DocsSiteLayout',
    'DocsStaticWorkspace',
    'DocsLocalWorkspace',
    'DocsWorkspace',
    'TerraDocsWorkspace',
    'DocsTextBlock',
    'DocsHeading',
    'DocsImage',
    'DocsRichBlock',
    'DocsMd',
    'renderMd',
    'parseDocsQuiz',
    'configureDocsHost',
    'getDocsHostAdapter',
  ]) {
    assert.equal(typeof Docs[name], 'function', `${name} is a runtime package export`);
  }

  assert.equal(Docs.DocsWorkspace, Docs.TerraDocsWorkspace);
  assert.equal(Docs.docsTextBlocks.h2, Docs.DocsTextBlock);
  assert.match(
    renderToStaticMarkup(createElement(Docs.DocsImage, { value: { src: '/api.png', alt: 'API' } })),
    /<img[^>]*src="\/api.png"[^>]*alt="API"/,
  );
  const heading = renderToStaticMarkup(
    createElement(Docs.DocsHeading, { level: 'h2' }, 'Why this matters!'),
  );
  assert.match(heading, /<h2 id="why-this-matters">/);
  assert.match(heading, /aria-label="Copy link to Why this matters!"/);
  assert.match(Docs.renderMd('## Package API'), /<h2[^>]*>.*Package API.*<\/h2>/);
});

// @terra-test-id docs.heading.slug.unicode
test('public heading IDs preserve canonical Unicode letters and numbers', () => {
  const heading = renderToStaticMarkup(
    createElement(Docs.DocsHeading, { level: 'h2' }, 'Cafe\u0301 東京 ２０２６'),
  );

  assert.match(heading, /<h2 id="café-東京-２０２６">/);
});

// @terra-test-id docs.heading.slug.punctuation
test('public heading IDs collapse punctuation runs and trim boundary separators', () => {
  const heading = renderToStaticMarkup(
    createElement(Docs.DocsHeading, { level: 'h2' }, ' -- Café… 東京! -- '),
  );

  assert.match(heading, /<h2 id="café-東京">/);
});

// @terra-test-id docs.heading.component.nested-text
test('public heading controls derive their accessible label from nested children', () => {
  const heading = renderToStaticMarkup(
    createElement(
      Docs.DocsHeading,
      { level: 'h3' },
      createElement('span', null, 'Nested ', createElement('strong', null, 'heading')),
    ),
  );

  assert.match(heading, /<h3 id="nested-heading">/);
  assert.match(heading, /aria-label="Copy link to Nested heading"/);
});

test('public image helpers normalize Markdown and derive accessible alt text', () => {
  assert.equal(
    Docs.toImgMd('/maps/city.png', '  [City] map  '),
    '\n![City map](</maps/city.png>)\n',
  );
  assert.equal(Docs.toImgMd('/maps/city.png'), '\n![](</maps/city.png>)\n');
  assert.equal(Docs.toImgAlt('city-center_map.png'), 'city center map');
  assert.equal(Docs.toImgAlt('diagram'), 'diagram');
});

test('public editor block defaults contain fresh, editable values', () => {
  const first = Docs.defaultDocsBlock('callout');
  const second = Docs.defaultDocsBlock('callout');
  assert.deepEqual(first, {
    _type: 'callout',
    kind: 'info',
    title: 'Note',
    content: [],
  });
  first.content.push({ _type: 'block', children: [] });
  assert.deepEqual(second.content, []);
});

test('public block metadata and icon exports match the supported editor schema', () => {
  assert.deepEqual(Docs.ATTCH_TYPES, [
    'document',
    'image',
    'youtube',
    'website',
    'tsdocs',
    'other',
  ]);
  assert.deepEqual(Object.keys(Docs.DOCS_BLOCK_FIELDS).sort(), [
    'callout',
    'code',
    'docImage',
    'embed',
    'math',
    'nodes',
    'quiz',
    'raw',
    'table',
    'tsDocs',
  ]);
  assert.deepEqual(
    Docs.DOCS_BLOCK_FIELDS.table.map(({ name, type }) => [name, type]),
    [
      ['header', 'string'],
      ['rows', 'array'],
      ['markdown', 'string'],
    ],
  );
  assert.deepEqual(
    Docs.DOCS_BLOCK_FIELDS.callout.map(({ name, type }) => [name, type]),
    [
      ['kind', 'string'],
      ['title', 'string'],
      ['content', 'array'],
      ['markdown', 'string'],
    ],
  );
  assert.match(
    renderToStaticMarkup(createElement(Docs.DOCS_BLOCK_ICONS.table, { 'aria-hidden': true })),
    /<svg[^>]*aria-hidden="true"/,
  );
});

test('public rich-block renderers show authored read-only content', () => {
  const block = (node) => ({ attributes: {}, children: null, node, path: [], readOnly: true });
  const paragraph = (text) => ({
    _key: `block-${text}`,
    _type: 'block',
    style: 'normal',
    markDefs: [],
    children: [{ _key: `span-${text}`, _type: 'span', marks: [], text }],
  });
  const cell = (text) => ({
    _key: `cell-${text}`,
    _type: 'cell',
    content: [paragraph(text)],
  });

  const callout = renderToStaticMarkup(
    createElement(
      Docs.renderCallout,
      block({
        kind: 'warning',
        title: 'Check the route',
        content: [paragraph('Verify the path.')],
      }),
    ),
  );
  assert.match(callout, /data-docs-aside="warning"/);
  assert.match(callout, /Check the route/);

  const code = renderToStaticMarkup(
    createElement(Docs.renderCode, block({ language: 'javascript', value: 'return 42;' })),
  );
  assert.match(code, /return 42;/);

  const image = renderToStaticMarkup(
    createElement(
      Docs.renderImage,
      block({ url: '/map.png', alt: 'Route map', width: 320, height: 200 }),
    ),
  );
  assert.match(image, /<img[^>]*src="\/map.png"[^>]*alt="Route map"/);
  assert.match(image, /width="320" height="200"/);

  const math = renderToStaticMarkup(
    createElement(Docs.renderMathBlock, block({ code: 'x^2', inline: false })),
  );
  assert.match(math, /class="[^"]*katex/);
  assert.match(math, /x/);

  const table = renderToStaticMarkup(
    createElement(
      Docs.renderTable,
      block({
        header: 'Stages',
        rows: [
          { _key: 'headers', _type: 'row', cells: [cell('Stage'), cell('Owner')] },
          { _key: 'values', _type: 'row', cells: [cell('Render'), cell('Docs')] },
        ],
      }),
    ),
  );
  assert.match(table, /data-docs-editor-block="DocsTable"/);
  assert.match(table, /<h3 class="sr-only">Stages<\/h3>/);
  assert.match(table, /<th[^>]*><\/th>/);

  const richBlock = renderToStaticMarkup(
    createElement(Docs.DocsRichBlock, {
      block: {
        _type: 'callout',
        kind: 'tip',
        title: 'Public package block',
        content: [paragraph('Rendered through the root export.')],
      },
    }),
  );
  assert.match(richBlock, /data-docs-aside="tip"/);
  assert.match(richBlock, /Rendered through the root export\./);
});

test('public editor, navigation, inline math, TypeDoc selector, and quiz components render their contracts', () => {
  const content = renderToStaticMarkup(
    createElement(Docs.DocsContentEditor, {
      content: [
        {
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [{ _type: 'span', marks: [], text: 'Read-only article' }],
        },
      ],
      readOnly: true,
    }),
  );
  assert.match(content, /aria-label="Content preview"/);
  assert.match(content, /Read-only article/);

  const navigation = renderToStaticMarkup(
    createElement(Docs.DocsNavigation, {
      nodes: [
        {
          title: 'Reference',
          href: '/docs/reference/',
          children: [{ title: 'Alpha', href: '/docs/reference/alpha/' }],
        },
        { title: 'Unlinked group', children: [{ title: 'Beta', href: '/docs/reference/beta/' }] },
      ],
      currentPath: '/docs/reference/alpha/',
    }),
  );
  assert.match(navigation, /<nav[^>]*aria-label="Documentation"/);
  assert.match(navigation, /href="\/docs\/reference\/alpha\/" aria-current="page"/);
  assert.match(navigation, /<span>Unlinked group<\/span>/);

  const inlineMath = renderToStaticMarkup(
    createElement(Docs.DocsInlineMath, {
      attributes: { 'data-test-inline': 'true' },
      children: 'after',
      node: { code: 'x^2' },
    }),
  );
  assert.match(inlineMath, /data-terra-inline="math"/);
  assert.match(inlineMath, /class="[^"]*katex/);
  assert.match(inlineMath, /after/);

  const selector = renderToStaticMarkup(
    createElement(Docs.TsDocsSelect, { value: 'lib/local', onChange: () => {}, variant: 'inline' }),
  );
  assert.match(selector, /Loading scopes/);

  const authoredQuiz = renderToStaticMarkup(
    createElement(Docs.DocsQuizBlock, {
      data: {
        title: 'Route quiz',
        questions: [
          { title: 'Routing', prompt: 'Which component forwards packets?', answer: 'A router' },
        ],
      },
    }),
  );
  assert.match(authoredQuiz, /aria-label="Route quiz"/);
  assert.match(authoredQuiz, /Which component forwards packets\?/);

  const invalidQuiz = renderToStaticMarkup(createElement(Docs.DocsQuizBlock, { data: null }));
  assert.match(invalidQuiz, /role="alert"/);
  assert.match(invalidQuiz, /must be a JSON object/);

  const quizGenerator = renderToStaticMarkup(
    createElement(Docs.DocsQuizGenerator, { title: 'Networking', markdown: '## Routes' }),
  );
  assert.match(quizGenerator, /aria-label="Quiz generator"/);
  assert.match(quizGenerator, /Number of questions/);
});

// @terra-test-id docs.authoring.math.inline.empty-source
test('public inline math accepts a missing formula while retaining its inline wrapper', () => {
  const inlineMath = renderToStaticMarkup(
    createElement(Docs.DocsInlineMath, {
      attributes: { 'data-test-inline': 'missing-source' },
      children: 'formula unavailable',
      node: {},
    }),
  );

  assert.match(inlineMath, /data-test-inline="missing-source"/);
  assert.match(inlineMath, /data-terra-inline="math"/);
  assert.match(inlineMath, /contentEditable="false"/);
  assert.match(inlineMath, /formula unavailable/);
});
