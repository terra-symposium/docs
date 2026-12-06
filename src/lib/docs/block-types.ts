/**
 * src/lib/docs/block-types.ts
 * Portable block configuration and heading validation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../regex.mjs';

// TYPES
import type { DocsBlockOpts, DocsEditorBlockType } from '../types.js';

export const DOCS_BLOCK_TYPES = [
  'accordion',
  'tabs',
  'table',
  'callout',
  'code',
  'docImage',
  'embed',
  'math',
  'nodes',
  'quiz',
  'raw',
  'tsDocs',
] as const;
/**
 * Reports Markdown or HTML headings deeper than H3, outside code and comments.
 *
 * @param markdown - Markdown source to inspect.
 *
 * @return One-based line numbers containing headings deeper than H3.
 */
// @terra-test-source docs.authoring.block-types.heading-depth
export function mdHeadingDepthIssues(markdown: string): number[] {
  const issues: number[] = [];
  // hygiene-ignore single-use -- Keep src as the conventional source field name in the block type contract.
  const src = markdown.replace(
    /<!--[\s\S]*?-->/g,
    // @terra-test-source docs.authoring.block-types.heading-depth.comment-callback
    (comment) => comment.replace(/[^\n]/g, ''),
  );
  let fence: { character: string; length: number } | undefined;
  src.split(/\r?\n/).forEach(
    // @terra-test-source docs.authoring.block-types.heading-depth.line-callback
    (line, i) => {
      const fenceMatch = line.match(HygieneRegex.FENCE_START_REGEX());
      if (fenceMatch) {
        const marker = fenceMatch[1]!;
        const character = marker[0]!;
        if (fence) {
          if (fence.character === character && marker.length >= fence.length) fence = undefined;
        } else fence = { character, length: marker.length };
        return;
      }
      if (fence) return;
      const prose = line.replace(/(`+)(.*?)\1/g, '');
      if (/^\s*#{4,6}\s+/.test(prose) || /<\/?h[4-6]\b[^>]*>/i.test(prose)) issues.push(i + 1);
    },
  );
  return issues;
}
/**
 * Returns enabled editor block types while excluding Markdown-only tabs and accordions.
 *
 * @param opts Per-block switches supplied by the embedding host.
 *
 * @returns Enabled structured block types in their canonical registration order.
 */
// @terra-test-source docs.authoring.block-types.enabled-editor-blocks
export function enabledDocsBlocks(opts: DocsBlockOpts = {}): DocsEditorBlockType[] {
  // Groups are parsed Markdown syntax, not structured editor blocks.
  return DOCS_BLOCK_TYPES.filter(
    // @terra-test-source docs.authoring.block-types.enabled-editor-blocks.filter-callback
    (t) => t !== 'accordion' && t !== 'tabs' && opts[t] !== false,
  ) as DocsEditorBlockType[];
}
