/**
 * tests/authoring/content-markdown.test.mjs
 * Direct contracts for Markdown-to-content serializers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { atomicTableHtml, codeJsx, codeSrcJsx, fmtRawTable, mdTableToHtml, quote, renderMd, stringifyCodeValue } from '../../dist/lib/lib/runtime/content/markdown.js';

// DATA
import { TABLE_TAG } from '../../dist/lib/lib/runtime/content/markdown.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.content.markdown.quote
// @terra-test-id docs.content.markdown.stringify-code
// @terra-test-id docs.content.markdown.code-jsx
// @terra-test-id docs.content.markdown.code-source-jsx
test('code serializers quote attributes and preserve executable source as text', () => {
  assert.equal(quote('a"b\\c'), '"a\\"b\\\\c"');
  assert.equal(stringifyCodeValue('{`line\\nnext`}'), 'line\nnext');
  assert.equal(stringifyCodeValue('{`\\r\\n`}'), '\r\n');
  assert.equal(stringifyCodeValue(12n), '12');
  assert.equal(stringifyCodeValue(false), 'false');
  assert.equal(stringifyCodeValue(null), '');
  assert.equal(stringifyCodeValue({ nested: true }), '{\n  "nested": true\n}');
  const cyclic = {};
  cyclic.self = cyclic;
  assert.equal(stringifyCodeValue(cyclic), '[object Object]');
  assert.match(codeJsx(' ts ', 'const x = `a`; $value'), /<Code language="ts">/);
  assert.match(codeJsx(undefined, 'value'), /<Code>/);
  assert.match(codeJsx('js', 'const x = `a`; $value'), /\\`a\\`/);
  assert.match(codeSrcJsx(' md ', 'guide".md'), /language="md" source="guide\\"\.md"/);
  assert.match(codeSrcJsx(undefined, 'guide.md'), /<Code source="guide\.md" \/>/);
});

// @terra-test-id docs.content.markdown.table-to-html
test('pipe tables validate shape and render escaped pipes and cells', () => {
  assert.equal(
    mdTableToHtml('| Name | Note |\n| --- | --- |\n| Ada | a\\|b & <c> |'),
    '<table><thead><tr><th>Name</th><th>Note</th></tr></thead><tbody><tr><td>Ada</td><td>a|b &amp; &lt;c&gt;</td></tr></tbody></table>',
  );
  assert.equal(
    mdTableToHtml('A | B\n--- | ---\nx | y', (cell) => `<i>${cell}</i>`),
    '<table><thead><tr><th><i>A</i></th><th><i>B</i></th></tr></thead><tbody><tr><td><i>x</i></td><td><i>y</i></td></tr></tbody></table>',
  );
  assert.equal(mdTableToHtml(''), null);
  assert.equal(mdTableToHtml('| A |\n| --- |\n\n| x |'), null);
  assert.equal(mdTableToHtml('| A | B |\n| --- |\n| x | y |'), null);
  assert.equal(mdTableToHtml('| A |\n| nope |\n| x |'), null);
});

// @terra-test-id docs.content.markdown.render-markdown
test('Markdown fallback escapes prose while retaining supported inline and block structure', () => {
  assert.equal(renderMd('  \n  '), '');
  assert.equal(
    renderMd('A **bold** and _soft_ line with `x&y` and [link](https://e.test/?a=1&b=2).\nNext'),
    'A <strong>bold</strong> and <em>soft</em> line with <code>x&amp;y</code> and <a href="https://e.test/?a=1&amp;b=2">link</a>.<br />Next',
  );
  assert.equal(renderMd('```<script>\n<&>\n```'), '<pre><code class="language-&lt;script&gt;">&lt;&amp;&gt;</code></pre>');
});

// @terra-test-id docs.content.markdown.format-table
// @terra-test-id docs.content.markdown.table-tag
// @terra-test-id docs.content.markdown.atomic-table-html
test('raw table helpers recognize full tables, normalize nesting, and remove styles', () => {
  assert.equal(TABLE_TAG.test('<table><tr><td>x</td></tr></table>'), true);
  assert.equal(TABLE_TAG.test('<tableau>'), false);
  assert.equal(fmtRawTable('<p>ordinary text</p>'), '<p>ordinary text</p>');
  assert.equal(
    fmtRawTable('<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>B</td></tr></tbody></table>'),
    '\t<table>\n\t\t<thead>\n\t\t\t<tr>\n\t\t\t<th>A</th>\n\t\t</tr>\n\t</thead>\n\t\t<tbody>\n\t\t\t<tr>\n\t\t\t<td>B</td>\n\t\t</tr>\n\t</tbody>\n</table>',
  );
  assert.equal(atomicTableHtml('  <table style="color:red"><tr><td style="x">A</td></tr><style>.x{}</style></table>  '), '<table><tr><td>A</td></tr></table>');
});
