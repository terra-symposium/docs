#!/usr/bin/env node
/**
 * scripts/hygiene/tree/cli.mjs
 * Checks or repairs Docs navigation order and attachment names.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';

// COMPONENTS
import * as HygieneRegex from '../../../src/lib/regex.mjs';

const markdown = new Set(['.md', '.mdx']);
const textFiles = new Set([
  '.md',
  '.mdx',
  '.astro',
  '.html',
  '.css',
  '.js',
  '.jsx',
  '.mjs',
  '.ts',
  '.tsx',
  '.json',
  '.yml',
  '.yaml',
]);
const skipped = new Set(['.git', 'node_modules', 'dist', '.astro', '.next', '_audit', 'content']);

/**
 * Converts a display label into a lowercase URL-safe slug.
 *
 * @param val - Human-readable label to normalize.
 *
 * @return The slugged label.
 */
function slug(val) {
  return val
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])([0-9])/g, '$1-$2')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Splits an optional numeric ordering prefix from a filename or dir name.
 *
 * @param name - Filename or dir basename.
 *
 * @return Its numeric prefix and remaining label, when present.
 */
function splitPrefix(name) {
  const match = /^(\d+)-(.+)$/.exec(name);
  return match ? { number: Number(match[1]), label: match[2] } : { number: null, label: name };
}

/**
 * Checks whether a dir contains any navigable Markdown page.
 *
 * @param dir - Directory to search recursively.
 *
 * @return Whether a navigable page exists below the dir.
 */
async function hasNavigation(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
    if (entry.isFile() && markdown.has(extname(entry.name).toLowerCase())) return true;
    if (entry.isDirectory() && (await hasNavigation(join(dir, entry.name)))) return true;
  }
  return false;
}

// hygiene-ignore single-use -- Keep planning separate from filesystem mutation so check mode can print the same plan safely.
/**
 * Plans ordered names for navigable pages and underscored names for attachments.
 *
 * @param root - Docs tree to inspect.
 *
 * @return The planned source and destination paths.
 */
async function makePlan(root) {
  const moves = [];
  const visit = async (dir) => {
    const entries = await readdir(dir, { withFileTypes: true });
    const navigation = [];
    const attchs = [];
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        if (entry.name.startsWith('_') || !(await hasNavigation(join(dir, entry.name))))
          attchs.push(entry);
        else navigation.push(entry);
      } else if (markdown.has(extname(entry.name).toLowerCase()) && !entry.name.startsWith('_')) {
        if (!['index.md', 'index.mdx', 'skill.md'].includes(entry.name.toLowerCase()))
          navigation.push(entry);
      } else if (entry.name !== 'quiz.json') attchs.push(entry);
    }

    navigation.sort((left, right) => {
      const a = splitPrefix(left.name);
      const b = splitPrefix(right.name);
      if (a.number !== null && b.number !== null && a.number !== b.number)
        return a.number - b.number;
      if (a.number !== null && b.number === null) return -1;
      if (a.number === null && b.number !== null) return 1;
      return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
    });
    const width = Math.max(1, String(navigation.length).length);
    for (const [index, entry] of navigation.entries()) {
      const oldName = entry.name;
      const { label } = splitPrefix(oldName);
      // hygiene-ignore single-use -- Remove a Markdown suffix before parsing an existing numeric prefix.
      const stem = markdown.has(extname(oldName).toLowerCase())
        ? oldName.slice(0, -extname(oldName).length)
        : oldName;
      // hygiene-ignore single-use -- Normalize the label before composing the ordered route name.
      const cleanLabel = slug(
        markdown.has(extname(oldName).toLowerCase()) ? splitPrefix(stem).label : label,
      );
      const nextName = `${String(index).padStart(width, '0')}-${cleanLabel}${entry.isFile() ? extname(oldName).toLowerCase() : ''}`;
      if (oldName !== nextName)
        moves.push({
          oldPath: join(dir, oldName),
          newPath: join(dir, nextName),
          type: entry.isDirectory() ? 'tree' : 'page',
        });
      if (entry.isDirectory()) await visit(join(dir, oldName));
    }

    for (const entry of attchs) {
      const path = join(dir, entry.name);
      let stem = entry.isDirectory()
        ? entry.name
        : entry.name.slice(0, entry.name.length - extname(entry.name).length);
      stem = stem.replace(HygieneRegex.LEADING_UNDERSCORES_REGEX(), '');
      const nextName = `_${slug(splitPrefix(stem).label)}${entry.isDirectory() ? '' : extname(entry.name).toLowerCase()}`;
      if (entry.name !== nextName)
        moves.push({ oldPath: path, newPath: join(dir, nextName), type: 'attachment' });
      if (entry.isDirectory()) await visit(path);
    }
  };
  await visit(root);
  return moves;
}

