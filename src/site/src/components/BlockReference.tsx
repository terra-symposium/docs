/**
 * src/site/src/components/BlockReference.tsx
 * Source-generated reference page for a Docs block slug.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import blockApi from '../../../../dist/cache/blocks-api.json';

// COMPONENTS
import * as React from 'react';
import { DocsRichBlock } from '../../../../dist/lib/components/docs/blocks/index.js';
import { DocsMd } from '../../../../dist/lib/components/docs/view.js';
import { Alert, CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle, Tabs, TabsContent, TabsList, TabsTrigger } from '@terra-symposium/styling/ui';

// TYPES
import type { RichBlock } from '../../../../src/lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

type BlockSlug = keyof typeof blockApi;
type BlockReferenceEntry = (typeof blockApi)[BlockSlug];

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/** Renders generated TSDoc, source examples, parameters, and the live demo for a block slug. */
export function BlockReference({ block }: { block: BlockSlug }): JSX.Element {
  const reference = blockApi[block] as BlockReferenceEntry;
  const [direction, setDirection] = React.useState('LR');
  const [height, setHeight] = React.useState(220);
  const demo = reference.demo && typeof reference.demo === 'object' ? { ...reference.demo, direction, height } : undefined;
  const sourceCode = reference.code.replace(/^```mdx\n/, '').replace(/\n```$/, '');
  const guidanceMarkdown = [
    '## Authoring guidance',
    '',
    '### 🚧 Constraints',
    '',
    ...reference.constraints.map((item) => `- ${item}`),
    '',
    '### ✅ Recommended',
    '',
    ...reference.dos.map((item) => `- ${item}`),
    '',
    '### 🚫 Avoid',
    '',
    ...reference.donts.map((item) => `- ${item}`),
    '',
    '### Insertion',
    '',
    ...reference.insertionSteps.map((item, index) => `${index + 1}. ${item}`),
  ].join('\n');
  const parameterMarkdown = reference.parameters.length
    ? [
        '### Parameters',
        '',
        '| Name | Type | Description |',
        '| --- | --- | --- |',
        ...reference.parameters.map((parameter) => `| \`${parameter.name}\` | \`${parameter.type}\` | ${parameter.description || 'See the source signature.'} |`),
      ].join('\n')
    : '### Parameters\n\nThis source entry has no documented function parameters.';
  const implementationMarkdown = [
    '## Implementation',
    '',
    `\`${reference.symbol}\` handles this block in the Docs rendering flow.`,
    '',
    `Implementation: \`${reference.source}\``,
    '',
    'See the [Blocks overview](/1-developer/1-components/3-blocks/) and the [authoring guide](/0-consumer/1-authoring/2-blocks/).',
  ].join('\n');

  return (
    <div data-docs-view-root="true">
      <DocsMd markdown={`## Purpose\n\n${reference.useWhen}\n\n${reference.summary}\n\n## Demo`} />

      <div className="not-prose my-4" data-docs-block-demo={block}>
        {demo ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                Direction
                <select value={direction} onChange={(event) => setDirection(event.target.value)} className="rounded border border-primary-6 bg-background px-2 py-1">
                  <option value="LR">Left to right</option>
                  <option value="TB">Top to bottom</option>
                </select>
              </label>
              <label className="grid gap-1">
                Canvas height: {height}px
                <input aria-label="Canvas height" type="range" min="180" max="360" step="20" value={height} onChange={(event) => setHeight(Number(event.target.value))} />
              </label>
            </div>
            <Alert variant="primary-tonal" role="note">
              <p className="mb-1 font-medium leading-none tracking-tight">Rendered example</p>
              <div className="prose docs-block-stack">
                <DocsRichBlock block={demo as unknown as RichBlock} />
              </div>
            </Alert>
          </>
        ) : (
          <Alert variant="primary-tonal" role="note">
            <p className="mb-1 font-medium leading-none tracking-tight">Rendered example</p>
            <div className="prose docs-block-stack">
              <DocsMd markdown={reference.renderedExample} />
            </div>
          </Alert>
        )}
      </div>

      <DocsMd markdown={guidanceMarkdown} />
      <DocsMd markdown={`## API\n\n${parameterMarkdown}`} />

      <DocsMd markdown="## Examples" />

      <div className="not-prose my-3">
        <Tabs defaultValue="mdx">
          <TabsList variant="line" className="mb-0 w-full justify-start gap-0 border-b border-primary-6">
            <TabsTrigger value="mdx" variant="primary-underline" selection="line">
              MDX
            </TabsTrigger>
            <TabsTrigger value="react" variant="primary-underline" selection="line">
              React call
            </TabsTrigger>
          </TabsList>
          <TabsContent value="mdx" className="mt-0">
            <h3>MDX</h3>
            <CodeBlock>
              <CodeBlockHeader>
                <CodeBlockTitle>MDX</CodeBlockTitle>
                <CodeBlockActions>
                  <CodeBlockCopyButton value={sourceCode} />
                </CodeBlockActions>
              </CodeBlockHeader>
              <CodeBlockContent lineNumbers>{sourceCode}</CodeBlockContent>
            </CodeBlock>
          </TabsContent>
          <TabsContent value="react" className="mt-0">
            <h3>React</h3>
            <CodeBlock>
              <CodeBlockHeader>
                <CodeBlockTitle>React · DocsMd</CodeBlockTitle>
                <CodeBlockActions>
                  <CodeBlockCopyButton value={reference.codeUsage} />
                </CodeBlockActions>
              </CodeBlockHeader>
              <CodeBlockContent lineNumbers>{reference.codeUsage}</CodeBlockContent>
            </CodeBlock>
          </TabsContent>
        </Tabs>
      </div>

      <DocsMd markdown={implementationMarkdown} />
    </div>
  );
}
