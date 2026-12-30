#!/usr/bin/env node
/**
 * bin/docs.mjs
 * CLI entry point for running the Docs site build and development server.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { existsSync, watch } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createConsumerProject } from '../src/site/project-config.mjs';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { parseDocsArguments } from './arguments.mjs';
import { clearDocsDevCaches } from './dev-cache.mjs';
import { initDocsProject } from './init.mjs';
import { transferDocs } from './transfer.mjs';
import { sourceDocs } from './source.mjs';
import { findContainerIndex, isPageHidden } from '../src/site/src/lib/visibility.mjs';
import { spawn } from 'node:child_process';
import { resolveDocsAuthConfig } from '../dist/lib/lib/auth-config.js';

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const MD_MDX_I_REGEX = HygieneRegex.REGEX_MD_MDX_I_REGEX_2();
const requestedMode = process.argv[2];
if (requestedMode === 'init') {
  try {
    await initDocsProject(process.argv.slice(3));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  process.exit(0);
}
if (requestedMode === 'transfer') {
  try {
    await transferDocs(process.argv.slice(3));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  process.exit(0);
}
if (requestedMode === 'source') {
  try {
    await sourceDocs(process.argv.slice(3));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  process.exit(0);
}
const mode = requestedMode === 'docs' ? 'dev' : requestedMode;
const root = resolve(process.cwd());
const consumerProject = createConsumerProject(root, process.env.DOCS_PACKAGE_ROOT ?? '.');
const docsCfg = consumerProject.manifest.docs ?? {};
// hygiene-ignore single-use -- Resolve and validate the Auth environment before constructing the Astro child command and running later setup.
const docsAuthCfg = resolveDocsAuthConfig(docsCfg.auth ?? {}, process.env);
const args = [
  resolve(dirname(createRequire(import.meta.url).resolve('astro/package.json')), 'bin/astro.mjs'),
  mode,
  '--root',
  root,
  '--config',
  relative(root, resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src/site/config/astro.config.mjs')),
];
// Refresh optimized dependencies on every Docs dev-server start so a stale
// Vite bundle cannot keep exposing an older Terra package API.
if (mode === 'dev') args.push('--force');
const docsRoot = resolve(root, 'docs');
const publicRoot = resolve(consumerProject.root, 'dist/public');
const publicAssetsRoot = resolve(publicRoot, '_docs/assets');
let parsedArgs;
try {
  parsedArgs = parseDocsArguments(process.argv.slice(3));
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const { options: opts, passthrough } = parsedArgs;
const searchIndexPath = resolve(publicRoot, '_docs/search-index.json');

/**
 * Strips static imports from searchable prose without changing fenced examples.
 *
 * @param src - Markdown source whose top-level imports should be omitted.
 *
 * @return Source with prose imports replaced by whitespace and examples preserved.
 */