// hygiene-ignore single-use -- Keep route alias construction separate from individual link rewriting.
/**
 * Maps original page paths and extensionless routes to their planned destinations.
 *
 * @param root - Docs tree root used for relative route aliases.
 * @param moves - Planned file and dir renames.
 *
 * @return Original paths and routes mapped to their new routes.
 */
function routeAliases(root, moves) {
  const aliases = new Map();
  const dest = (move) => join(mapPath(dirname(move.oldPath)), basename(move.newPath));
  // hygiene-ignore single-use -- Keep path remapping named because the plan resolves nested destinations through it.
  const mapPath = (path) => {
    const exact = moves.find((candidate) => candidate.oldPath === path);
    if (exact) return dest(exact);
    const ancestor = moves
      .filter((candidate) => path.startsWith(`${candidate.oldPath}${sep}`))
      .sort((a, b) => b.oldPath.length - a.oldPath.length)[0];
    return ancestor ? join(dest(ancestor), relative(ancestor.oldPath, path)) : path;
  };
  const add = (oldRel, newRel) => {
    const oldPosix = oldRel.split(sep).join('/');
    const newPosix = newRel.split(sep).join('/');
    aliases.set(oldPosix.toLowerCase(), newPosix);
    if (markdown.has(extname(oldPosix).toLowerCase())) {
      const oldRoute = oldPosix.slice(0, -extname(oldPosix).length);
      const newRoute = newPosix.slice(0, -extname(newPosix).length);
      aliases.set(oldRoute.toLowerCase(), newRoute);
      if (basename(oldRoute).toLowerCase() === 'index')
        aliases.set(
          (dirname(oldRoute) === '.' ? '' : dirname(oldRoute)).toLowerCase(),
          (dirname(newRoute) === '.' ? '' : dirname(newRoute)).toLowerCase(),
        );
    }
  };
  for (const move of moves) {
    add(relative(root, move.oldPath), relative(root, dest(move)));
  }
  return aliases;
}

/**
 * Rewrites a local link target when its referenced Docs route is moving.
 *
 * @param tgt - Link target found in a source file.
 * @param srcPath - File containing the link.
 * @param referenceRoot - Repository tree scanned for links.
 * @param docsRoot - Docs content root.
 * @param aliases - Planned path and route aliases.
 *
 * @return The rewritten target, or the original target when unchanged.
 */
