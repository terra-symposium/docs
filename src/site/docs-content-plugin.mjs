/**
 * src/site/docs-content-plugin.mjs
 * Loads authored Docs pages and their related assets into the generated site.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';

// COMPONENTS
import * as HygieneRegex from '../lib/regex.mjs';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const markdownExts = new Set(['.md', '.mdx']);

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- Route construction is shared by link rewriting and asset handling as a named URL boundary.
/**
 * Converts an in-repository Markdown file path into its public Docs route.
 *
 * @param file - Resolved Markdown source file.
 * @param docsRoot - Root directory containing the authored Docs pages.
 * @param base - Public deployment base path.
 *
 * @return Trailing-slash route, with index and skill source names hidden from the URL.
 */
function publicRoute(file, docsRoot, base) {
  const route = relative(docsRoot, file)
    .split(sep)
    .join('/')
    .replace(HygieneRegex.REGEX_MD_MDX_I_REGEX(), '')
    .replace(HygieneRegex.REGEX_SKILL_I_REGEX(), '')
    .replace(HygieneRegex.REGEX_INDEX_I_REGEX_2(), '')
    .replace(HygieneRegex.REGEX_G_REGEX_6(), '');
  return `${base}${route ? `${route}/` : ''}`;
}

/**
 * Rewrites a Markdown or HTML link target to the corresponding public page or copied asset.
 *
 * @param rawTgt - Authored target, including optional angle brackets, query, fragment, and suffix.
 * @param srcFile - Markdown file containing the target.
 * @param docsRoot - Root directory used to reject links that escape the Docs content tree.
 * @param base - Public deployment base path.
 *
 * @return Rewritten target when it maps to local Docs content; otherwise the authored target.
 */
function rewriteTgt(rawTgt, srcFile, docsRoot, base) {
  const tgt = rawTgt.trim();
  if (!tgt || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(tgt)) return rawTgt;
  const match = /^(<[^>]+>|[^\s]+)([\s\S]*)$/.exec(tgt);
  if (!match) return rawTgt;
  const bracketed = match[1].startsWith('<') && match[1].endsWith('>');
  const suffix = match[2];
  const [filePath, ...hashParts] = (bracketed ? match[1].slice(1, -1) : match[1]).split('#');
  const [cPath, ...queryParts] = filePath.split('?');
  const fragment = hashParts.length ? `#${hashParts.join('#')}` : '';
  const query = queryParts.length ? `?${queryParts.join('?')}` : '';
  if (cPath.startsWith('/')) {
    const basePath = base === '/' ? '' : `/${base.replace(HygieneRegex.REGEX_G_REGEX_35(), '')}`;
    const rootBase = `${basePath}/`;
    const rewritten = `${base === '/' || cPath.startsWith(rootBase) ? cPath : cPath === basePath ? rootBase : `${basePath}${cPath}`}${query}${fragment}`;
    return `${bracketed ? `<${rewritten}>` : rewritten}${suffix}`;
  }
  let resolvedPath;
  try {
    resolvedPath = resolve(srcFile, '..', decodeURIComponent(cPath));
  } catch {
    return rawTgt;
  }
  const relativePath = relative(docsRoot, resolvedPath);
  if (relativePath.startsWith(`..${sep}`) || relativePath === '..' || !existsSync(resolvedPath)) return rawTgt;
  const rewritten = markdownExts.has(extname(resolvedPath).toLowerCase()) ? publicRoute(resolvedPath, docsRoot, base) : `${base}_docs/assets/${relativePath.split(sep).join('/')}`;
  return `${bracketed ? `<${rewritten}${query}${fragment}>` : `${rewritten}${query}${fragment}`}${suffix}`;
}

// hygiene-ignore single-use -- Keep fenced-code preservation as an explicit transformation boundary.
/**
 * Applies a transformation to Markdown sections outside fenced code blocks.
 *
 * @param src - Markdown source containing optional backtick or tilde fences.
 * @param callback - Transformation applied to each non-code section.
 *
 * @return Source with transformed prose/HTML sections and original fenced code preserved.
 */
function mapOutsideCode(src, callback) {
  return src
    .split(HygieneRegex.FENCED_CODE_BLOCK_G_REGEX())
    .map((s, i) => (i % 2 ? s : callback(s)))
    .join('');
}

/**
 * Selects an inline-safe content type for a Docs asset response.
 *
 * @param file - Absolute or relative asset filename.
 *
 * @return The MIME type used by the local Docs asset server.
 */
export function docsAssetContentType(file) {
  return (
    {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.pdf': 'application/pdf',
    }[extname(file).toLowerCase()] ?? 'application/octet-stream'
  );
}

