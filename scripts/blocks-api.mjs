#!/usr/bin/env node

/**
 * scripts/blocks-api.mjs
 * Builds the source-backed JSON reference used by the Blocks authoring page.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import console from 'node:console';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = resolve(root, 'dist/cache');
const jsonPath = resolve(cache, 'typedoc-blocks.json');
const outputPath = resolve(cache, 'blocks-api.json');
// hygiene-ignore single-use -- Keep the audited TSDoc input set explicit and pass it as one ordered command argument list.
const srcPaths = [
  'src/site/src/lib/catalog.ts',
  'src/lib/docs/markdown-model.ts',
  'src/components/docs/view.tsx',
  ...['text', 'rich', 'image', 'callout', 'code', 'embed', 'math', 'nodes', 'raw', 'table', 'ts-docs', 'schema'].map((name) => `src/components/docs/blocks/${name}.tsx`),
  'src/components/docs/quiz.tsx',
  'src/components/docs/guidance.tsx',
].map((path) => resolve(root, path));
// hygiene-ignore single-use -- Resolve TypeDoc from this package before deriving its CLI path.
const typedocManifestPath = createRequire(import.meta.url).resolve('typedoc/package.json');
// hygiene-ignore single-use -- Keep package-root resolution separate from the manifest lookup for the CLI contract.
const typedocRoot = dirname(typedocManifestPath);
// hygiene-ignore single-use -- Pass the resolved executable to Node so pnpm's PATH layout does not affect generation.
const typedocCli = resolve(typedocRoot, 'bin/typedoc');

await mkdir(cache, { recursive: true });
execFileSync(process.execPath, [typedocCli, '--tsconfig', 'config/typedoc.tsconfig.json', '--skipErrorChecking', '--logLevel', 'Error', '--json', jsonPath, ...srcPaths], {
  cwd: root,
  stdio: 'inherit',
});

// hygiene-ignore single-use -- Parse TypeDoc's JSON once before walking its reflection tree.
const project = JSON.parse(await readFile(jsonPath, 'utf8'));
const orderedIds = [
  'frontmatter',
  'prose',
  'lists-and-links',
  'code',
  'tables',
  'diagrams',
  'tabs',
  'accordions',
  'asides',
  'images',
  'math',
  'embeds-and-custom-blocks',
  'quiz',
  'typescript-docs',
  'guidance',
];
const expectedPageSlugs = new Set([
  'prose',
  'headings',
  'quotes',
  'links',
  'raw',
  'lists',
  'code',
  'tables',
  'nodes',
  'tabs',
  'accordions',
  'callouts',
  'images',
  'math',
  'embeds',
  'custom-blocks',
  'quizzes',
  'typescript-references',
  'guidance',
]);

/**
 * Collects reflections that declare a Docs block identifier.
 *
 * @param reflection - TypeDoc reflection to inspect.
 * @param found - Collected reflections to extend.
 *
 * @returns Reflections containing a `@docsId` tag.
 */
function walk(reflection, found = []) {
  if (reflection.comment?.blockTags?.some((tag) => tag.tag === '@docsId')) found.push(reflection);
  for (const child of reflection.children ?? []) walk(child, found);
  for (const signature of reflection.signatures ?? []) walk(signature, found);
  return found;
}

/**
 * Reads rendered text values for one named TypeDoc block tag.
 *
 * @param reflection - TypeDoc reflection with optional block tags.
 * @param name - Tag name without the `@` prefix.
 *
 * @returns Non-empty rendered tag values.
 */
function tags(reflection, name) {
  return (reflection.comment?.blockTags ?? [])
    .filter((tag) => tag.tag === `@${name}`)
    .map((tag) => renderParts(tag.content ?? []).trim())
    .filter(Boolean);
}

/**
 * Converts TypeDoc text parts into normalized Markdown source.
 *
 * @param parts - TypeDoc content parts.
 * @returns Joined text with normalized line endings and surrounding whitespace removed.
 */
function renderParts(parts) {
  return parts
    .map((part) => part.text ?? '')
    .join('')
    .replace(/\r\n/g, '\n')
    .trim();
}

/**
 * Formats a TypeDoc parameter type for the generated API reference.
 *
 * @param type - TypeDoc's serialized type record.
 * @returns A concise name or union suitable for a table cell.
 */
function displayType(type) {
  if (!type) return 'unknown';
  if (type.type === 'intrinsic' || type.type === 'reference') return type.name;
  if (type.type === 'reflection') {
    return (type.declaration?.children ?? []).map((child) => displayType(child.type)).filter((name) => name !== 'unknown')[0] ?? 'object';
  }
  if (Array.isArray(type.types)) return type.types.map(displayType).join(' | ');
  return type.name ?? type.type ?? 'unknown';
}

