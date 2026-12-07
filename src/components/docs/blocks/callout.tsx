/**
 * src/components/docs/blocks/callout.tsx
 * Docs callout block implementation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEditor } from '@portabletext/editor';

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { Input } from '@terra-symposium/styling/ui';
import React from 'react';
import { Editor } from './shared.js';

// TYPES
import type { Content, DocsBlock, PortableTextBlockEditorProps, PortableTextBlockRendererProps } from '../../../lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Sanity Portable Text callout data consumed by the docs editor and renderer.
 */
type CalloutBlock = DocsBlock<'callout'>;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a Docs callout and its nested rich-text body.
 *
 * @param block Authored callout fields, including its title, kind, and nested Portable Text content.
 *
 * @return The rendered callout block.
 */
// @terra-test-source docs.authoring.callout.preview
function Callout({ block }: { block: CalloutBlock }): JSX.Element {
  const kind = typeof block.kind === 'string' ? block.kind : 'note';
  return (
    <ErrBoundary name="CalloutBlock">
      <aside className="block [&>:first-child]:!mt-0 [&>:last-child]:!mb-0" data-docs-aside={kind}>
        <h4 className="title">{typeof block.title === 'string' ? block.title : kind === 'note' ? 'Note' : kind}</h4>
        <Editor content={(block.content ?? []) as unknown as Content} docsAttachments={[]} nested readOnly />
      </aside>
    </ErrBoundary>
  );
}

/**
 * Renders editable Docs callout controls and nested content.
 *
 * @param attrs DOM attributes supplied by the Portable Text editor.
 * @param children Nested editor content rendered after the editable callout fields.
 * @param node Callout block whose title and nested content are being edited.
 * @param path Portable Text path targeted by the title and content updates.
 *
 * @return The editable callout and nested rich-text surface.
 */
// @terra-test-source docs.authoring.callout.edit
function CalloutEditor({ attributes: attrs, children, node, path }: PortableTextBlockEditorProps<CalloutBlock>): JSX.Element {
  const editor = useEditor();
  const block = node;
  const kind = typeof block.kind === 'string' ? block.kind : 'note';
  return (
    <ErrBoundary name="CalloutEditor">
      <aside {...attrs} contentEditable={false} className="block rounded-md border border-primary-5 p-4" data-block="callout" data-docs-aside={kind}>
        <Input
          aria-label="Callout title"
          className="mb-3 border-0 bg-transparent px-0 text-lg font-bold shadow-none"
          value={typeof block.title === 'string' ? block.title : kind === 'note' ? 'Note' : kind}
          onChange={
            // @terra-test-source docs.authoring.callout.edit-title
            (e) =>
              editor.send({
                type: 'block.set',
                at: path,
                props: { title: e.currentTarget.value },
              })
          }
        />
        <Editor
          content={(block.content ?? []) as unknown as Content}
          docsAttachments={[]}
          nested
          onChange={
            // @terra-test-source docs.authoring.callout.edit-content
            (c) =>
              editor.send({
                type: 'block.set',
                at: path,
                props: { content: c as Content, markdown: '' },
              })
          }
        />
        {children}
      </aside>
    </ErrBoundary>
  );
}

/**
 * Adapts Portable Text's block-object contract to the callout renderer.
 *
 * @param attrs DOM attributes supplied by the Portable Text renderer.
 * @param children Nested editor content associated with the callout block.
 * @param node Callout data containing its kind, title, and body.
 * @param path Portable Text path used by the editable renderer.
 * @param readOnly Selects the static callout view when editing is disabled.
 *
 * @return The callout renderer in editable or read-only mode.
 *
 * @docsId asides
 * @docsUseWhen Add one bounded note, tip, warning, or example that changes how nearby content should be read.
 * @docsConstraint Use one aside for one bounded point.
 * @docsConstraint Keep the main explanation and required steps in the reading path.
 * @docsConstraint A callout is not a way to make the page look shorter.
 * @docsDo Give each aside a specific title.
 * @docsDo Choose the [aside kind](#asides) that fits the content.
 * @docsDo Keep nested lists, tables, and code inside their aside.
 * @docsDo Group callouts of one purpose in titled accordion items.
 * @docsDont Do not hide a required step in a callout.
 * @docsDont Do not use danger for ordinary facts.
 * @docsDont Do not put vague warnings at the end of a page.
 * @docsDont Do not label routine facts as warnings.
 * @docsTip Place the aside beside the decision it affects.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-callout.png | Docs Insert content menu with Callout highlighted
 * @docsInsertionStep Place the cursor beside prose; choose + Insert content → Callout.
 * @docsInsertionStep Choose a kind, add a title, and write one point.
 * @docsInsertionStep Preview beside the affected decision.
 * @docsSyntax
 * ```mdx
 * :::warning[Save outside the editor]
 *
 * `onChange` reports the updated value. Persist it in the host.
 *
 * :::
 * ```
 * @docsRenderedExample
 * :::warning[Save outside the editor]
 *
 * `onChange` reports the updated value. Persist it in the host.
 *
 * :::
 */
// @terra-test-source docs.authoring.callout.renderer
export function renderCallout({ attributes: attrs, children, node, path, readOnly }: PortableTextBlockRendererProps<CalloutBlock>): React.JSX.Element {
  return readOnly ? <Callout block={node} /> : <CalloutEditor attributes={attrs} children={children} node={node} path={path} />;
}

Object.assign(Callout, { displayName: 'DocsCalloutPreview' });
Object.assign(CalloutEditor, { displayName: 'DocsCalloutEditor' });
Object.assign(renderCallout, { displayName: 'DocsCalloutRenderer' });