// hygiene-ignore single-use -- Keep callout adaptation as a named MDX stage so prose and code-fence preservation remain distinct.
/**
 * Adapts Docs container callouts to MDX components while preserving fenced examples.
 *
 * @param src - MDX source containing Docs `:::kind[title]` callouts.
 *
 * @return MDX source with static component boundaries around each callout body.
 */
function adaptDocsCallouts(src) {
  let fence = null;
  return src
    .split('\n')
    .map((line) => {
      const fenceMatch = HygieneRegex.FENCE_START_REGEX().exec(line);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!fence) fence = marker[0];
        else if (fence === marker[0]) fence = null;
        return line;
      }
      if (fence) return line;
      const open = /^(\s*):{3,}([A-Za-z][\w-]*)\[(.*?)\]\s*$/.exec(line);
      if (open) return `${open[1]}<DocsCallout kind="${open[2]}" title={${JSON.stringify(open[3])}}>`;
      if (/^\s*:{3,}\s*$/.test(line)) return line.replace(/:{3,}/, '</DocsCallout>');
      return line;
    })
    .join('\n');
}

/**
 * Converts Docs tab and accordion delimiters into interactive MDX components.
 *
 * @param src - MDX source containing `===` accordion or `|||` tab groups.
 *
 * @return MDX source with each closed group represented by its matching component.
 */
export function adaptDocsGroups(src, path = 'root') {
  const ranges = [];
  const stack = [];
  let fence = null;
  let offset = 0;
  for (const line of src.matchAll(/[^\n]*(?:\n|$)/g)) {
    const val = line[0];
    const lineOffset = offset;
    offset += val.length;
    if (!val) continue;
    const fenceMatch = HygieneRegex.FENCE_START_REGEX().exec(val);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fence === fenceMatch[1][0]) fence = null;
      continue;
    }
    if (fence) continue;
    const start = /^(===|\|\|\|)\s*\[((?:\\.|[^\]\n])+)]\s*\r?\n?$/.exec(val);
    if (start) {
      const range = {
        delimiter: start[1],
        title: start[2].replace(HygieneRegex.ESCAPED_MARKDOWN_DELIMITER_G_REGEX(), '$1').trim(),
        start: lineOffset,
        bodyStart: offset,
      };
      if (stack.length === 0) ranges.push(range);
      stack.push(range);
      continue;
    }
    const open = stack.at(-1);
    if (open && val.trim() === open.delimiter) {
      open.closeStart = lineOffset;
      open.end = offset;
      stack.pop();
    }
  }
  const closed = ranges.filter((range) => range.end !== undefined);
  if (closed.length === 0) return src;

  const groups = [];
  for (const range of closed) {
    const prev = groups.at(-1)?.at(-1);
    if (prev?.delimiter === range.delimiter && src.slice(prev.end, range.start).trim() === '') groups.at(-1).push(range);
    else groups.push([range]);
  }
  for (const group of groups.reverse()) {
    // hygiene-ignore single-use -- Keep the group bounds explicit while replacing its full source span.
    const first = group[0];
    // hygiene-ignore single-use -- Pair the start offset with the last item's end to preserve the complete source range.
    const last = group.at(-1);
    const groupId = `docs-tabs-${path}-${first.start}`;
    const rendered =
      first.delimiter === '|||'
        ? [
            '<div className="docs-static-tabs" data-docs-static-tabs="true">',
            '<div role="tablist" aria-label="Document options" className="mb-0 flex w-full gap-0 border-b border-primary-6">',
            ...group.map(
              (range, index) =>
                `<button type="button" role="tab" id="${groupId}-tab-${index}" aria-controls="${groupId}-panel-${index}" aria-selected={${index === 0}} tabIndex={${index === 0 ? 0 : -1}} data-state="${index === 0 ? 'active' : 'inactive'}" className="-mb-px border-0 bg-transparent px-4 py-2 font-normal text-primary-11 hover:text-primary-12 data-[state=active]:border-b-2 data-[state=active]:border-primary-9 data-[state=active]:font-semibold data-[state=active]:text-primary-12">{${JSON.stringify(range.title)}}</button>`,
            ),
            '</div>',
            ...group.map((range, index) => {
              const body = adaptDocsGroups(src.slice(range.bodyStart, range.closeStart).trim(), `${groupId}-${index}`);
              return `<div role="tabpanel" id="${groupId}-panel-${index}" aria-labelledby="${groupId}-tab-${index}" data-state="${index === 0 ? 'active' : 'inactive'}" hidden={${index !== 0}} className="docs-block-stack mt-0 rounded-b-sm border border-t-0 border-primary-6 p-4">\n\n${body}\n\n</div>`;
            }),
            '</div>',
          ].join('\n')
        : group
            .map((range, index) => {
              const body = adaptDocsGroups(src.slice(range.bodyStart, range.closeStart).trim(), `${groupId}-${index}`);
              const title = `{${JSON.stringify(range.title)}}`;
              return `<DocsAccordion title=${title}>\n\n${body}\n\n</DocsAccordion>`;
            })
            .join('\n\n');
    src = `${src.slice(0, first.start)}${rendered}\n${src.slice(last.end)}`;
  }
  return src;
}