/**
 * Reads a required block tag and reports the owning block when it is missing.
 *
 * @param reflection - TypeDoc reflection to inspect.
 * @param name - Required tag name without the `@` prefix.
 * @param id - Stable Docs block identifier for the error message.
 * @returns Rendered values for the required tag.
 */
function requiredTag(reflection, name, id) {
  const vals = tags(reflection, name);
  if (vals.length === 0) throw new Error(`Block "${id}" is missing required @${name} content.`);
  return vals;
}

const reflections = walk(project);
const byId = new Map();
for (const reflection of reflections) {
  const ids = tags(reflection, 'docsId');
  for (const id of ids) {
    if (!id) throw new Error(`TypeDoc reflection "${reflection.name}" has an empty @docsId.`);
    if (byId.has(id)) throw new Error(`Duplicate block ID "${id}" in source TSDoc.`);
    byId.set(id, reflection);
  }
}

const missingIds = orderedIds.filter((id) => !byId.has(id));
const orderedIdSet = new Set(orderedIds);
const unknownIds = [...byId.keys()].filter((id) => !orderedIdSet.has(id));
if (missingIds.length || unknownIds.length)
  throw new Error(`Block TSDoc IDs do not match the consolidated reference. Missing: ${missingIds.join(', ') || 'none'}. Unknown: ${unknownIds.join(', ') || 'none'}.`);

