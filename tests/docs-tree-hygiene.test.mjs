/**
 * tests/docs-tree-hygiene.test.mjs
 * Exercises Docs tree ordering, attachment naming, and link rewriting.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

// DATA
import { URL } from 'node:url';

// hygiene-ignore single-use -- Keep the temporary repository path named across setup and cleanup.
const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
// hygiene-ignore single-use -- Keep the CLI path named for repeated subprocess invocations.
const cli = join(repo, 'scripts/hygiene/tree/cli.mjs');
/**
 * Runs the Docs tree hygiene CLI against a fixture tree.
 *
 * @param mode - CLI mode to run.
 * @param root - Docs fixture root.
 * @param args - Additional CLI arguments.
 *
 * @return Captured process status and output.
 */
const run = (mode, root, ...args) =>
  spawnSync('node', [cli, mode, root, ...args], { encoding: 'utf8' });

/**
 * Creates a temporary Docs tree for an isolated CLI test.
 *
 * @return Temporary parent directory and its Docs subdirectory.
 */
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'docs-tree-'));
  const docs = join(dir, 'docs');
  mkdirSync(docs);
  return { directory: dir, docs };
}

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('normalises navigation and attachment names, rewrites links, and is idempotent', () => {
  const { directory: dir, docs } = fixture();
  try {
    mkdirSync(join(docs, '01-My_Folder'), { recursive: true });
    writeFileSync(join(docs, '01-My_Folder/index.mdx'), '[page](02-Old_Page)\n');
    writeFileSync(join(docs, '01-My_Folder/quiz.json'), '{"ok":true}\n');
    writeFileSync(join(docs, '01-My_Folder/02-Old_Page.md'), '# Page\n');
    writeFileSync(
      join(docs, '01-My_Folder/styles.css'),
      '.hero { background: url("Images/Hero%20Image.PNG"); }\n',
    );
    mkdirSync(join(docs, '01-My_Folder/Images'));
    writeFileSync(join(docs, '01-My_Folder/Images/Hero Image.PNG'), 'image');
    const inbound = join(dir, 'README.md');
    writeFileSync(
      inbound,
      '[folder](docs/01-My_Folder/) [asset](docs/01-My_Folder/Images/Hero%20Image.PNG)\n',
    );

    const result = run('fix', docs, '--references', dir);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(docs, '0-my-folder/index.mdx'), 'utf8'), '[page](0-old-page)\n');
    assert.equal(readFileSync(join(docs, '0-my-folder/quiz.json'), 'utf8'), '{"ok":true}\n');
    assert.equal(readFileSync(join(docs, '0-my-folder/_images/_hero-image.png'), 'utf8'), 'image');
    assert.match(readFileSync(inbound, 'utf8'), /docs\/0-my-folder\//);
    assert.match(readFileSync(inbound, 'utf8'), /docs\/0-my-folder\/_images\/_hero-image.png/);
    assert.equal(
      readFileSync(join(docs, '0-my-folder/_styles.css'), 'utf8'),
      '.hero { background: url("_images/_hero-image.png"); }\n',
    );
    assert.equal(run('check', docs).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('uses minimum prefix width for ten siblings and fills gaps contiguously', () => {
  const { directory: dir, docs } = fixture();
  try {
    for (const number of [0, 2, 4, 6, 8, 10, 12, 14, 16, 18])
      writeFileSync(join(docs, `${number}-Page_${number}.md`), '# Page\n');
    const result = run('fix', docs);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      readdirSync(docs).sort(),
      Array.from(
        { length: 10 },
        (_, i) => `${String(i).padStart(2, '0')}-page-${[0, 2, 4, 6, 8, 10, 12, 14, 16, 18][i]}.md`,
      ).sort(),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rewrites relative links across renamed top-level sections', () => {
  const { directory: dir, docs } = fixture();
  try {
    mkdirSync(join(docs, 'Content/1-Workshops'), { recursive: true });
    mkdirSync(join(docs, 'Staff/0-Workshops'), { recursive: true });
    writeFileSync(join(docs, 'Content/1-Workshops/1-Delivery.mdx'), '# Delivery\n');
    writeFileSync(
      join(docs, 'Staff/0-Workshops/0-Prep.mdx'),
      '[delivery](../../Content/1-Workshops/1-Delivery)\n',
    );
    const result = run('fix', docs);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      readFileSync(join(docs, '1-staff/0-workshops/0-prep.mdx'), 'utf8'),
      '[delivery](../../0-content/0-workshops/0-delivery)\n',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('supports case-only renames and aborts the whole map on attachment collisions', () => {
  const { directory: dir, docs } = fixture();
  try {
    writeFileSync(join(docs, '0-FOO.mdx'), '# Foo\n');
    assert.equal(run('fix', docs).status, 0);
    assert.equal(readFileSync(join(docs, '0-foo.mdx'), 'utf8'), '# Foo\n');
    writeFileSync(join(docs, 'A.PNG'), 'a');
    writeFileSync(join(docs, '_a.png'), 'b');
    const check = run('check', docs);
    assert.equal(check.status, 1);
    assert.match(check.stdout, /A\.PNG -> _a\.png/);
    assert.match(check.stderr, /Rename collision/);
    assert.equal(readFileSync(join(docs, 'A.PNG'), 'utf8'), 'a');
    const result = run('fix', docs);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Rename collision/);
    assert.equal(readFileSync(join(docs, 'A.PNG'), 'utf8'), 'a');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
