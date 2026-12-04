/**
 * tests/docs-sanitize.test.mjs
 * Checks migration and sanitization of legacy Docs Markdown syntax.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

// DATA
import { URL } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
/**
 * Read an authored sanitizer fixture by name.
 *
 * @param {string} name - Filename under the sanitizer fixture directory.
 *
 * @returns {string} Fixture source text.
 */
const fixture = (name) => readFileSync(join(root, 'scripts/hygiene/docs/fixtures', name), 'utf8');
/**
 * Run the public sanitizer command against an isolated fixture path.
 *
 * @param {string} mode - Check or fix command to execute.
 * @param {string} path - Temporary Markdown file to inspect.
 *
 * @returns {import('node:child_process').SpawnSyncReturns<string>} Cmd result.
 */
const run = (mode, path) =>
  spawnSync('python3', [join(root, 'scripts/hygiene/docs/cli.py'), mode, path], {
    encoding: 'utf8',
  });

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('Docs sanitizer fixes safe syntax and reports unrecoverable diagram data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'page.md');
    writeFileSync(path, fixture('broken.md'));
    assert.equal(run('check', path).status, 1);
    assert.equal(run('fix', path).status, 1);
    const fixed = readFileSync(path, 'utf8');
    assert.match(
      fixed,
      /\|\|\|\[TypeScript API\]\n\nUse `scrapeCanvas` for the complete workflow\.\n\n\|\|\|/,
    );
    assert.match(fixed, /```ts\nconst answer = 42;\n```/);
    assert.match(fixed, /<Nodes nodes=\{frontmatter\.process_nodes\}/);
    assert.match(fixed, /<DocsBlock/);
    assert.equal(run('fix', path).status, 1);
    assert.equal(readFileSync(path, 'utf8'), fixed);
    writeFileSync(path, fixture('valid.md'));
    assert.equal(run('check', path).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer converts supported literal rich blocks without changing fenced examples', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'blocks.md');
    writeFileSync(
      path,
      `\`\`\`mdx\n<CodeBlock language="ts" code={"example"} />\n\`\`\`\n\n<DocsBlock type="nodes" data={${JSON.stringify(
        {
          nodes: [{ id: '1', data: { label: 'Start' } }],
          edges: [{ id: 'e1', source: '1', target: '2' }],
          direction: 'LR',
        },
      )}} />\n`,
    );
    assert.equal(run('fix', path).status, 0);
    const fixed = readFileSync(path, 'utf8');
    assert.match(fixed, /<CodeBlock language="ts" code=\{"example"\} \/>/);
    assert.match(fixed, /<Nodes\n\tnodes=\{\[\{"id":"1"/);
    assert.equal(run('check', path).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer removes a Nodes shim and content divider but preserves frontmatter and code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'page.mdx');
    writeFileSync(
      path,
      `---\ntitle: Example\n---\n\nimport { NodesBlock } from '@terra-symposium/docs';\nexport const Nodes = props => <NodesBlock block={props} />;\n\nBefore\n\n---\n\nAfter\n\n\`\`\`mdx\n---\nimport { NodesBlock } from '@terra-symposium/docs';\n<NodesBlock block={{ nodes: [], edges: [] }} />\n\`\`\`\n`,
    );
    assert.equal(run('check', path).status, 1);
    assert.equal(run('fix', path).status, 0);
    const fixed = readFileSync(path, 'utf8');
    assert.match(fixed, /^---\ntitle: Example\n---/);
    assert.doesNotMatch(fixed, /export const Nodes/);
    assert.match(fixed, /Before\n\nAfter/);
    assert.match(fixed, /```mdx\n---\nimport \{ NodesBlock \}/);
    assert.equal(run('check', path).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer flags direct NodesBlock use without removing its required import', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'page.mdx');
    writeFileSync(
      path,
      "import { NodesBlock } from '@terra-symposium/docs';\n\n<NodesBlock block={{ nodes: [], edges: [] }} />\n",
    );
    const result = run('fix', path);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /direct <NodesBlock> requires migration/);
    assert.match(readFileSync(path, 'utf8'), /import \{ NodesBlock \}/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer accepts typed block guidance but still reports legacy DocsBlock tags', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'guidance.md');
    writeFileSync(path, `<DocsBlock data='{"_type":"blockGuidance","id":"prose"}' />\n`);
    assert.equal(run('check', path).status, 0);

    writeFileSync(path, '<DocsBlock type="nodes" data={{}} />\n');
    const result = run('check', path);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /legacy <DocsBlock> at line 1/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer removes unused frontmatter diagrams and preserves inline renderers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'target-market.mdx');
    const orphan = fixture('orphan-diagram.mdx');
    writeFileSync(path, orphan);

    const check = run('check', path);
    assert.equal(check.status, 1);
    assert.match(check.stdout, /unused frontmatter diagram data \(nodes, edges\)/);

    // hygiene-ignore single-use -- Keep the repair result named so the test separately checks the applied transformation.
    const fix = run('fix', path);
    assert.equal(fix.status, 0);
    assert.doesNotMatch(readFileSync(path, 'utf8'), /^(nodes|edges):/m);
    assert.match(readFileSync(path, 'utf8'), /title: Target Market/);

    writeFileSync(
      path,
      `${orphan}\n<Nodes nodes={[{ id: 'now' }]} edges={[{ id: 'e', source: 'now', target: 'next' }]} />\n`,
    );
    assert.match(run('check', path).stdout, /unused frontmatter diagram data/);
    assert.equal(run('fix', path).status, 0);
    assert.match(readFileSync(path, 'utf8'), /<Nodes nodes=/);
    assert.equal(run('check', path).status, 0);

    writeFileSync(path, `${orphan}\n\n\`\`\`mdx\n<Nodes nodes={[]} edges={[]} />\n\`\`\`\n`);
    assert.match(run('check', path).stdout, /unused frontmatter diagram data/);
    assert.equal(run('fix', path).status, 0);
    assert.doesNotMatch(readFileSync(path, 'utf8'), /^(nodes|edges):/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Docs sanitizer heals HTML break tags and leaves fenced examples untouched', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-sanitize-'));
  try {
    const path = join(dir, 'breaks.mdx');
    writeFileSync(
      path,
      '| Response | Example |\n| --- | --- |\n| Sign-off | "Kind regards,<br/>Kai" |\n\n```html\n<br>\n```\n',
    );
    const check = run('check', path);
    assert.equal(check.status, 1);
    assert.match(check.stdout, /MDX break tags must use <br \/>/);

    assert.equal(run('fix', path).status, 0);
    const fixed = readFileSync(path, 'utf8');
    assert.match(fixed, /Kind regards,<br \/>Kai/);
    assert.match(fixed, /```html\n<br>\n```/);
    assert.equal(run('check', path).status, 0);
    assert.equal(run('fix', path).status, 0);
    assert.equal(readFileSync(path, 'utf8'), fixed);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
