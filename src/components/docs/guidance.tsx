/**
 * src/components/docs/guidance.tsx
 * Renders source-backed usage guidance and paired block examples.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { prefixRootUrl, siteImageUrls } from '../../lib/docs/local-markdown.js';

// COMPONENTS
import { DocsMd } from './view.js';
import { DocsRichBlock } from './blocks/index.js';
import Nodes from './blocks/nodes/Nodes.js';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardHeading,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@terra-symposium/styling/ui';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';

// TYPES
import type { JSX } from 'react';
import type { RichBlock } from '../../lib/types.js';

const examplePanelClassName = 'docs-block-stack mt-0 rounded-b-sm border border-t-0 border-primary-6 p-4';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

// hygiene-ignore single-use -- This exported shape documents the generated component input contract.
/**
 * Render-ready guidance generated from a Docs block's source TSDoc.
 */
export type BlockGuidanceEntry = {
  /**
   * Exported symbol whose TSDoc provides this block's source material.
   */
  symbol: string;
  /**
   * Reader need that signals when this block is useful.
   */
  useWhen: string;
  /**
   * Positive authoring practices and recommendations, combined from do and tip tags.
   */
  dos: string[];
  /**
   * Requirements and limits for using this block.
   */
  constraints: string[];
  /**
   * Misuses to avoid.
   */
  donts: string[];
  /**
   * Ordered steps for inserting or authoring the block in its supported workflow.
   */
  insertionSteps: string[];
  /**
   * Fenced MDX source paired with the rendered example.
   */
  code: string;
  /**
   * Markdown content paired with the rendered example, including any needed lead-in.
   */
  renderedExample: string;
  /**
   * Renderer used when the example needs a host or rich-block component.
   */
  renderKind: 'markdown' | 'nodes' | 'embed' | 'quiz' | 'tsdocs' | 'custom';
  /**
   * Restored editor screenshots that illustrate insertion controls or formatting.
   */
  editorImages: { src: string; alt: string }[];
};

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// @terra-test-source docs.block-guidance.render
/**
 * Shows one block's reader purpose, render/source example, and three expandable guidance areas.
 *
 * @param base - Native deployment prefix for generated links and assets.
 * @param entry Generated fields for one block, sourced from its implementation TSDoc.
 *
 * @returns The reader purpose, example tabs, and Do, Do not, and insertion accordions.
 *
 * @docsId guidance
 * @docsPageSlug guidance
 * @docsUseWhen A page needs concise purpose, source, rendered example, and authoring rules in one reference.
 * @docsConstraint Keep guidance beside the source implementation.
 * @docsConstraint Preserve both rendered output and authored syntax.
 * @docsDo Explain the intended use before showing code.
 * @docsDo Keep implementation parameters discoverable.
 * @docsDont Do not duplicate generated source guidance in Markdown pages.
 * @docsTip Treat missing source tags as a generation error.
 * @docsInsertionStep Add guidance tags beside the exported renderer or parser.
 * @docsInsertionStep Add the page slug to the source TSDoc.
 * @docsInsertionStep Regenerate and inspect the reference page.
 * @docsSyntax
 * ```mdx
 * <BlockReference block="nodes" />
 * ```
 * @docsRenderedExample
 * The page is built from the block's source TSDoc and generated demo data.
 */
