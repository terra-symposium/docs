/**
 * src/components/docs/blocks/callout.tsx
 * Docs callout block implementation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEditor } from '@portabletext/editor';
import { hueStyle } from '@terra-symposium/styling';

// COMPONENTS
import { Chemistry as ExampleIcon, ErrorFilled as ErrorIcon, Idea as TipIcon, Information as NoteIcon, WarningAlt as WarningIcon } from '@carbon/icons-react';
import { Alert, Input } from '@terra-symposium/styling/ui';
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { Editor } from './shared.js';
import React from 'react';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../lib/docs/layout-classes.js';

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

// @terra-test-source docs.authoring.callout.icon
/**
 * Returns the Carbon icon used in the shared Alert icon slot for a callout kind.
 *
 * @param kind - Authored callout kind.
 *
 * @return Decorative Carbon icon for the callout kind.
 */
export function CalloutIcon({ kind }: { kind: string }): JSX.Element {
  return React.createElement(
    kind === 'tip' ? TipIcon : kind === 'example' ? ExampleIcon : kind === 'caution' || kind === 'warning' ? WarningIcon : kind === 'danger' || kind === 'error' ? ErrorIcon : NoteIcon,
    { 'aria-hidden': true, className: 'size-4' },
  );
}

// @terra-test-source docs.authoring.callout.hue
/**
 * Selects the generated colour-family hue for an authored callout kind.
 *
 * @param kind - Authored callout kind.
 *
 * @return Hue in degrees, or `null` for a neutral grayscale callout.
 */
export function calloutHue(kind: string): number | null {
  if (kind === 'tip') return 220;
  if (kind === 'example') return 145;
  if (kind === 'caution' || kind === 'warning') return 55;
  if (kind === 'danger' || kind === 'error') return 350;
  return null;
}

// @terra-test-source docs.authoring.callout.hue-style
/**
 * Maps each callout to a hue-generated tonal surface. The Alert treatment stays
 * primary-tonal; the authored kind selects its hue rather than a Tailwind color.
 *
 * @param kind - Authored callout kind.
 *
 * @return Generated light and dark palette variables for this callout.
 */
export function calloutHueStyle(kind: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(hueStyle(calloutHue(kind)))
      .filter(
        // @terra-test-source docs.authoring.callout.hue-style.filter
        ([name]) => name.startsWith('--primaryLight') || name.startsWith('--primaryDark'),
      )
      .map(
        // @terra-test-source docs.authoring.callout.hue-style.map
        ([name, val]) => [name.replace('--primary', '--calloutPrimary'), val],
      ),
  );
}

// @terra-test-source docs.authoring.callout.variant
/**
 * Uses the palette-driven tonal surface for every callout kind.
 *
 * @param kind - Authored callout kind; its colour is provided by calloutHueStyle.
 *
 * @return Shared hue-aware Alert treatment.
 */
export function calloutVariant(kind: string): 'primary-tonal' {
  void kind;
  return 'primary-tonal';
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

// @terra-test-source docs.authoring.callout.preview
/**
 * Renders a Docs callout and its nested rich-text body.
 *
 * @param block Authored callout fields, including its title, kind, and nested Portable Text content.
 *
 * @return The rendered callout block.
 */
function Callout({ block }: { block: CalloutBlock }): JSX.Element {
  const kind = typeof block.kind === 'string' ? block.kind : 'note';
  return (
    <ErrBoundary name="CalloutBlock">
      <Alert
        className={DOCS_LAYOUT_CLASSES.calloutSurface}
        data-callout-hue={calloutHue(kind) ?? 'neutral'}
        data-docs-aside={kind}
        role="note"
        style={calloutHueStyle(kind)}
        variant={calloutVariant(kind)}
      >
        <CalloutIcon kind={kind} />
        <strong data-docs-callout-title="">{typeof block.title === 'string' ? block.title : kind === 'note' ? 'Note' : kind}</strong>
        <div className={DOCS_LAYOUT_CLASSES.flowingCopy}>
          <Editor content={(block.content ?? []) as unknown as Content} docsAttachments={[]} nested readOnly />
        </div>
      </Alert>
    </ErrBoundary>
  );
}

// @terra-test-source docs.authoring.callout.edit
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
function CalloutEditor({ attributes: attrs, children, node, path }: PortableTextBlockEditorProps<CalloutBlock>): JSX.Element {
  const editor = useEditor();
  const block = node;
  const kind = typeof block.kind === 'string' ? block.kind : 'note';
  return (
    <ErrBoundary name="CalloutEditor">
      <Alert
        {...attrs}
        contentEditable={false}
        className={DOCS_LAYOUT_CLASSES.calloutSurface}
        data-block="callout"
        data-callout-hue={calloutHue(kind) ?? 'neutral'}
        data-docs-aside={kind}
        role="note"
        style={calloutHueStyle(kind)}
        variant={calloutVariant(kind)}
      >
        <CalloutIcon kind={kind} />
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
      </Alert>
    </ErrBoundary>
  );
}

// @terra-test-source docs.authoring.callout.renderer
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
 * @docsPageSlug callouts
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
export function renderCallout({ attributes: attrs, children, node, path, readOnly }: PortableTextBlockRendererProps<CalloutBlock>): React.JSX.Element {
  return readOnly ? <Callout block={node} /> : <CalloutEditor attributes={attrs} children={children} node={node} path={path} />;
}

Object.assign(Callout, { displayName: 'DocsCalloutPreview' });
Object.assign(CalloutEditor, { displayName: 'DocsCalloutEditor' });
Object.assign(renderCallout, { displayName: 'DocsCalloutRenderer' });
