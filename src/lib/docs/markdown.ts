/**
 * src/lib/workspace/markdown.ts
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// COMPONENTS
import { DocsMd } from '../../components/MarkdownContent.js';

// TYPES
import type { DocsBlockOpts } from '../types.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Server-renders Markdown through the same React renderer used by live Docs pages.
 *
 * @param markdown - Markdown source whose blocks should use the shared Docs renderer.
 * @param options - Optional block renderers and display options for those components.
 *
 * @return Static HTML produced by the same React tree used by live Docs pages.
 */
export function renderMd(markdown: string, options: DocsBlockOpts = {}): string {
  return renderToStaticMarkup(createElement(DocsMd, { markdown, options }));
}
