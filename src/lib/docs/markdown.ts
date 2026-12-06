/**
 * src/lib/docs/markdown.ts
 * Renders Portable Text values into safe Markdown output.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// COMPONENTS
import { DocsMd } from '../../components/docs/view.js';

// TYPES
import type { DocsBlockOpts } from '../types.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Server-renders Markdown through the same React renderer used by live Docs pages.
 *
 * @param markdown - Markdown source whose blocks should use the shared Docs renderer.
 * @param opts - Optional block renderers and display options for those components.
 *
 * @return Static HTML produced by the same React tree used by live Docs pages.
 */
// @terra-test-source docs.authoring.markdown.render
export function renderMd(markdown: string, opts: DocsBlockOpts = {}): string {
  return renderToStaticMarkup(createElement(DocsMd, { markdown, options: opts }));
}
