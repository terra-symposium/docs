/**
 * src/lib/docs/local-markdown.ts
 * Serializes local workspace edits as a downloadable Markdown leaf.
 */
/* Build a downloadable Markdown leaf from edits made in a local Docs workspace. */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { parseDocument } from 'yaml';

// COMPONENTS
import * as HygieneRegex from '../regex.mjs';

// @terra-test-source docs.site.local-markdown.split
/**
 * Separate repository metadata from the body shown in the editor.
 *
 * @param src - Original Markdown source, optionally beginning with YAML frontmatter.
 *
 * @returns The unchanged frontmatter and editable body.
 */
export function splitMdSrc(src: string): { frontmatter: string; body: string } {
  const match = /^(---\r?\n[\s\S]*?\r?\n---\r?\n)(?:\r?\n)?/.exec(src);
  return match ? { frontmatter: match[1]!, body: src.slice(match[0].length) } : { frontmatter: '', body: src };
}

// @terra-test-source docs.site.local-markdown.edit
/**
 * Preserve authored metadata while applying title and description edits.
 *
 * @param input - Original source, edited fields, and their initial values.
 *
 * @returns The complete Markdown source with updated metadata when necessary.
 */
export function editedMdSrc(input: { original: string; body: string; title: string; description?: string; initialTitle: string; initialDescription?: string }): string {
  const { frontmatter } = splitMdSrc(input.original);
  const titleChanged = input.title !== input.initialTitle;
  const descChanged = (input.description ?? '') !== (input.initialDescription ?? '');
  let header = frontmatter;
  if (titleChanged || descChanged) {
    const doc = parseDocument(frontmatter ? frontmatter.replace(/^---\r?\n|\r?\n---\r?\n$/g, '') : '');
    if (doc.errors.length) throw new Error('The original Markdown frontmatter is invalid.');
    if (titleChanged) doc.set('title', input.title);
    if (descChanged) doc.set('description', input.description ?? '');
    header = `---\n${doc.toString().trimEnd()}\n---\n`;
  }
  return `${header}${header ? '\n' : ''}${input.body.trimEnd()}\n`;
}

/**
 * Use the source filename so the downloaded leaf can replace the repository file.
 *
 * @param srcPath - Repository path or URL of the original leaf.
 *
 * @returns A Markdown filename suitable for the downloaded file.
 */
// @terra-test-source docs.site.local-markdown.filename
export function mdDownloadName(srcPath: string): string {
  const name =
    srcPath
      .split(/[\\/#?]/)
      .filter(Boolean)
      .at(-1) || 'index.md';
  return /\.mdx?$/i.test(name) ? name : `${name}.md`;
}

/**
 * Prefixes root-relative published URLs without duplicating the deployed base.
 *
 * @param val - Authored root-relative URL.
 * @param base - Native Docs site deployment base.
 * @returns The published site URL.
 */
// @terra-test-source docs.site.local-markdown.root-url
export function prefixRootUrl(val: string, base: string): string {
  if (!val.startsWith('/') || val.startsWith('//')) return val;
  const prefix = base === '/' ? '' : `/${base.replace(HygieneRegex.REGEX_G_REGEX_35(), '')}`;
  if (!prefix || val.startsWith(`${prefix}/`)) return val;
  if (val === prefix || val.startsWith(`${prefix}?`) || val.startsWith(`${prefix}#`)) return `${prefix}/${val.slice(prefix.length)}`;
  return `${prefix}${val}`;
}

/**
 * Resolve authored root URLs and relative images against the generated Docs site.
 *
 * @param markdown - Markdown body containing image references.
 * @param srcPath - Path of the leaf relative to the Docs root.
 * @param base - URL base path of the generated site.
 *
 * @returns Markdown with local image references rewritten to published asset URLs.
 */
// @terra-test-source docs.site.local-markdown.rewrite-images
export function siteImageUrls(markdown: string, srcPath: string, base = '/'): string {
  let fence: { character: string; length: number } | null = null;
  const srcUrl = new URL(srcPath.replace(HygieneRegex.REGEX_DOCS_REGEX_2(), ''), 'https://docs.local/');
  return markdown
    .split('\n')
    .map(
      // @terra-test-source docs.site.local-markdown.rewrite-images.line
      (line) => {
        const marker = HygieneRegex.FENCE_START_REGEX().exec(line)?.[1];
        if (marker) {
          if (!fence) fence = { character: marker[0]!, length: marker.length };
          else if (marker[0] === fence.character && marker.length >= fence.length) fence = null;
          return line;
        }
        if (fence) return line;
        // The generated MDX guide is rendered by Docs' Markdown viewer; normalize only its authoring marker.
        if (srcPath.toLowerCase().endsWith('.mdx') && line.trim() === '{/* prettier-ignore */}') return line.replace('{/* prettier-ignore */}', '<!-- prettier-ignore -->');

        // @terra-test-source docs.site.local-markdown.rewrite-images.reference
        const rewrite = (match: string, opener: string, tgt: string, closer: string) => {
          if (/^(?:[a-z][a-z\d+.-]*:|\/\/|\/|#)/i.test(tgt)) return match;
          return `${opener}${base}_docs/assets/${new URL(tgt, srcUrl).pathname.slice(1)}${closer}`;
        };
        if (base !== '/') {
          line = line.replace(
            /(`+)(.*?)\1(?!`)|(\[[^\]]*\]\()(\/(?!\/)[^\s)]*)([^)]*\))|(\b(?:href|src)=["'])(\/(?!\/)[^"']*)(["'])/g,
            // @terra-test-source docs.site.local-markdown.root-url-replace
            (match, code, _body, opener, tgt, closer, attr, attrTgt, quote) => {
              if (code) return match;
              if (attr) return `${attr}${prefixRootUrl(attrTgt, base)}${quote}`;
              return `${opener}${prefixRootUrl(tgt, base)}${closer}`;
            },
          );
        }
        if (/<img\b/i.test(line)) return line.replace(/(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi, rewrite);
        if (/^\s*\|/.test(line)) {
          const cells = line.split('|');
          const uiCell = cells.length - 2;
          if (uiCell >= 0) cells[uiCell] = cells[uiCell]!.replace(/(!\[[^\]]*\]\()([^\s)]+)([^)]*\))/g, rewrite);
          return cells.join('|');
        }
        return line.replace(/^(\s*!\[[^\]]*\]\()([^\s)]+)([^)]*\))/, rewrite);
      },
    )
    .join('\n');
}

/**
 * Trigger the browser's native file download for an edited Markdown leaf.
 *
 * @param filename - Name offered to the browser for the download.
 * @param src - Complete Markdown source to download.
 */
// @terra-test-source docs.site.local-markdown.download
export function downloadMdFile(filename: string, src: string): void {
  const url = URL.createObjectURL(new Blob([src], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(
    // @terra-test-source docs.site.local-markdown.download.revoke
    () => URL.revokeObjectURL(url),
    0,
  );
}
