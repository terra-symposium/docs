#!/usr/bin/env node

/** Generate and check the named callable inventory in Developer Docs. */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import ts from 'typescript';
import prettier from 'prettier';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const groups = new Map([
  ['0-components', []],
  ['1-lib', []],
  ['2-site', []],
  ['4-cli-and-sources', []],
  ['6-maintenance', []],
]);
const pageNumber = new Map([
  ['0-components', '4'],
  ['1-lib', '3'],
  ['2-site', '2'],
  ['4-cli-and-sources', '2'],
  ['6-maintenance', '6'],
]);
const ignore = new Set(['node_modules', 'dist', '.git', '.astro', 'tests', 'fixtures', '__fixtures__']);
const roots = ['src/components', 'src/lib', 'src/site', 'bin', 'scripts', 'config', 'packages/skills/src', 'packages/skills/bin', 'packages/skills/scripts'];
const script = /\.(?:[cm]?[jt]sx?)$/;

async function visit(dir) {
  const entries = await readdir(resolve(root, dir), { withFileTypes: true });
  const found = [];
  for (const ent of entries) {
    if (ignore.has(ent.name)) continue;
    const child = join(dir, ent.name);
    if (ent.isDirectory()) found.push(...(await visit(child)));
    else if (script.test(ent.name) && !ent.name.endsWith('.d.mts') && !ent.name.endsWith('.d.ts')) found.push(child);
  }
  return found;
}

function groupFor(path) {
  if (path.startsWith('src/components/')) return '0-components';
  if (path.startsWith('src/lib/')) return '1-lib';
  if (path.startsWith('src/site/')) return '2-site';
  if (path.startsWith('bin/') || path.startsWith('config/')) return '4-cli-and-sources';
  return '6-maintenance';
}

function clean(value) {
  return value
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '&#96;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;')
    .trim();
}

function summary(node, source, name, file) {
  const comments = [node, node.parent, node.parent?.parent].flatMap((candidate) => (candidate ? ts.getJSDocCommentsAndTags(candidate).filter(ts.isJSDoc) : []));
  const prose = comments
    .map((doc) => doc.comment)
    .filter((part) => typeof part === 'string')
    .join(' ')
    .split(/\.(?:\s|$)/)[0];
  if (prose) return clean(prose + '.');
  const callable = ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) ? node.initializer : node;
  const calls = new Set();
  const errors = new Set();
  const inspect = (child) => {
    if (ts.isCallExpression(child) && calls.size < 4) {
      const target = child.expression.getText(file);
      if (/^[A-Za-z_$][\w$?.]*$/.test(target)) calls.add(clean(target));
    }
    if (ts.isThrowStatement(child) && child.expression) errors.add(clean(child.expression.getText(file)).slice(0, 90));
    ts.forEachChild(child, inspect);
  };
  if (callable.body) inspect(callable.body);
  const kind = name.startsWith('use') ? 'Hook' : /^[A-Z]/.test(name) ? 'Component or constructor' : 'Callable';
  const clauses = [`Inferred ${kind.toLowerCase()} behavior in ${source.split('/').at(-1)}`];
  if (calls.size) clauses.push(`calls ${[...calls].join(', ')}`);
  if (errors.size) clauses.push(`may throw ${[...errors].join(', ')}`);
  if (callable.type) clauses.push(`declares return type ${clean(callable.type.getText(file))}`);
  return `${clauses.join('; ')}.`;
}

function record(node, name, source, file) {
  if (!name) return;
  const callable = ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) ? node.initializer : node;
  const parameters = callable.parameters?.map((item) => item.getText(file)).join(', ') ?? '';
  const returnType = callable.type?.getText(file) ?? (ts.isConstructorDeclaration(callable) ? 'instance' : 'inferred');
  const signature = clean(`${name}(${parameters}): ${returnType}`);
  const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
  groups.get(groupFor(source)).push({ source, line, name, signature, description: summary(node, source, name, file) });
}

function walk(node, source, file) {
  if (ts.isFunctionDeclaration(node) && node.name) record(node, node.name.text, source, file);
  else if (ts.isMethodDeclaration(node) && node.name) record(node, node.name.getText(file), source, file);
  else if (ts.isConstructorDeclaration(node)) record(node, 'constructor', source, file);
  else if (ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) record(node, node.name.getText(file), source, file);
  else if (ts.isVariableDeclaration(node) && node.name && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)))
    record(node, node.name.getText(file), source, file);
  else if (ts.isPropertyAssignment(node) && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) record(node, node.name.getText(file), source, file);
  ts.forEachChild(node, (child) => walk(child, source, file));
}

for (const path of (await Promise.all(roots.map(visit))).flat().sort()) {
  const content = await readFile(resolve(root, path), 'utf8');
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : path.endsWith('.jsx') ? ts.ScriptKind.JSX : path.endsWith('.ts') || path.endsWith('.mts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sourceFile = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind);
  walk(sourceFile, path, sourceFile);
}

let mismatch = false;
for (const [group, entries] of groups) {
  const sections = new Map();
  for (const entry of entries) {
    if (!sections.has(entry.source)) sections.set(entry.source, []);
    sections.get(entry.source).push(entry);
  }
  const body = [...sections]
    .map(([source, rows]) =>
      [
        `===[${source}]`,
        '',
        '| Callable | Declaration | Behavior |',
        '| --- | --- | --- |',
        ...rows.map((row) => `| \`${clean(row.name)}\` | \`${row.signature}\` | ${row.description} |`),
        '',
        '===',
        '',
      ].join('\n'),
    )
    .join('\n');
  const groupName = group.replace(/^\d-/, '').replace(/-/g, ' ');
  const raw = `---\ntitle: ${groupName[0].toUpperCase() + groupName.slice(1)} callables\ndescription: Find every named callable in the ${groupName} source.\nsidebar:\n  label: Callables\n---\n\nThis reference inventories named functions, methods, constructors, and function-valued declarations. Entries marked Inferred summarize observable calls and return types from source; review them before relying on them as contracts. Open a source file below to inspect its callables.\n\n## Source files\n\n${body}`;
  const target = resolve(root, 'docs/1-developer', group, `${pageNumber.get(group)}-callables.mdx`);
  const options = await prettier.resolveConfig(target, { config: resolve(root, 'config/.prettierrc.json') });
  const output = await prettier.format(raw, { ...options, filepath: target });
  if (check) {
    try {
      if ((await readFile(target, 'utf8')) !== output) mismatch = true;
    } catch {
      mismatch = true;
    }
  } else await writeFile(target, output);
  process.stdout.write(
    `${group}: ${entries.length} callables across ${sections.size} files; ${entries.filter((entry) => entry.description.startsWith('Inferred ')).length} descriptions require review\n`,
  );
}
if (check && mismatch) {
  process.stderr.write('Callable reference is stale. Run node scripts/docs-callables.mjs.\n');
  process.exitCode = 1;
}
