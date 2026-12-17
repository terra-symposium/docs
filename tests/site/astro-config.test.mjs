/**
 * tests/site/astro-config.test.mjs
 * Regressions for consumer package resolution and Vite's Docs runtime entries.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import process from 'node:process';
import test from 'node:test';
import { createConsumerProject, createProjectExportAliases, resolveConsumerDependency } from '../../src/site/project-config.mjs';
import siteAstroConfig from '../../src/site/config/astro.config.mjs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { parseDocsArguments } from '../../bin/arguments.mjs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

// DATA
import { DOCS_VITE_OPTIMIZE_DEPS, resolvablePrebundle } from '../../dist/lib/lib/astro.js';
import { URL } from 'node:url';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('nested consumer metadata and modules resolve independently from the Docs site root', async () => {
  const siteRoot = await mkdtemp(join(tmpdir(), 'terra-docs-consumer-root-'));
  const consumerRoot = join(siteRoot, 'config');
  const dependencyRoot = join(consumerRoot, 'node_modules', 'fixture-runtime');
  try {
    await mkdir(dependencyRoot, { recursive: true });
    await writeFile(join(siteRoot, 'package.json'), JSON.stringify({ name: 'workspace-root', private: true }));
    await writeFile(
      join(consumerRoot, 'package.json'),
      JSON.stringify({
        name: 'nested-consumer',
        docs: { title: 'Nested consumer docs' },
        dependencies: { 'fixture-runtime': '1.0.0' },
        exports: { '.': './src/index.js', './docs/*': './src/docs/*.js' },
      }),
    );
    await writeFile(join(dependencyRoot, 'package.json'), JSON.stringify({ name: 'fixture-runtime', main: 'index.cjs' }));
    await writeFile(join(dependencyRoot, 'index.cjs'), 'module.exports = true;\n');
    const consumer = createConsumerProject(siteRoot, 'config');
    assert.equal(consumer.root, resolve(siteRoot, 'config'));
    assert.equal(consumer.manifest.name, 'nested-consumer');
    assert.equal(consumer.manifest.docs.title, 'Nested consumer docs');
    assert.equal(await realpath(consumer.require.resolve('fixture-runtime')), await realpath(join(dependencyRoot, 'index.cjs')));
    const aliases = createProjectExportAliases(consumer.manifest, consumer.root);
    assert.equal(aliases.find(({ find }) => find.test('nested-consumer'))?.replacement, join(consumerRoot, 'src/index.js'));
    assert.equal(aliases.find(({ find }) => find.test('nested-consumer/docs/overview'))?.replacement, join(consumerRoot, 'src/docs/$1.js'));
    assert.equal(
      resolveConsumerDependency(
        {
          resolve: () => {
            throw new Error('not installed by the consumer');
          },
        },
        { resolve: (specifier) => `/docs/node_modules/${specifier}.js` },
        'react-dom/server.browser',
      ),
      '/docs/node_modules/react-dom/server.browser.js',
    );
  } finally {
    await rm(siteRoot, { recursive: true, force: true });
  }
});

// @terra-test-id docs.site.astro.optimize-deps
test('Vite pre-optimizes public Docs exports and their shared runtime dependencies', async () => {
  const manifest = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  const runtimeExports = Object.entries(manifest.exports)
    .filter(([, entry]) => {
      const tgt = typeof entry === 'string' ? entry : entry?.import;
      return typeof tgt === 'string' && tgt.endsWith('.js');
    })
    .map(([key]) => `${manifest.name}${key === '.' ? '' : key.slice(1)}`);
  for (const entry of runtimeExports) assert.ok(DOCS_VITE_OPTIMIZE_DEPS.includes(entry));
  for (const dependency of [
    '@terra-symposium/styling',
    '@terra-symposium/styling > bezier-easing',
    '@terra-symposium/boundaries/react',
    'bezier-easing',
    '@terra-symposium/docs > @xstate/react',
    '@terra-symposium/docs > use-sync-external-store/shim/with-selector',
  ])
    assert.ok(DOCS_VITE_OPTIMIZE_DEPS.includes(dependency), `missing Vite optimizer dependency ${dependency}`);
  assert.deepEqual(siteAstroConfig.vite.optimizeDeps.exclude, ['react', 'react-dom']);
  assert.ok(siteAstroConfig.vite.optimizeDeps.include.includes('react/compiler-runtime'));
  assert.equal(new Set(DOCS_VITE_OPTIMIZE_DEPS).size, DOCS_VITE_OPTIMIZE_DEPS.length);
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const aliases = createProjectExportAliases(manifest, packageRoot);
  for (const entry of runtimeExports) {
    const alias = aliases.find(({ find }) => find.test(entry));
    assert.ok(alias, `missing Docs package alias for ${entry}`);
    assert.equal(alias.replacement.startsWith(packageRoot), true);
  }
});

test('Vite leaves CommonJS Astro dependencies external instead of aliasing require entries', () => {
  const aliases = siteAstroConfig.vite.resolve.alias;
  for (const dependency of ['picomatch', 'yaml'])
    assert.equal(
      aliases.some(({ find }) => find.test(dependency)),
      false,
      `${dependency} must resolve as a package import so SSR preserves CommonJS interop`,
    );
});

// @terra-test-id docs.site.astro.resolvable-prebundle
test('Vite prebundle resolver accepts package files and rejects unresolved imports', () => {
  assert.equal(resolvablePrebundle('bezier-easing', 'file:///repo/node_modules/bezier-easing/index.js'), 'bezier-easing');
  assert.throws(() => resolvablePrebundle('missing-runtime', 'node:missing-runtime'), /did not resolve to a package file: missing-runtime/);
});

test('published site plugins resolve the shared regex helper from the package root', async () => {
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  assert.ok(JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8')).files.includes('src/lib/regex.mjs'));
  for (const file of ['src/site/base-path-remark-plugin.mjs', 'src/site/docs-content-plugin.mjs']) {
    const pluginPath = join(packageRoot, file);
    const match = (await readFile(pluginPath, 'utf8')).match(/from ['"]([^'"]*lib\/regex\.mjs)['"]/);
    assert.ok(match, `${file} must import the shared regex helper`);
    assert.equal(resolve(dirname(pluginPath), match[1]), resolve(packageRoot, 'src/lib/regex.mjs'), `${file} must resolve it in the packed layout`);
  }
});

test('Docs CLI validates its mode before starting Astro with the resolved options', () => {
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const result = spawnSync(process.execPath, [join(packageRoot, 'bin/docs.mjs'), 'unsupported-mode'], { cwd: packageRoot, encoding: 'utf8' });
  const output = `${result.stdout}${result.stderr}`;
  assert.equal(result.status, 2);
  assert.match(output, /Usage: docs/);
  assert.doesNotMatch(output, /includeAgents|ReferenceError/);
});

test('Docs CLI rejects two Markdown files that resolve to the same route', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'terra-docs-duplicate-route-'));
  try {
    await mkdir(join(parent, 'docs', 'guide', 'section', 'page'), { recursive: true });
    await writeFile(join(parent, 'package.json'), JSON.stringify({ docs: {} }));
    await writeFile(join(parent, 'docs', 'guide', 'section', 'page', 'index.md'), '# Markdown guide');
    await writeFile(join(parent, 'docs', 'guide', 'section', 'page', 'index.mdx'), '# MDX guide');
    const result = spawnSync(process.execPath, [join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'bin/docs.mjs'), 'build'], { cwd: parent, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /Duplicate Docs route "guide\/section\/page": docs\/guide\/section\/page\/index\.md and docs\/guide\/section\/page\/index\.mdx/);
    assert.doesNotMatch(`${result.stdout}${result.stderr}`, /Could not start Astro/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('Docs CLI rejects index pages at tree and branch levels', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'terra-docs-container-index-'));
  try {
    await mkdir(join(parent, 'docs', 'developer', 'repository'), { recursive: true });
    await writeFile(join(parent, 'package.json'), JSON.stringify({ docs: {} }));
    await writeFile(join(parent, 'docs', 'developer', 'index.md'), '# Developer');
    await writeFile(join(parent, 'docs', 'developer', 'repository', 'overview.md'), '# Repository');
    const result = spawnSync(process.execPath, [join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'bin/docs.mjs'), 'build'], { cwd: parent, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /Tree and branch folders cannot have index pages: docs\/developer\/index\.md/);

    await rm(join(parent, 'docs', 'developer', 'index.md'));
    await writeFile(join(parent, 'docs', 'developer', 'repository', 'index.md'), '# Repository');
    const branchResult = spawnSync(process.execPath, [join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'bin/docs.mjs'), 'build'], { cwd: parent, encoding: 'utf8' });
    assert.notEqual(branchResult.status, 0);
    assert.match(`${branchResult.stdout}${branchResult.stderr}`, /Tree and branch folders cannot have index pages: docs\/developer\/repository\/index\.md/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('Docs CLI rejects malformed YAML frontmatter before starting Astro', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'terra-docs-invalid-frontmatter-'));
  try {
    await mkdir(join(parent, 'docs', 'guide', 'section', 'page'), { recursive: true });
    await writeFile(join(parent, 'package.json'), JSON.stringify({ docs: {} }));
    await writeFile(join(parent, 'docs', 'guide', 'section', 'page', 'index.md'), '---\ntitle: [broken\n---\n# Guide');
    const result = spawnSync(process.execPath, [join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'bin/docs.mjs'), 'build'], { cwd: parent, encoding: 'utf8' });
    const output = `${result.stdout}${result.stderr}`;
    assert.notEqual(result.status, 0);
    assert.match(output, /Invalid YAML frontmatter:/);
    assert.doesNotMatch(output, /Could not start Astro/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('Docs CLI indexes agent pages and assets', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'terra-docs-agent-content-'));
  try {
    await mkdir(join(parent, 'docs', 'agents', 'review', 'workflow'), { recursive: true });
    await mkdir(join(parent, 'docs', 'guide', 'authoring', 'guide', 'assets'), { recursive: true });
    await writeFile(join(parent, 'package.json'), JSON.stringify({ docs: {} }));
    await writeFile(join(parent, 'docs', 'index.md'), '# Home');
    await writeFile(join(parent, 'docs', 'guide', 'authoring', 'guide', 'index.md'), '# Guide');
    await writeFile(join(parent, 'docs', 'guide', 'authoring', 'guide', 'SKILL.md'), '# Guide maintenance skill');
    await writeFile(join(parent, 'docs', 'guide', 'authoring', 'guide', 'assets', 'diagram.svg'), '<svg/>');
    await writeFile(join(parent, 'docs', 'agents', 'review', 'workflow', 'index.md'), '# Review skill');
    await writeFile(join(parent, 'docs', 'agents', 'review', 'workflow', 'example.json'), '{"sample":true}');
    const cli = join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'bin/docs.mjs');
    {
      const output = 'dist/docs';
      const args = [cli, 'build', '--out', output];
      const result = spawnSync(process.execPath, args, { cwd: parent, encoding: 'utf8' });
      const astroOutput = `${result.stdout}${result.stderr}`;
      const resolvedOutput = `${await realpath(parent)}/${output}/`;
      assert.ok(astroOutput.includes(`directory: ${resolvedOutput}`), `Astro should resolve --out to ${resolvedOutput}; output was:\n${astroOutput}`);
      const index = JSON.parse(await readFile(join(parent, 'dist/public/_docs/search-index.json'), 'utf8'));
      assert.ok(index.some((record) => record.href.includes('/guide/authoring/guide/')));
      assert.equal(index.filter((record) => record.href.includes('/guide/authoring/guide/')).length, 1, 'the explicit index and SKILL.md must share one route');
      const indexedAgent = index.some((record) => record.href.includes('/agents/review/'));
      assert.equal(indexedAgent, true);
      assert.equal(await readFile(join(parent, 'dist/public/_docs/assets/guide/authoring/guide/assets/diagram.svg'), 'utf8'), '<svg/>');
      const assetPath = join(parent, 'dist/public/_docs/assets/agents/review/workflow/example.json');
      assert.equal(await readFile(assetPath, 'utf8'), '{"sample":true}');
    }
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('Docs CLI parses server and content options before resolving their defaults', () => {
  const { options, passthrough } = parseDocsArguments(['--port', '2050', '--host', '127.0.0.1', '--base', '/standards/', '--strictPort']);
  assert.equal(options.get('--port'), '2050');
  assert.equal(options.get('--host'), '127.0.0.1');
  assert.equal(options.get('--base'), '/standards/');
  assert.deepEqual(passthrough, ['--strictPort']);
});

test('Docs CLI reports missing option values without producing a stack trace', () => {
  assert.throws(() => parseDocsArguments(['--port']), /Missing value for --port/);
});

test('Docs init creates a Markdown site and refuses to overwrite it', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'terra-docs-init-'));
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const dest = join(parent, 'my-docs');
  try {
    const cmd = [join(packageRoot, 'bin/docs.mjs'), 'init', dest, '--no-install'];
    const created = spawnSync(process.execPath, cmd, { cwd: packageRoot, encoding: 'utf8' });
    assert.equal(created.status, 0, created.stderr);
    assert.match(await readFile(join(dest, 'docs/index.md'), 'utf8'), /## Welcome/);
    assert.equal(JSON.parse(await readFile(join(dest, 'package.json'), 'utf8')).scripts.build, 'docs build');
    const repeated = spawnSync(process.execPath, cmd, { cwd: packageRoot, encoding: 'utf8' });
    assert.equal(repeated.status, 1);
    assert.match(repeated.stderr, /EEXIST/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
