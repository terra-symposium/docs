/**
 * tests/styles.test.mjs
 * Checks the generated Docs styles and required package imports.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import postcss from 'postcss';
import { fileURLToPath } from 'node:url';
import { readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

// DATA
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const root = fileURLToPath(new URL('../', import.meta.url));

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('Docs ships generated utilities separately from prose and vendor CSS', async () => {
  const utilities = await readFile(`${root}/dist/lib/utilities.css`, 'utf8');
  const prose = await readFile(`${root}/dist/lib/prose.css`, 'utf8');
  assert.doesNotMatch(utilities, /@import\s|@tailwind\s|@terra-symposium\/styling\/ui\.css/);
  assert.match(utilities, /\.flex\s*\{\s*display:\s*flex\s*\}/);
  assert.match(utilities, /\.md\\:hidden\s*\{\s*display:\s*none\s*\}/);
  assert.match(utilities, /\.max-w-3xl\s*\{/);
  assert.match(utilities, /\.font-docs\s*\{/);
  assert.match(utilities, /\.max-w-5xl\s*\{/);
  assert.doesNotMatch(utilities, /\.grain\s*\{/);
  assert.match(prose, /\.docs-markdown-accordion/);
  assert.match(prose, /\.react-flow__attribution/);
  assert.match(prose, /KaTeX_Main-Regular\.woff2/);
  const hiddenUtility = utilities.indexOf('.hidden{display:none}');
  assert.ok(hiddenUtility >= 0, 'base hidden utility is present');
  assert.ok(
    utilities.indexOf('.md\\:block{display:block}') > hiddenUtility,
    'responsive sidebar variant follows base utility',
  );
  assert.doesNotMatch(
    utilities,
    /@layer\s+(?:base|utilities)/,
    'generated utilities must survive consumer Tailwind passes',
  );
  const nestedSelectors = [];
  postcss.parse(utilities).walkRules((rule) => {
    if (/(^|[^\\])&/.test(rule.selector)) nestedSelectors.push(rule.selector);
  });
  assert.deepEqual(
    nestedSelectors,
    [],
    'Tailwind nesting must be flattened before browser delivery, as it was in the website build',
  );
});
test('math font URLs in the prose stylesheet resolve inside its published files', async () => {
  assert.match(
    await readFile(`${root}/dist/lib/prose.css`, 'utf8'),
    /fonts\/KaTeX_Main-Regular\.woff2/,
  );
  await stat(`${root}/dist/lib/fonts/KaTeX_Main-Regular.woff2`);
});
