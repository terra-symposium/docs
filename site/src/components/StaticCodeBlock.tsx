/**
 * site/src/components/StaticCodeBlock.tsx
 * Shared read-only code block for published Markdown.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { CodeBlock, CodeBlockContent, CodeBlockCopyButton, CodeBlockFooter, CodeBlockHeader, CodeBlockTitle } from '@terra-symposium/styling/ui';

// TYPES
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a read-only Markdown code fence with the shared Styling controls.
 *
 * @param code - Plain source text from the highlighted code fence.
 * @param language - Language identifier displayed in the header.
 *
 * @return A primary-tonal read-only code block.
 */
export function StaticCodeBlock({ code, language }: { code: string; language: string }): JSX.Element {
  const lines = code.split('\n').length;

  return (
    <CodeBlock variant="primary-tonal" data-docs-code-enhanced="true">
      <CodeBlockHeader>
        <CodeBlockTitle>{language}</CodeBlockTitle>
        <CodeBlockCopyButton value={code} />
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers>{code}</CodeBlockContent>
      <CodeBlockFooter>
        Read only · {lines} {lines === 1 ? 'line' : 'lines'}
      </CodeBlockFooter>
    </CodeBlock>
  );
}