function rewriteTgt(tgt, srcPath, referenceRoot, docsRoot, aliases) {
  if (!tgt || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(tgt)) return tgt;
  const suffixAt = tgt.search(/[?#]/);
  const pathname = suffixAt < 0 ? tgt : tgt.slice(0, suffixAt);
  const suffix = suffixAt < 0 ? '' : tgt.slice(suffixAt);
  let oldRel;
  if (pathname.startsWith('/'))
    oldRel = decodeURIComponent(pathname.slice(1)).replace(/^docs\//, '');
  else {
    const sourceInsideDocs = relative(docsRoot, srcPath);
    const base =
      sourceInsideDocs === '' ||
      (!sourceInsideDocs.startsWith(`..${sep}`) && sourceInsideDocs !== '..')
        ? docsRoot
        : referenceRoot;
    const resolvedTgt = resolve(dirname(srcPath), decodeURIComponent(pathname));
    const repoTgt =
      base === referenceRoot ? resolve(referenceRoot, decodeURIComponent(pathname)) : resolvedTgt;
    // hygiene-ignore single-use -- Resolve cross-repository links against the Docs root before applying Docs aliases.
    const docsTgt =
      base === referenceRoot && relative(referenceRoot, repoTgt).startsWith(`docs${sep}`)
        ? resolve(docsRoot, relative(resolve(referenceRoot, 'docs'), repoTgt))
        : resolvedTgt;
    oldRel = relative(docsRoot, docsTgt).split(sep).join('/');
  }
  let replacement = aliases.get(oldRel.toLowerCase());
  if (!replacement && !extname(oldRel)) {
    replacement =
      aliases.get(`${oldRel}/index.md`.toLowerCase()) ??
      aliases.get(`${oldRel}/index.mdx`.toLowerCase()) ??
      aliases.get(`${oldRel}.md`.toLowerCase()) ??
      aliases.get(`${oldRel}.mdx`.toLowerCase());
    if (replacement?.endsWith('/index.md')) replacement = replacement.slice(0, -'/index.md'.length);
    if (replacement?.endsWith('/index.mdx'))
      replacement = replacement.slice(0, -'/index.mdx'.length);
    if (replacement?.endsWith('.md')) replacement = replacement.slice(0, -3);
    if (replacement?.endsWith('.mdx')) replacement = replacement.slice(0, -4);
  }
  if (!replacement) return tgt;
  if (pathname.startsWith('/')) return `/${replacement}${suffix}`;
  const sourceInsideDocs = relative(docsRoot, srcPath);
  if (sourceInsideDocs === '..' || sourceInsideDocs.startsWith(`..${sep}`)) {
    return `${relative(referenceRoot, docsRoot).split(sep).join('/')}/${replacement}${suffix}`;
  }
  // hygiene-ignore single-use -- Resolve the moved source and absolute destination before computing a relative URL.
  const newSrc = resMovedSrc(srcPath, docsRoot, aliases);
  // hygiene-ignore single-use -- Keep the absolute target explicit so path conversion stays readable.
  const absoluteTgt = resolve(docsRoot, replacement);
  let relativeTgt = relative(dirname(newSrc), absoluteTgt).split(sep).join('/');
  if (pathname.startsWith('./') && !relativeTgt.startsWith('.')) relativeTgt = `./${relativeTgt}`;
  return `${relativeTgt}${suffix}`;
}

// hygiene-ignore single-use -- Keep alias resolution named to separate URL rewriting from moved source path mapping.
/**
 * Resolves a moved source file through the most specific matching path alias.
 *
 * @param srcPath - Original source file path.
 * @param docsRoot - Docs content root.
 * @param aliases - Planned path and route aliases.
 *
 * @return The moved file path when an alias applies, otherwise the source path.
 */
function resMovedSrc(srcPath, docsRoot, aliases) {
  const rel = relative(docsRoot, srcPath).split(sep).join('/');
  let mapped = aliases.get(rel.toLowerCase());
  if (!mapped) {
    let matchedLength = -1;
    for (const [oldPath, newPath] of aliases) {
      if (oldPath && rel.toLowerCase().startsWith(`${oldPath}/`)) {
        if (oldPath.length > matchedLength) {
          mapped = `${newPath}${rel.toLowerCase().slice(oldPath.length)}`;
          matchedLength = oldPath.length;
        }
      }
    }
  }
  return mapped ? resolve(docsRoot, mapped) : srcPath;
}

/**
 * Finds repository text files whose local links may refer to moved Docs content.
 *
 * @param root - Repository tree to search.
 *
 * @return Paths of recognized text files.
 */
async function textPaths(root) {
  const found = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (skipped.has(entry.name) || entry.name === 'toc.json') continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (textFiles.has(extname(entry.name).toLowerCase())) found.push(path);
    }
  };
  await walk(root);
  return found;
}

// hygiene-ignore single-use -- Keep link rewriting as a named phase that completes before any paths move.
/**
 * Rewrites local Docs links in the reference tree before paths are renamed.
 *
 * @param referenceRoot - Repository tree scanned for links.
 * @param docsRoot - Docs content root.
 * @param moves - Planned file and dir renames.
 *
 * @return Number of links rewritten.
 */
async function updateLinks(referenceRoot, docsRoot, moves) {
  const aliases = routeAliases(docsRoot, moves);
  const linkPattern =
    /(!?\[[^\]]*\]\()([^\s)]+)(\)|"|'|\s|$)|\b(href|src)=(['"])([^'"]+)\5|url\((['"]?)([^)'"\s]+)\7\)/g;
  let changed = 0;
  for (const file of await textPaths(referenceRoot)) {
    const src = await readFile(file, 'utf8');
    const next = src.replace(linkPattern, (...args) => {
      if (args[1] !== undefined) {
        const target = rewriteTgt(args[2], file, referenceRoot, docsRoot, aliases);
        if (target !== args[2]) changed += 1;
        return `${args[1]}${target}${args[3]}`;
      }
      if (args[4] !== undefined) {
        const target = rewriteTgt(args[6], file, referenceRoot, docsRoot, aliases);
        if (target !== args[6]) changed += 1;
        return `${args[4]}=${args[5]}${target}${args[5]}`;
      }
      const target = rewriteTgt(args[8], file, referenceRoot, docsRoot, aliases);
      if (target !== args[8]) changed += 1;
      return `url(${args[7]}${target}${args[7]})`;
    });
    if (next !== src) await writeFile(file, next);
  }
  return changed;
}