const blocks = orderedIds.map((id) => {
  const reflection = byId.get(id);
  const [useWhen] = requiredTag(reflection, 'docsUseWhen', id);
  const [syntax] = requiredTag(reflection, 'docsSyntax', id);
  const [renderedExample] = requiredTag(reflection, 'docsRenderedExample', id);
  const [demoJson] = tags(reflection, 'docsDemo');
  let demo;
  if (demoJson) {
    try {
      demo = JSON.parse(demoJson.replace(/^`|`$/g, ''));
    } catch {
      throw new Error(`Block "${id}" has invalid JSON in @docsDemo.`);
    }
  }
  const [renderKind = 'markdown'] = tags(reflection, 'docsRenderKind');
  // hygiene-ignore single-use -- Validate and normalize every editor image before adding it to the public block record.
  const editorImgs = tags(reflection, 'docsEditorImage').map((val) => {
    const [src, ...alt] = val.split('|');
    if (!src?.trim() || !alt.join('|').trim()) throw new Error(`Block "${id}" has an invalid @docsEditorImage; use "path | alt text".`);
    return { src: src.trim(), alt: alt.join('|').trim() };
  });
  const constraints = tags(reflection, 'docsConstraint');
  const dos = tags(reflection, 'docsDo');
  const donts = tags(reflection, 'docsDont');
  const tips = tags(reflection, 'docsTip');
  const insertionSteps = tags(reflection, 'docsInsertionStep');
  const parameters = (reflection.parameters ?? []).map((parameter) => ({
    name: parameter.name,
    type: displayType(parameter.type),
    description: renderParts(parameter.comment?.summary ?? []),
  }));
  for (const item of tags(reflection, 'docsParameter')) {
    const [name, type, ...description] = item.split('|').map((part) => part.trim());
    if (!name || !type || !description.join('|')) throw new Error(`Block "${id}" has invalid @docsParameter; use "name | type | description".`);
    const documented = { name, type, description: description.join(' | ') };
    const index = parameters.findIndex((parameter) => parameter.name === name);
    if (index < 0) parameters.push(documented);
    else parameters[index] = documented;
  }
  if (!renderParts(reflection.comment?.summary ?? [])) throw new Error(`Block "${id}" is missing its source TSDoc summary.`);
  if (!constraints.length || !dos.length || !donts.length || !tips.length) throw new Error(`Block "${id}" needs @docsConstraint, @docsDo, @docsDont, and @docsTip guidance.`);
  if (insertionSteps.length < 2) throw new Error(`Block "${id}" needs at least two ordered @docsInsertionStep entries.`);
  const guidanceLists = [
    [`${id} constraints`, constraints],
    [`${id} Do`, [...dos, ...tips]],
    [`${id} Do not`, donts],
    [`${id} insertion steps`, insertionSteps],
  ];
  for (const [name, items] of guidanceLists) {
    const overlong = items.find((item) => item.length > 75);
    if (overlong) throw new Error(`Block "${name}" has an item over 75 characters: ${overlong}`);
  }
  if (!renderedExample) throw new Error(`Block "${id}" is missing @docsRenderedExample.`);
  if (!syntax.trim()) throw new Error(`Block "${id}" @docsSyntax must include a source example.`);
  if (!['markdown', 'nodes', 'embed', 'quiz', 'tsdocs', 'custom'].includes(renderKind)) throw new Error(`Block "${id}" has invalid @docsRenderKind "${renderKind}".`);
  const code = /```/.test(syntax) ? syntax : `\`\`\`mdx\n${syntax}\n\`\`\``;
  if ([...code.matchAll(/(?:^|\n)```([A-Za-z][A-Za-z0-9_-]*)/g)].some((match) => match[1] !== 'mdx')) throw new Error(`Block "${id}" source examples must use the mdx fence language.`);

  return {
    id,
    symbol: reflection.name,
    summary: renderParts(reflection.comment?.summary ?? []),
    source: reflection.sources?.[0]?.fileName ? `src/${reflection.sources[0].fileName.replace(/^src\//, '')}` : '',
    parameters,
    pageSlugs: tags(reflection, 'docsPageSlug'),
    pageTitles: tags(reflection, 'docsPageTitle').map((item) => {
      const [slug, title] = item.split('|').map((part) => part.trim());
      if (!slug || !title || !tags(reflection, 'docsPageSlug').includes(slug)) throw new Error(`Block "${id}" has invalid @docsPageTitle; use "slug | title" for a declared @docsPageSlug.`);
      return { slug, title };
    }),
    ...(demo ? { demo } : {}),
    useWhen,
    dos: [...dos, ...tips],
    constraints,
    donts,
    insertionSteps,
    code,
    codeUsage: `import { DocsMd } from '@terra-symposium/docs';\n\nconst markdown = String.raw\`\n${code.replace(HygieneRegex.REGEX_MDX_N_REGEX(), '').replace(HygieneRegex.REGEX_N_REGEX(), '').replaceAll('`', '\\`').replaceAll('${', '\\${')}\n\`;\n\n<DocsMd markdown={markdown} />;`,
    renderedExample,
    renderKind,
    editorImages: editorImgs,
  };
});

/**
 * Returns repeated slugs in encounter order, preserving each repeated occurrence for diagnostics.
 *
 * @param slugs List of declared source or page title slugs.
 *
 * @return The second and later occurrences of each slug.
 */
function duplicatedSlugs(slugs) {
  const seen = new Set();
  const duplicates = [];
  for (const slug of slugs) {
    if (seen.has(slug)) duplicates.push(slug);
    else seen.add(slug);
  }
  return duplicates;
}

const actualPageSlugs = blocks.flatMap(({ pageSlugs }) => pageSlugs);
const actualPageSlugSet = new Set(actualPageSlugs);
const missingPages = [...expectedPageSlugs].filter((slug) => !actualPageSlugSet.has(slug));
const duplicatePages = duplicatedSlugs(actualPageSlugs);
const unknownPages = actualPageSlugs.filter((slug) => !expectedPageSlugs.has(slug));
const duplicateTitleSlugs = duplicatedSlugs(blocks.flatMap(({ pageTitles }) => pageTitles).map(({ slug }) => slug));
if (missingPages.length || duplicatePages.length || unknownPages.length || duplicateTitleSlugs.length)
  throw new Error(
    `TSDoc page slugs mismatch. Missing: ${missingPages.join(', ') || 'none'}. Duplicate: ${duplicatePages.join(', ') || 'none'}. Unknown: ${unknownPages.join(', ') || 'none'}. Page title duplicates: ${duplicateTitleSlugs.join(', ') || 'none'}.`,
  );

const bySlugOutput = Object.fromEntries(
  blocks.flatMap(({ pageSlugs, pageTitles, ...entry }) =>
    pageSlugs.map((slug) => [
      slug,
      {
        ...entry,
        title:
          pageTitles.find((item) => item.slug === slug)?.title ??
          slug
            .split('-')
            .map((word) => word[0].toUpperCase() + word.slice(1))
            .join(' '),
      },
    ]),
  ),
);
await writeFile(
  outputPath,
  `${JSON.stringify({ ...Object.fromEntries(blocks.map(({ id, ...entry }) => [id, Object.fromEntries(Object.entries(entry).filter(([key]) => key !== 'pageSlugs' && key !== 'pageTitles'))])), ...bySlugOutput }, null, 2)}\n`,
);
console.log(`Generated ${outputPath} for ${Object.keys(bySlugOutput).length} block pages from ${blocks.length} source TSDoc entries.`);