/**
 * Normalizes HTML void elements for MDX's stricter JSX parser.
 *
 * @param src - MDX prose that may contain unclosed HTML void elements.
 *
 * @return Source with supported void elements rewritten as self-closing JSX.
 */
function normMdxVoidElements(src) {
  return src.replace(/<(br|hr|img|input|source|wbr)(\s[^<>]*?)?\s*(?<!\/)\s*>/gi, '<$1$2 />');
}

// hygiene-ignore single-use -- Keep closing-fence repair as a named stage before later MDX transforms.
/**
 * Repairs short closing fences so the compiled MDX keeps each full code example.
 *
 * @param src - MDX source with backtick or tilde fences.
 *
 * @return Source with closing fences at least as long as their opening fences.
 */
function normMdxFences(src) {
  let fence = null;
  return src
    .split('\n')
    .map((line) => {
      const marker = HygieneRegex.CODE_FENCE_LINE_REGEX().exec(line);
      if (!marker) return line;
      if (!fence) {
        fence = { character: marker[2][0], length: marker[2].length };
        return line;
      }
      if (marker[2][0] !== fence.character) return line;
      if (HygieneRegex.BLANK_LINE_REGEX().test(marker[3])) {
        // hygiene-ignore single-use -- Compute the closing fence before clearing the open-fence state.
        const closing = marker[2].length < fence.length ? fence.character.repeat(fence.length) : marker[2];
        fence = null;
        return `${marker[1]}${closing}${marker[3]}`;
      }
      return line;
    })
    .join('\n');
}

/** Render authored MDX fences through the repository's shared Styling code component. */
export function adaptMdxCodeFences(src) {
  const lines = src.split('\n');
  const output = [];
  for (let index = 0; index < lines.length; index += 1) {
    const opening = HygieneRegex.CODE_FENCE_LINE_REGEX().exec(lines[index]);
    if (!opening) {
      output.push(lines[index]);
      continue;
    }
    const marker = opening[2];
    const language = opening[3].trim().split(/\s+/, 1)[0] || 'text';
    let end = index + 1;
    while (end < lines.length) {
      const closing = HygieneRegex.CODE_FENCE_LINE_REGEX().exec(lines[end]);
      if (closing && closing[2][0] === marker[0] && closing[2].length >= marker.length && HygieneRegex.BLANK_LINE_REGEX().test(closing[3])) break;
      end += 1;
    }
    if (end === lines.length) {
      output.push(lines[index]);
      continue;
    }
    const code = lines.slice(index + 1, end).join('\n');
    output.push(`<Code language={${JSON.stringify(language)}} code={${JSON.stringify(code)}} />`);
    index = end;
  }
  return output.join('\n');
}

/**
 * Routes TeX braces through a Docs component instead of MDX's expression parser.
 *
 * @param src - One prose line that may contain inline TeX.
 *
 * @return Line with brace-containing inline TeX wrapped in `DocsMath`.
 */
function adaptMdxMath(src) {
  return src.replace(/(?<!\\)\$([^$\n]*[{}][^$\n]*)\$/g, (_match, code) => `<DocsMath code={${JSON.stringify(code)}} inline />`);
}

// hygiene-ignore single-use -- Keep prose adaptation separate so code fences remain protected from compatibility rewrites.
/**
 * Applies MDX compatibility transforms outside code fences using their real fence lengths.
 *
 * @param src - Complete MDX source to normalize.
 *
 * @return Source with prose compatibility fixes while fenced code stays unchanged.
 */
function adaptMdxProse(src) {
  const lines = src.split('\n');
  const output = [];
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const marker = HygieneRegex.CODE_FENCE_LINE_REGEX().exec(line);
    if (marker) {
      if (!fence) fence = { character: marker[2][0], length: marker[2].length };
      else if (marker[2][0] === fence.character && marker[2].length >= fence.length && HygieneRegex.BLANK_LINE_REGEX().test(marker[3])) fence = null;
      output.push(line);
      continue;
    }
    if (fence) {
      output.push(line);
      continue;
    }
    if (line.trim() === '$$') {
      const end = lines.indexOf('$$', index + 1);
      if (end !== -1) {
        output.push(`<DocsMath code={${JSON.stringify(lines.slice(index + 1, end).join('\n'))}} />`);
        index = end;
        continue;
      }
    }
    output.push(adaptMdxMath(normMdxVoidElements(line)));
  }
  return output.join('\n');
}