// hygiene-ignore single-use -- Keep the two-phase rename operation named because temporary paths prevent sibling collisions.
/**
 * Applies a rename plan through temporary sibling names to avoid collisions.
 *
 * @param moves - Planned file and dir renames.
 */
async function applyMoves(moves) {
  const byParent = new Map();
  for (const move of moves) {
    const parent = dirname(move.oldPath);
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(move);
  }
  const parents = [...byParent.keys()].sort((a, b) => b.split(sep).length - a.split(sep).length);
  let serial = 0;
  for (const parent of parents) {
    const siblings = byParent.get(parent);
    const staged = [];
    for (const move of siblings) {
      const temporary = join(parent, `.docs-tree-hygiene-${process.pid}-${serial++}`);
      await rename(move.oldPath, temporary);
      staged.push({ ...move, temporary });
    }
    for (const move of staged) await rename(move.temporary, move.newPath);
  }
}

// hygiene-ignore single-use -- Keep the documented CLI entry point separate from argument validation and invocation handling.
/**
 * Validates command arguments, prints the plan, and checks or applies renames.
 *
 * @param argv - Cmd-line arguments after the executable name.
 *
 * @return The process exit code.
 */
async function main(argv) {
  const [mode, ...rest] = argv;
  if (!['check', 'fix'].includes(mode))
    throw new Error('Usage: docs-tree-hygiene <check|fix> ROOT [--references REPOSITORY]');
  let references;
  const roots = [];
  for (let index = 0; index < rest.length; index += 1) {
    if (rest[index] === '--') continue;
    if (rest[index] === '--references') references = resolve(rest[++index]);
    else roots.push(resolve(rest[index]));
  }
  const root = roots[0] ?? resolve('docs');
  if (!(await stat(root)).isDirectory()) throw new Error(`Docs root is not a dir: ${root}`);
  if (references && !(await stat(references)).isDirectory())
    throw new Error(`Reference root is not a dir: ${references}`);
  if (roots.length > 1)
    throw new Error('Pass one Docs root; use --references for the wider link scan.');
  const moves = await makePlan(root);
  const dests = new Map();
  const collisions = [];
  for (const move of moves) {
    const key = resolve(move.newPath).toLocaleLowerCase();
    if (dests.has(key))
      collisions.push(`Rename collision: ${move.oldPath} and ${dests.get(key)} -> ${move.newPath}`);
    dests.set(key, move.oldPath);
    try {
      await stat(move.newPath);
      if (
        !moves.some(
          (candidate) => candidate.oldPath.toLocaleLowerCase() === move.newPath.toLocaleLowerCase(),
        ) &&
        !moves.some((candidate) => candidate.oldPath === move.newPath)
      )
        collisions.push(`Rename collision with existing path: ${move.newPath}`);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  for (const move of moves)
    process.stdout.write(`${relative(root, move.oldPath)} -> ${relative(root, move.newPath)}\n`);
  if (collisions.length) throw new Error(collisions.join('\n'));
  if (!moves.length) {
    process.stdout.write('Docs tree names are already normalised.\n');
    return 0;
  }
  if (mode === 'check') return 1;
  // hygiene-ignore single-use -- Capture rewritten-link count before moving paths for the completion summary.
  const links = await updateLinks(references ?? root, root, moves);
  await applyMoves(moves);
  process.stdout.write(`Renamed ${moves.length} paths; updated ${links} local links.\n`);
  return 0;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    process.stderr.write(`${err.message}\n`);
    process.exitCode = 1;
  });
