#!/usr/bin/env node
/** Check or repair Docs navigation and attachment names. */

import { readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';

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

function slug(value) {
  return value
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

function splitPrefix(name) {
  const match = /^(\d+)-(.+)$/.exec(name);
  return match ? { number: Number(match[1]), label: match[2] } : { number: null, label: name };
}

async function hasNavigation(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
    if (entry.isFile() && markdown.has(extname(entry.name).toLowerCase())) return true;
    if (entry.isDirectory() && (await hasNavigation(join(directory, entry.name)))) return true;
  }
  return false;
}

async function makePlan(root) {
  const moves = [];
  const visit = async (directory) => {
    const entries = await readdir(directory, { withFileTypes: true });
    const navigation = [];
    const attachments = [];
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('_') || !(await hasNavigation(path))) attachments.push(entry);
        else navigation.push(entry);
      } else if (markdown.has(extname(entry.name).toLowerCase()) && !entry.name.startsWith('_')) {
        if (entry.name.toLowerCase() !== 'index.md' && entry.name.toLowerCase() !== 'index.mdx')
          navigation.push(entry);
      } else if (entry.name !== 'quiz.json') attachments.push(entry);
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
      const stem = markdown.has(extname(oldName).toLowerCase())
        ? oldName.slice(0, -extname(oldName).length)
        : oldName;
      const cleanLabel = slug(
        markdown.has(extname(oldName).toLowerCase()) ? splitPrefix(stem).label : label,
      );
      const nextName = `${String(index).padStart(width, '0')}-${cleanLabel}${entry.isFile() ? extname(oldName).toLowerCase() : ''}`;
      if (oldName !== nextName)
        moves.push({
          oldPath: join(directory, oldName),
          newPath: join(directory, nextName),
          type: entry.isDirectory() ? 'tree' : 'page',
        });
      if (entry.isDirectory()) await visit(join(directory, oldName));
    }

    for (const entry of attachments) {
      const path = join(directory, entry.name);
      const extension = entry.isDirectory() ? '' : extname(entry.name).toLowerCase();
      let stem = entry.isDirectory()
        ? entry.name
        : entry.name.slice(0, entry.name.length - extname(entry.name).length);
      stem = stem.replace(/^_+/, '');
      const withoutNumber = splitPrefix(stem).label;
      const nextName = `_${slug(withoutNumber)}${extension}`;
      if (entry.name !== nextName)
        moves.push({ oldPath: path, newPath: join(directory, nextName), type: 'attachment' });
      if (entry.isDirectory()) await visit(path);
    }
  };
  await visit(root);
  return moves;
}

function routeAliases(root, moves) {
  const aliases = new Map();
  const destination = (move) => join(mapPath(dirname(move.oldPath)), basename(move.newPath));
  const mapPath = (path) => {
    const exact = moves.find((candidate) => candidate.oldPath === path);
    if (exact) return destination(exact);
    const ancestor = moves
      .filter((candidate) => path.startsWith(`${candidate.oldPath}${sep}`))
      .sort((a, b) => b.oldPath.length - a.oldPath.length)[0];
    return ancestor ? join(destination(ancestor), relative(ancestor.oldPath, path)) : path;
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
    const finalPath = destination(move);
    add(relative(root, move.oldPath), relative(root, finalPath));
  }
  return aliases;
}

