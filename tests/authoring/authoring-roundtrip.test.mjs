/**
 * tests/authoring/authoring-roundtrip.test.mjs
 * Checks Markdown-to-structured-document round trips, including fenced examples and authored group delimiters.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import console from 'node:console';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { docsValToMd, mdToDocsVal, renderMd } from '../../dist/lib/lib/index.js';
import { replaceCanonicalComponents } from '../../dist/lib/lib/docs/markdown-model.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';

// COMPONENTS
import { DocsMd } from '../../dist/lib/components/docs/view.js';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('all authored aside types retain their type and render', () => {
  for (const kind of ['note', 'tip', 'caution', 'danger', 'example', 'warning']) {
    const blocks = mdToDocsVal(`:::${kind}[Title]\n\nBody **strong**.\n\n:::`);
    assert.equal(blocks[0]?.kind, kind);
    const exported = docsValToMd(blocks);
    assert.match(exported, new RegExp(`^:::${kind}\\[Title\\]`));
    const rendered = renderMd(exported);
    assert.match(rendered, new RegExp(`data-docs-aside="${kind}"`));
    assert.match(rendered, /role="note"/);
    assert.match(rendered, /<strong data-docs-callout-title="">Title<\/strong>/);
    assert.doesNotMatch(rendered, /<h[1-6]\b/);
  }
});
test('authored blocks parse and render through the shared package', () => {
  for (const [kind, src, marker] of [
    ['table', '| A | B |\n| --- | --- |\n| 1 | 2 |', '<table'],
    ['table', '<table><tr><th>A</th></tr><tr><td>1</td></tr></table>', '<table'],
    ['code', '```js\nconsole.log(1)\n```', 'data-docs-code-block="view"'],
    ['accordion', '===[Title]\nBody\n===', 'docs-markdown-accordion'],
    ['tabs', '|||[Tab]\nBody\n|||', 'role="tablist"'],
    ['nodes', '<Nodes nodes={`[{"id":"a","type":"origin","data":{"title":"A"}}]`} edges={`[]`} />', 'data-docs-editor-block="Nodes"'],
    ['embed', '<Embed src="https://example.com" title="Example" />', '<iframe'],
  ]) {
    const blocks = mdToDocsVal(src);
    assert.equal(blocks[0]?._type, kind, src);
    assert.ok(renderMd(src).includes(marker), src);
    assert.equal(mdToDocsVal(docsValToMd(blocks))[0]?._type, kind, src);
  }
});
test('canonical component scanning converts supported source without touching code fences', () => {
  const output = replaceCanonicalComponents('<Embed src="https://example.test" title="Example" />\n\n```md\n<Embed src="https://literal.test" />\n```', (block, raw) =>
    block?._type === 'embed' ? 'EMBED' : raw,
  );
  assert.match(output, /^EMBED/);
  assert.match(output, /```md\n<Embed src="https:\/\/literal\.test" \/>\n```/);
});
test('fenced authoring examples stay literal and do not leak parser placeholders', () => {
  const src = ['```md', '===[Further detail]', 'Supporting explanation.', '===', '', '|||[Linux]', 'Linux instructions.', '|||', '```'].join('\n');
  const val = mdToDocsVal(src);
  assert.equal(val.length, 1);
  assert.equal(val[0]?._type, 'code');
  assert.match(val[0].value, /===\[Further detail\]/);
  assert.match(val[0].value, /\|\|\|\[Linux\]/);
  assert.doesNotMatch(renderMd(src), /DOCSBLOCK|DOCSFENCE/);
});
test('accordion bodies can contain fenced delimiter examples', () => {
  const val = mdToDocsVal(['===[Details]', '```md', '===', '```', 'More detail.', '==='].join('\n'));
  assert.equal(val[0]?._type, 'accordion');
  assert.equal(val[0].items[0].content[0]?._type, 'code');
  assert.match(val[0].items[0].content[0].value, /===/);
});

test('Get started workflow and storage tabs remain separate complete groups', async () => {
  const src = await readFile(new URL('../../docs/0-consumer/0-installation/0-getting-started.mdx', import.meta.url), 'utf8');
  // hygiene-ignore single-use -- Keep the parsed tab groups distinct from the rendered HTML assertions below.
  const groups = mdToDocsVal(src).filter((block) => block._type === 'tabs');
  assert.deepEqual(
    groups.map((group) => group.items.map((item) => item.title)),
    [
      ['Automatic', 'Manual'],
      ['Local', 'Remote'],
    ],
  );
  const html = renderToStaticMarkup(createElement(DocsMd, { markdown: src }));
  for (const label of ['Automatic', 'Manual', 'Local', 'Remote']) assert.match(html, new RegExp(`role="tab"[^>]*>${label}<`));
  assert.doesNotMatch(html, /\|\|\|\[(?:Automatic|Manual|Local|Remote)\]/);
});

test('unclosed tab markers report their source line', () => {
  const errs = [];
  // hygiene-ignore single-use -- Restore the captured logger in finally even when parsing throws.
  const orig = console.error;
  console.error = (...args) => errs.push(args);
  try {
    mdToDocsVal('Intro\n\n|||[Build]\n\nBody\n\n|||[Check]\n\nMore\n\n|||');
  } finally {
    console.error = orig;
  }
  assert.equal(errs.length, 1);
  assert.match(errs[0][0], /Unclosed group marker/);
  assert.deepEqual(errs[0][1], { delimiter: '|||', title: 'Build', line: 3 });
});