export function BlockGuidance({ entry, base = '/' }: { entry: BlockGuidanceEntry; base?: string }): JSX.Element {
  // hygiene-ignore single-use -- Keep the three guidance groups named and ordered before rendering their accordion items.
  const guidance = [
    { id: 'do', title: '✅ Do', items: entry.dos },
    { id: 'constraints', title: '📌 Constraints', items: entry.constraints },
    { id: 'dont', title: '🚫 Do not', items: entry.donts },
    { id: 'insertion', title: '🖱️ Insertion steps', items: entry.insertionSteps },
  ];

  return (
    <div className="block-guidance">
      {/* DESCRIPTION */}
      <p>{entry.useWhen}</p>

      {/* RENDER */}
      {/* Keep the paired visual and authored forms above the expandable authoring guidance. */}
      <section className="my-3">
        <Tabs defaultValue="rendered">
          <TabsList variant="line" className={DOCS_LAYOUT_CLASSES.documentationTabs}>
            <TabsTrigger value="rendered" variant="primary-underline" selection="line">
              🖥️ Rendered
            </TabsTrigger>
            <TabsTrigger value="code" variant="primary-underline" selection="line">
              💻 Code (MDX)
            </TabsTrigger>
          </TabsList>
          <TabsContent value="rendered" className={examplePanelClassName}>
            // @terra-test-source docs.block-guidance.render-custom
            {entry.renderKind === 'custom' ? (
              <Card variant="primary-outline" size="sm" className="max-w-lg">
                <CardHeader>
                  <Badge variant="success-default" size="sm">
                    Ready
                  </Badge>
                  <CardHeading as="h3">Build status</CardHeading>
                </CardHeader>
                <CardContent>
                  <CardDescription>
                    <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
                  </CardDescription>
                </CardContent>
              </Card>
            ) : /* @terra-test-source docs.block-guidance.render-nodes */ entry.renderKind === 'nodes' ? (
              <>
                <Nodes
                  direction="LR"
                  height={180}
                  nodes={[
                    {
                      id: 'source',
                      type: 'origin',
                      position: { x: 0, y: 0 },
                      data: { title: 'Docs receives edit' },
                    },
                    {
                      id: 'host',
                      type: 'terminator',
                      position: { x: 0, y: 0 },
                      data: { title: 'Host saves value' },
                    },
                  ]}
                  edges={[{ id: 'save', source: 'source', target: 'host' }]}
                />
                <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
              </>
            ) : /* @terra-test-source docs.block-guidance.render-embed */ entry.renderKind === 'embed' ? (
              <>
                <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
                <DocsRichBlock
                  block={
                    {
                      _type: 'embed',
                      src: prefixRootUrl('/0-consumer/1-authoring/0-tree/', base),
                      title: 'Tree',
                    } as RichBlock
                  }
                />
              </>
            ) : /* @terra-test-source docs.block-guidance.render-quiz */ entry.renderKind === 'quiz' ? (
              <>
                <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
                <DocsRichBlock block={{ _type: 'quiz' } as RichBlock} />
              </>
            ) : /* @terra-test-source docs.block-guidance.render-tsdocs */ entry.renderKind === 'tsdocs' ? (
              <>
                <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
                <DocsRichBlock block={{ _type: 'tsDocs', scope: '@terra-symposium/docs' } as RichBlock} />
              </>
            ) : (
              <DocsMd markdown={siteImageUrls(entry.renderedExample, 'index.md', base)} />
            )}
          </TabsContent>
          <TabsContent value="code" className={examplePanelClassName}>
            <DocsMd markdown={entry.code} />
          </TabsContent>
        </Tabs>
      </section>

      {/* MERGED GUIDANCE */}
      <Accordion type="multiple" variant="sm" className="my-3">
        {guidance.map(
          // @terra-test-source docs.block-guidance.groups
          ({ id, title, items }) => (
            <AccordionItem key={id} value={id} className="docs-accordion-item">
              <AccordionTrigger>{title}</AccordionTrigger>
              <AccordionContent className="docs-block-stack">
                {id === 'insertion' ? (
                  <ol className="my-0 pl-5">
                    {items.map(
                      // @terra-test-source docs.block-guidance.guidance-items
                      (item) => (
                        <li key={item}>{item}</li>
                      ),
                    )}
                  </ol>
                ) : (
                  <ul className="my-0 pl-5">
                    {items.map(
                      // @terra-test-source docs.block-guidance.generic-items
                      (item) => (
                        <li key={item}>{item}</li>
                      ),
                    )}
                  </ul>
                )}
                {id === 'insertion' && entry.editorImages.length > 0 && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {entry.editorImages.map(
                      // @terra-test-source docs.block-guidance.editor-images
                      (img) => (
                        <img key={img.src} src={prefixRootUrl(img.src, base)} alt={img.alt} />
                      ),
                    )}
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          ),
        )}
      </Accordion>
    </div>
  );
}