function rewriteTarget(target, sourcePath, referenceRoot, docsRoot, aliases) {
  if (!target || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(target)) return target;
  const suffixAt = target.search(/[?#]/);
  const pathname = suffixAt < 0 ? target : target.slice(0, suffixAt);
  const suffix = suffixAt < 0 ? '' : target.slice(suffixAt);
  let oldRel;
  if (pathname.startsWith('/'))
    oldRel = decodeURIComponent(pathname.slice(1)).replace(/^docs\//, '');
  else {
    const sourceInsideDocs = relative(docsRoot, sourcePath);
    const base =
      sourceInsideDocs === '' ||
      (!sourceInsideDocs.startsWith(`..${sep}`) && sourceInsideDocs !== '..')
        ? docsRoot
        : referenceRoot;
    const resolvedTarget = resolve(dirname(sourcePath), decodeURIComponent(pathname));
    const repoTarget =
      base === referenceRoot
        ? resolve(referenceRoot, decodeURIComponent(pathname))
        : resolvedTarget;
    const docsTarget =
      base === referenceRoot && relative(referenceRoot, repoTarget).startsWith(`docs${sep}`)
        ? resolve(docsRoot, relative(resolve(referenceRoot, 'docs'), repoTarget))
        : resolvedTarget;
    oldRel = relative(docsRoot, docsTarget).split(sep).join('/');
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
  if (!replacement) return target;
  if (pathname.startsWith('/')) return `/${replacement}${suffix}`;
  const sourceInsideDocs = relative(docsRoot, sourcePath);
  const sourceIsExternal = sourceInsideDocs === '..' || sourceInsideDocs.startsWith(`..${sep}`);
  if (sourceIsExternal) {
    const targetPath = `${replacement}${suffix}`;
    const prefix = relative(referenceRoot, docsRoot).split(sep).join('/');
    return `${prefix}/${targetPath}`;
  }
  const newSource = resolveMovedSource(sourcePath, docsRoot, aliases);
  const absoluteTarget = resolve(docsRoot, replacement);
  let relativeTarget = relative(dirname(newSource), absoluteTarget).split(sep).join('/');
  if (pathname.startsWith('./') && !relativeTarget.startsWith('.'))
    relativeTarget = `./${relativeTarget}`;
  return `${relativeTarget}${suffix}`;
}

function resolveMovedSource(sourcePath, docsRoot, aliases) {
  const rel = relative(docsRoot, sourcePath).split(sep).join('/');
  let mapped = aliases.get(rel.toLowerCase());
  if (!mapped) {
    let matchedLength = -1;
    for (const [oldPath, newPath] of aliases) {
      if (oldPath && rel.toLowerCase().startsWith(`${oldPath}/`)) {
        const candidate = `${newPath}${rel.toLowerCase().slice(oldPath.length)}`;
        if (oldPath.length > matchedLength) {
          mapped = candidate;
          matchedLength = oldPath.length;
        }
      }
    }
  }
  return mapped ? resolve(docsRoot, mapped) : sourcePath;
}

async function textPaths(root) {
  const found = [];
  const walk = async (directory) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (skipped.has(entry.name) || entry.name === 'toc.json') continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (textFiles.has(extname(entry.name).toLowerCase())) found.push(path);
    }
  };
  await walk(root);
  return found;
}

async function updateLinks(referenceRoot, docsRoot, moves) {
  const aliases = routeAliases(docsRoot, moves);
  const linkPattern =
    /(!?\[[^\]]*\]\()([^\s)]+)(\)|"|'|\s|$)|\b(href|src)=(['"])([^'"]+)\5|url\((['"]?)([^)'"\s]+)\7\)/g;
  let changed = 0;
  for (const file of await textPaths(referenceRoot)) {
    const source = await readFile(file, 'utf8');
    const next = source.replace(linkPattern, (...args) => {
      if (args[1] !== undefined) {
        const target = rewriteTarget(args[2], file, referenceRoot, docsRoot, aliases);
        if (target !== args[2]) changed += 1;
        return `${args[1]}${target}${args[3]}`;
      }
      if (args[4] !== undefined) {
        const target = rewriteTarget(args[6], file, referenceRoot, docsRoot, aliases);
        if (target !== args[6]) changed += 1;
        return `${args[4]}=${args[5]}${target}${args[5]}`;
      }
      const target = rewriteTarget(args[9], file, referenceRoot, docsRoot, aliases);
      if (target !== args[9]) changed += 1;
      return `url(${args[8]}${target}${args[8]})`;
    });
    if (next !== source) await writeFile(file, next);
  }
  return changed;
}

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
  if (!(await stat(root)).isDirectory()) throw new Error(`Docs root is not a directory: ${root}`);
  if (references && !(await stat(references)).isDirectory())
    throw new Error(`Reference root is not a directory: ${references}`);
  if (roots.length > 1)
    throw new Error('Pass one Docs root; use --references for the wider link scan.');
  const moves = await makePlan(root);
  const destinations = new Map();
  const collisions = [];
  for (const move of moves) {
    const key = resolve(move.newPath).toLocaleLowerCase();
    if (destinations.has(key))
      collisions.push(
        `Rename collision: ${move.oldPath} and ${destinations.get(key)} -> ${move.newPath}`,
      );
    destinations.set(key, move.oldPath);
    try {
      await stat(move.newPath);
      const caseOnlySource = moves.some(
        (candidate) => candidate.oldPath.toLocaleLowerCase() === move.newPath.toLocaleLowerCase(),
      );
      if (!caseOnlySource && !moves.some((candidate) => candidate.oldPath === move.newPath))
        collisions.push(`Rename collision with existing path: ${move.newPath}`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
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
  const linkRoot = references ?? root;
  const links = await updateLinks(linkRoot, root, moves);
  await applyMoves(moves);
  process.stdout.write(`Renamed ${moves.length} paths; updated ${links} local links.\n`);
  return 0;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