// hygiene-ignore single-use -- This exported Vite plugin is the site build integration entry point.
/**
 * Configures Vite to rewrite local Docs links and asset references during Markdown transforms.
 *
 * @param root - Vite project root used to locate the documentation tree.
 * @param base - Site deployment prefix used for links in the generated site.
 * @param packageRoot - Package root used to resolve the MDX adapter module.
 *
 * @return A pre-transform plugin that leaves files outside `docs/` untouched.
 */
export function docsContentPlugin({ root, base, packageRoot }) {
  const docsRoot = resolve(root, 'docs');
  return {
    name: 'docs-content-assets',
    enforce: 'pre',
    async buildStart() {
      const copyAssets = async (dir) => {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
          const file = resolve(dir, entry.name);
          if (entry.isDirectory()) {
            await copyAssets(file);
            continue;
          }
          if (!entry.isFile() || markdownExts.has(extname(file).toLowerCase())) continue;
          this.emitFile({
            type: 'asset',
            fileName: `_docs/assets/${relative(docsRoot, file).split(sep).join('/')}`,
            source: await readFile(file),
          });
        }
      };
      await copyAssets(docsRoot);
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        let pathname;
        try {
          pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
        } catch {
          next();
          return;
        }
        const prefix = `${base}_docs/assets/`;
        if (!pathname.startsWith(prefix)) return next();
        const file = resolve(docsRoot, pathname.slice(prefix.length));
        const relativePath = relative(docsRoot, file);
        if (relativePath.startsWith(`..${sep}`) || relativePath === '..' || !existsSync(file)) return next();
        try {
          response.setHeader('Content-Type', docsAssetContentType(file));
          response.end(await readFile(file));
        } catch (err) {
          next(err);
        }
      });
    },
    /**
     * Rewrites local documentation links and asset URLs before Markdown compilation.
     *
     * @param source Markdown or MDX file contents.
     * @param id Absolute source filename with any Vite query suffix.
     *
     * @return Transformed source for files under `docs/`, or `null` for unrelated modules.
     */
    transform(src, id) {
      if (id.includes('?') || !markdownExts.has(extname(id).toLowerCase())) return null;
      const srcFile = resolve(id);
      const relativePath = relative(docsRoot, srcFile);
      if (relativePath.startsWith(`..${sep}`) || relativePath === '..') return null;
      const rewritten = mapOutsideCode(
        src.replace(/(!?\[[^\]]*\]\()([^)]+)(\))/g, (_full, b, t, a) => `${b}${rewriteTgt(t, srcFile, docsRoot, base)}${a}`),
        (s) => s.replace(/\b(src|href)=(['"])(.*?)\2/g, (full, attr, quote, tgt) => `${attr}=${quote}${rewriteTgt(tgt, srcFile, docsRoot, base)}${quote}`),
      );
      if (extname(id).toLowerCase() !== '.mdx') return rewritten;
      // hygiene-ignore single-use -- Keep fence repair first so later MDX transforms cannot mistake code for prose.
      const fenceNorm = normMdxFences(rewritten);
      const adapted = adaptMdxCodeFences(adaptDocsGroups(adaptDocsCallouts(adaptMdxProse(fenceNorm))));
      // hygiene-ignore single-use -- Keep the generated adapter import line named at the MDX source assembly boundary.
      const imports = `import { Code, DocsAccordion, DocsBlock, DocsCallout, DocsMath, Emails, Embed, Form, Nodes } from ${JSON.stringify(resolve(packageRoot, 'src/site/src/components/mdx.tsx'))};`;
      const frontmatter = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(adapted)?.[0] ?? '';
      let body = adapted.slice(frontmatter.length);
      let prefix = '';
      while (true) {
        const leadingSpace = HygieneRegex.LEADING_WHITESPACE_REGEX().exec(body)?.[0] ?? '';
        const remaining = body.slice(leadingSpace.length);
        if (!remaining.startsWith('import ')) break;
        const dec = /^(?:import\b[\s\S]*?\bfrom\s*(['"])[^'"\n]+\1|import\s*(['"])[^'"\n]+\2);?[ \t]*(?:\r?\n|$)/.exec(remaining);
        if (!dec) break;
        prefix += `${leadingSpace}${dec[0]}`;
        body = remaining.slice(dec[0].length);
      }
      return `${frontmatter}${prefix}${prefix.endsWith('\n') ? '' : '\n'}${imports}\n\n${body.replace(HygieneRegex.LEADING_WHITESPACE_REGEX(), '')}`;
    },
  };
}