function stripMdxImports(src) {
  return src
    .split(HygieneRegex.FENCED_CODE_BLOCK_G_REGEX())
    .map((part, i) => {
      if (i % 2) return part;
      return part.replace(/^[ \t]*import\b[^\n]*(?:\n[ \t]+[^\n]*)*?\bfrom\s*(['"])[^'"\n]+\1;?[ \t]*$/gm, ' ');
    })
    .join('');
}
const excludedDirs = new Set(['node_modules', '.astro', 'dist']);
const requestedBase = (opts.get('--base') ?? docsCfg.base ?? '/').trim();
const base = requestedBase.endsWith('/') ? requestedBase : `${requestedBase}/`;
const port = opts.get('--port') ?? (mode === 'dev' ? process.env.DOCS_DEV_PORT : undefined) ?? docsCfg.port;
const host = opts.get('--host') ?? docsCfg.host;

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Creates the search index from visible Docs pages and copies their supporting assets.
 *
 * @return Completion after writing the generated search index and assets.
 */
async function buildSearchIndex() {
  const files = [];
  const dirs = [{ path: docsRoot, entries: await readdir(docsRoot, { withFileTypes: true }), index: 0 }];
  while (dirs.length > 0) {
    const directory = dirs.at(-1);
    if (directory.index >= directory.entries.length) {
      dirs.pop();
      continue;
    }
    const entry = directory.entries[directory.index++];
    if (entry.name.startsWith('.') || (entry.isDirectory() && excludedDirs.has(entry.name))) continue;
    const path = join(directory.path, entry.name);
    if (entry.isDirectory()) dirs.push({ path, entries: await readdir(path, { withFileTypes: true }), index: 0 });
    else if (['.md', '.mdx'].includes(extname(entry.name).toLowerCase())) {
      files.push({ path, relativePath: relative(docsRoot, path) });
    }
  }
  if (!files.some((file) => ['index.md', 'index.mdx'].includes(file.relativePath.toLowerCase()))) {
    const readmePath = resolve(root, 'README.md');
    if (existsSync(readmePath)) files.push({ path: readmePath, relativePath: 'index.md' });
  }
  if (files.length === 0) throw new Error('No Markdown files found in docs/ and no README.md is available for the home page.');
  const containerIndex = findContainerIndex(files.map((file) => file.relativePath));
  if (containerIndex) throw new Error(`Tree and branch folders cannot have index pages: docs/${containerIndex}. Move this content to a named leaf.`);
  // A colocated SKILL.md describes the folder's agent workflow. An explicit
  // index page is the reader-facing route and takes precedence over that alias.
  const indexedDirs = new Set(files.filter((file) => /^index\.mdx?$/i.test(file.relativePath.split(sep).at(-1) ?? '')).map((file) => dirname(file.relativePath)));
  const routeFilesToIndex = files.filter((file) => {
    return !/^SKILL\.md$/i.test(file.relativePath.split(sep).at(-1) ?? '') || !indexedDirs.has(dirname(file.relativePath));
  });
  const misplaced = routeFilesToIndex.filter((f) => !['index.md', 'index.mdx'].includes(f.relativePath.toLowerCase()) && !f.relativePath.includes('/'));
  if (misplaced.length)
    throw new Error(`Markdown pages must be grouped in folders directly under docs/ (keep only docs/index.md at the root): ${misplaced.map((f) => `docs/${f.relativePath}`).join(', ')}`);
  const routeFiles = new Map();
  const records = [];
  for (const file of routeFilesToIndex) {
    const route = file.relativePath
      .replace(MD_MDX_I_REGEX, '')
      .replace(HygieneRegex.REGEX_SKILL_I_REGEX(), '')
      .replace(HygieneRegex.REGEX_INDEX_I_REGEX_2(), '')
      .replace(HygieneRegex.REGEX_G_REGEX_35(), '');
    const prev = routeFiles.get(route);
    if (prev) throw new Error(`Duplicate Docs route "${route || '/'}": docs/${prev} and docs/${file.relativePath}`);
    routeFiles.set(route, file.relativePath);
    if (route.toLowerCase() === '404') throw new Error(`Docs owns the 404 route; remove docs/${file.relativePath}.`);
    const source = await readFile(file.path, 'utf8');
    const match = /^---\s*\n([\s\S]*?)\n---\s*\n?/.exec(source);
    let body = source;
    let frontmatter = {};
    if (match) {
      try {
        frontmatter = parse(match[1]) ?? {};
        body = source.slice(match[0].length);
      } catch (err) {
        throw new Error(`Invalid YAML frontmatter: ${err.message}`, { cause: err });
      }
    }
    for (const [field, limit] of [
      ['title', 48],
      ['description', 85],
    ]) {
      const val = frontmatter[field];
      if (val === undefined) continue;
      if (typeof val !== 'string' || Array.from(val).length > limit) throw new Error(`Docs ${field} must be a string of at most ${limit} characters: docs/${file.relativePath}`);
    }
    const title =
      frontmatter.title ??
      HygieneRegex.REGEX_S_S_S_M_REGEX().exec(body)?.[1]?.trim() ??
      (file.relativePath.replace(MD_MDX_I_REGEX, '').split('/').at(-1) ?? '')
        .replace(/^\d+[-_]+/, '')
        .replace(HygieneRegex.REGEX_G_REGEX_8(), ' ')
        .replace(HygieneRegex.REGEX_B_P_L_GU_REGEX(), (l) => l.toUpperCase());
    if (Array.from(title).length > 48) throw new Error(`Docs title must be at most 48 characters: docs/${file.relativePath}`);
    if (!isPageHidden(file.relativePath, frontmatter))
      records.push({
        title,
        description: frontmatter.description ?? '',
        href: route ? `${base}${route}/` : base,
        text: stripMdxImports(body)
          .replace(/^\s*import\s+.+$/gm, ' ')
          .replace(/^\s*export\s+.+$/gm, ' ')
          .replace(/```[^\n]*\n?/g, ' ')
          .replace(/<[^>]*>/g, ' ')
          .replace(/!??\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(HygieneRegex.REGEX_G_REGEX_34(), '$1')
          .replace(/[*_~>#]/g, ' ')
          .replace(HygieneRegex.REGEX_S_G_REGEX(), ' ')
          .trim(),
      });
  }
  await rm(publicAssetsRoot, { recursive: true, force: true });
  const assetDirs = [{ path: docsRoot, relativePath: '' }];
  while (assetDirs.length > 0) {
    const directory = assetDirs.pop();
    for (const entry of await readdir(directory.path, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || (entry.isDirectory() && excludedDirs.has(entry.name))) continue;
      const source = join(directory.path, entry.name);
      const relativePath = directory.relativePath ? join(directory.relativePath, entry.name) : entry.name;
      if (entry.isDirectory()) {
        assetDirs.push({ path: source, relativePath });
        continue;
      }
      if (['.md', '.mdx'].includes(extname(entry.name).toLowerCase())) continue;
      const dest = resolve(publicAssetsRoot, relativePath);
      await mkdir(dirname(dest), { recursive: true });
      await copyFile(source, dest);
    }
  }
  await mkdir(dirname(searchIndexPath), { recursive: true });
  await writeFile(searchIndexPath, `${JSON.stringify(records)}\n`);
}

if (!requestedBase.startsWith('/')) throw new Error('--base must begin with /');
if (!['dev', 'build', 'preview'].includes(mode)) {
  console.error('Usage: docs <init|source|transfer|docs|dev|build|preview> [--title title] [--description text] [--site url] [--base /path/] [--out directory]');
  process.exit(2);
}
if (mode === 'dev') {
  const cacheRoots = new Set([root, consumerProject.root]);
  for (const cacheRoot of cacheRoots) await clearDocsDevCaches(cacheRoot, root);
}
if (mode !== 'preview') await buildSearchIndex();
if (port) args.push('--port', String(port));
if (host) args.push('--host', host);
args.push(...passthrough);
const child = spawn(process.execPath, args, {
  cwd: root,
  env: {
    ...process.env,
    DOCS_ROOT: root,
    DOCS_SITE: opts.get('--site') ?? docsCfg.site ?? '',
    DOCS_BASE: base,
    DOCS_OUT: opts.get('--out') ?? docsCfg.out ?? 'dist/docs',
    PUBLIC_DOCS_TITLE: opts.get('--title') ?? docsCfg.title ?? 'Documentation',
    PUBLIC_DOCS_DESCRIPTION: opts.get('--description') ?? docsCfg.description ?? '',
    DOCS_AUTH_CONFIG: JSON.stringify(docsAuthCfg),
  },
  stdio: 'inherit',
});
child.on('error', (e) => {
  console.error(`Could not start Astro: ${e.message}. Install @terra-symposium/docs in this repository first.`);
  process.exitCode = 1;
});
child.on('exit', (c, s) => {
  if (s) process.kill(process.pid, s);
  else process.exitCode = c ?? 1;
});
if (mode === 'dev') {
  let timer;
  try {
    const watcher = watch(docsRoot, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => buildSearchIndex().catch((err) => console.error(err.message)), 100);
    });
    process.on('SIGINT', () => watcher.close());
    process.on('SIGTERM', () => watcher.close());
  } catch (err) {
    console.warn(`Search index updates are disabled: ${err.message}`);
  }
  if (!['index.md', 'index.mdx'].some((file) => existsSync(resolve(docsRoot, file))) && existsSync(resolve(root, 'README.md'))) {
    let readmeTimer;
    try {
      const readmeWatcher = watch(root, (eventType, filename) => {
        if (filename?.toString() !== 'README.md') return;
        clearTimeout(readmeTimer);
        readmeTimer = setTimeout(() => buildSearchIndex().catch((err) => console.error(err.message)), 100);
      });
      process.on('SIGINT', () => readmeWatcher.close());
      process.on('SIGTERM', () => readmeWatcher.close());
    } catch (err) {
      console.warn(`README search updates are disabled: ${err.message}`);
    }
  }
}
