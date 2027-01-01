/**
 * src/site/src/components/BlockReference.tsx
 * Source-generated reference page for a Docs block slug.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import blockApi from '../../../../dist/cache/blocks-api.json';
import { siteImageUrls } from '../../../lib/docs/local-markdown.js';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';
import * as React from 'react';
import { DocsRichBlock } from '../../../../dist/lib/components/docs/blocks/index.js';
import { DocsMd } from '../../../../dist/lib/components/docs/view.js';
import {
  Alert,
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
  FormSelect,
  Label,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@terra-symposium/styling/ui';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../../dist/lib/lib/docs/layout-classes.js';

// TYPES
import type { RichBlock } from '../../../../src/lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders generated TSDoc, source examples, parameters, and the live demo for a block slug.
 *
 * @param block Generated reference key.
 *
 * @return The authored reference page with its interactive demo.
 */
export function BlockReference({ block }: { block: keyof typeof blockApi }): JSX.Element {
  const reference = blockApi[block];
  const base = import.meta.env.BASE_URL;
  const [direction, setDirection] = React.useState('LR');
  const [height, setHeight] = React.useState(220);
  const demo = 'demo' in reference && reference.demo && typeof reference.demo === 'object' ? { ...reference.demo, direction, height } : undefined;
  const srcCode = reference.code.replace(HygieneRegex.REGEX_MDX_N_REGEX(), '').replace(HygieneRegex.REGEX_N_REGEX(), '');
  const sections = {
    guidance: [
      '## Authoring guidance',
      '',
      '### 🚧 Constraints',
      '',
      ...reference.constraints.map((i) => `- ${i}`),
      '',
      '### ✅ Recommended',
      '',
      ...reference.dos.map((i) => `- ${i}`),
      '',
      '### 🚫 Avoid',
      '',
      ...reference.donts.map((i) => `- ${i}`),
      '',
      '### Insertion',
      '',
      ...reference.insertionSteps.map((t, i) => `${i + 1}. ${t}`),
    ].join('\n'),
    parameters: reference.parameters.length
      ? [
          '### Parameters',
          '',
          '| Name | Type | Description |',
          '| --- | --- | --- |',
          ...reference.parameters.map((p) => `| \`${p.name}\` | \`${p.type}\` | ${p.description || 'See the source signature.'} |`),
        ].join('\n')
      : '### Parameters\n\nThis source entry has no documented function parameters.',
    implementation: [
      '## Implementation',
      '',
      `\`${reference.symbol}\` handles this block in the Docs rendering flow.`,
      '',
      `Implementation: \`${reference.source}\``,
      '',
      'See the [Blocks overview](/1-developer/1-components/3-blocks/) and the [authoring guide](/0-consumer/1-authoring/2-blocks/).',
    ].join('\n'),
  };

  return (
    <div data-docs-view-root="true">
      <DocsMd markdown={`## Purpose\n\n${reference.useWhen}\n\n${reference.summary}\n\n## Demo`} />

      <div className="not-prose my-4" data-docs-block-demo={block}>
        {demo ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label htmlFor="block-demo-direction">Direction</Label>
                <FormSelect
                  id="block-demo-direction"
                  value={direction}
                  onValueChange={setDirection}
                  options={[
                    { value: 'LR', label: 'Left to right' },
                    { value: 'TB', label: 'Top to bottom' },
                  ]}
                />
              </div>
              <div className="grid gap-1">
                <Label id="block-demo-height">Canvas height: {height}px</Label>
                <Slider
                  aria-label="Canvas height"
                  aria-labelledby="block-demo-height"
                  min={180}
                  max={360}
                  step={20}
                  value={[height]}
                  onValueChange={([val]) => {
                    if (val !== undefined) setHeight(val);
                  }}
                />
              </div>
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
              <DocsMd markdown={siteImageUrls(reference.renderedExample, 'index.md', base)} />
            </div>
          </Alert>
        )}
      </div>

      <DocsMd markdown={sections.guidance} />
      <DocsMd markdown={`## API\n\n${sections.parameters}`} />

      <DocsMd markdown="## Examples" />

      <div className="not-prose my-3">
        <Tabs defaultValue="mdx">
          <TabsList variant="line" className={DOCS_LAYOUT_CLASSES.documentationTabs}>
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
                  <CodeBlockCopyButton value={srcCode} />
                </CodeBlockActions>
              </CodeBlockHeader>
              <CodeBlockContent lineNumbers>{srcCode}</CodeBlockContent>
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

      <DocsMd markdown={siteImageUrls(sections.implementation, 'index.md', base)} />
    </div>
  );
}
