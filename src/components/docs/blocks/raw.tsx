/**
 * src/components/docs/blocks/raw.tsx
 * Raw Markdown block renderer.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { ErrorBoundary } from '@terra-symposium/boundaries/react';
import { CodeBlock } from './code.js';

// TYPES
import type { DocsBlock } from '../../../lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Keeps unrecognized Markdown visible verbatim while turning horizontal-rule syntax into a divider.
 *
 * @param block Raw Markdown string rendered as a horizontal rule or a source-preserving code block.
 *
 * @return A divider for Markdown rules, otherwise a source-preserving Markdown code block.
 */
export function Raw({ block }: { block: DocsBlock<'raw'> }): JSX.Element {
  const md = block.markdown ?? '';
  return (
    <ErrorBoundary name="Raw">
      {/^(?:\*(?:[\t ]*\*){2,}|-(?:[\t ]*-){2,}|_(?:[\t ]*_){2,})[\t ]*$/.test(
        md.replace(/\r\n?/g, '\n').trim(),
      ) ? (
        <hr
          className="my-16 h-px w-full border-0 bg-primary-6 print:hidden"
          data-docs-raw-divider
        />
      ) : (
        <CodeBlock docsSource code={md} language="mdx" tone="view" />
      )}
    </ErrorBoundary>
  );
}

Object.assign(Raw, { displayName: 'DocsRawMarkup' });
