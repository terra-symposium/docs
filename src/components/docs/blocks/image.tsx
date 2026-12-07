/**
 * src/components/docs/blocks/image.tsx
 * Docs image blocks and shared image rendering helpers.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useEditor } from '@portabletext/editor';

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { AlertError, Button, Empty, Input, Label } from '@terra-symposium/styling/ui';
import { Image, TrashCan } from '@carbon/icons-react';

// TYPES
import type {
  DocsBlock,
  PortableTextBlockEditorProps,
  PortableTextBlockRendererProps,
} from '../../../lib/types.js';
import type { JSX } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Sanity Portable Text image fields authored in documentation content.
 */
type DocsImgBlock = DocsBlock<'docImage'>;


/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a shared read-only image from Docs or Portable Text data.
 *
 * @param val Image data with URL, alternate text, dimensions, and an optional caption.
 * @param resSrc Optional host resolver for attachment-backed image URLs.
 * @param appearance Selects plain inline presentation or a framed gallery style.
 *
 * @returns The image figure, or `null` when its source cannot be resolved.
 */
export function DocsImage({
  value: val,
  resolveSrc: resSrc,
  appearance = 'plain',
}: {
  value: unknown;
  resolveSrc?: (val: unknown) => string | undefined;
  appearance?: 'plain' | 'framed';
}): JSX.Element | null {
  const img = val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
  const src =
    resSrc?.(val) ||
    (typeof img.url === 'string' ? img.url : typeof img.src === 'string' ? img.src : undefined);
  if (!src) return null;
  // hygiene-ignore single-use -- Keep the normalized alt text named to distinguish fallback text from authored metadata.
  const alt =
    typeof img.altText === 'string' ? img.altText : typeof img.alt === 'string' ? img.alt : 'Image';
  const width =
    typeof img.width === 'number' || typeof img.width === 'string' ? img.width : undefined;
  const height =
    typeof img.height === 'number' || typeof img.height === 'string' ? img.height : undefined;
  return (
    <figure className={appearance === 'framed' ? 'my-4' : undefined}>
      <img
        src={src}
        alt={alt}
        className={
          appearance === 'framed'
            ? 'rounded-lg border border-primary-6 bg-white p-8 shadow-md'
            : 'max-w-full'
        }
        {...(width === undefined ? {} : { width })}
        {...(height === undefined ? {} : { height })}
      />
      {img.caption != null && (
        <figcaption
          className={
            appearance === 'framed' ? 'mt-2 text-center text-sm text-primary-10' : undefined
          }
        >
          {String(img.caption)}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * Adapts the shared image component to Portable Text's image renderer contract.
 *
 * @param resSrc Optional host resolver for attachment-backed image URLs.
 * @param appearance Selects plain inline presentation or a framed gallery style.
 *
 * @returns A Portable Text image component with the supplied image options.
 */
export function docsImageRenderer(
  resSrc?: (val: unknown) => string | undefined,
  appearance: 'plain' | 'framed' = 'plain',
) {
  return ({ value: val }: { value: unknown }) => (
    <DocsImage value={val} {...(resSrc ? { resolveSrc: resSrc } : {})} appearance={appearance} />
  );
}


const FIELD_LABEL = 'block text-sm font-medium text-primary-12';

/**
 * Renders a Docs image block from its authored block.
 *
 * @param block Authored image block containing its URL, dimensions, and alt text.
 *
 * @return The image with its authored alternate text.
 */
function Img({ block }: { block: DocsImgBlock }): JSX.Element {
  const url = typeof block.url === 'string' ? block.url : '';
  const width =
    typeof block.width === 'string' || typeof block.width === 'number' ? block.width : undefined;
  const height =
    typeof block.height === 'string' || typeof block.height === 'number' ? block.height : undefined;
  if (!url)
    return (
      <ErrBoundary name="Image">
        <AlertError title="Image unavailable" description="This image block has no URL." />
      </ErrBoundary>
    );
  return (
    <ErrBoundary name="Image">
      <img
        src={url}
        alt={typeof block.alt === 'string' ? block.alt : ''}
        className="max-w-full"
        {...(width === undefined ? {} : { width })}
        {...(height === undefined ? {} : { height })}
      />
    </ErrBoundary>
  );
}

/**
 * Chooses a read-only image preview or the editor-backed image controls.
 *
 * @param attrs Portable Text attributes applied to the editor wrapper.
 * @param children Nested Portable Text content retained inside the wrapper.
 * @param node Authored image block to display or edit.
 * @param path Editor path used when image metadata changes.
 * @param readOnly Whether the workspace displays or edits this block.
 *
 * @return The image renderer in editable or read-only mode.
 *
 * @docsId images
 * @docsUseWhen A visual explains a detail that prose or a diagram cannot show as clearly.
 * @docsConstraint Use images only for needed detail or spatial relationships.
 * @docsConstraint Give meaningful images specific alt text.
 * @docsConstraint Crop screenshots to the relevant detail and remove surrounding material.
 * @docsConstraint Repository image paths are relative to the leaf.
 * @docsConstraint Keep downloadable attachments in the leaf’s attachment view.
 * @docsDo Add specific alt text to meaningful images.
 * @docsDo Explain what to inspect before a standalone image.
 * @docsDo Keep rendered image captions hidden.
 * @docsDo Use empty alt text only for decorative images.
 * @docsDont Do not embed a full screenshot.
 * @docsDont Do not repeat nearby prose in an image.
 * @docsDont Use an image for wording or code readers must copy.
 * @docsTip Add an existing image as a Visual embed in the host editor.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-attachment.png | Docs Insert content menu with Add attachment highlighted
 * @docsInsertionStep Edit: choose Add attachment and select an image.
 * @docsInsertionStep Choose Visual embed and add specific alt text.
 * @docsInsertionStep Preview beside prose and confirm it loads.
 * @docsSyntax
 * ```mdx
 * This screenshot shows how headings and code appear in Docs:
 *
 * ![Docs page showing headings and a code example](/_docs/assets/0-consumer/1-authoring/2-blocks/_docs-authoring-ui.png "Rendered Docs page")
 * ```
 * @docsRenderedExample
 * This screenshot shows how headings and code appear in Docs:
 *
 * ![Docs page showing headings and a code example](/_docs/assets/0-consumer/1-authoring/2-blocks/_docs-authoring-ui.png "Rendered Docs page")
 */
export function renderImage({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<DocsImgBlock>): JSX.Element {
  return readOnly ? (
    <Img block={node} />
  ) : (
    <ImgEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

/**
 * Saves image metadata edits to the active Portable Text block.
 *
 * @param attrs Attributes applied to the editor wrapper.
 * @param children Nested Portable Text content retained below the image form.
 * @param n Current image block data.
 * @param path Path of the image block in the document.
 *
 * @return The editable image block controls.
 */
function ImgEditor({
  attributes: attrs,
  children,
  node: n,
  path,
}: PortableTextBlockEditorProps<DocsImgBlock>): JSX.Element {
  const editor = useEditor();
  const url = typeof n.url === 'string' ? n.url : '';
  const alt = typeof n.alt === 'string' ? n.alt : '';
  const title = typeof n.title === 'string' ? n.title : '';
  const width = typeof n.width === 'string' || typeof n.width === 'number' ? n.width : '';
  const height = typeof n.height === 'string' || typeof n.height === 'number' ? n.height : '';
  /**
   * Saves one image field to the Portable Text block at the current editor path.
   *
   * @param field - Image metadata field being edited.
   * @param val - New string value for the selected field.
   *
   * @returns No value; the editor action updates the active image block.
   */
  const update = (
    field:
      /**
       * Image metadata keys edited by the docs image form.
       */ 'alt' | 'height' | 'title' | 'url' | 'width',
    val: string,
  ): void => editor.send({ type: 'block.set', at: path, props: { [field]: val } });
  return (
    <ErrBoundary name="ImageBlock">
      <section
        {...attrs}
        contentEditable={false}
        className="my-8 rounded-xl border border-secondary-6 bg-secondary-1/40 p-4 shadow-sm sm:p-5"
        data-block="docImage"
      >
        <div className="flex items-center gap-3 border-b border-secondary-5 pb-3 text-primary-12">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary-3 text-secondary-11">
            <Image className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-semibold">Image</h3>
            <p className="text-sm text-primary-11">Docs image block</p>
          </div>
        </div>
        <Label className={`mt-4 ${FIELD_LABEL}`}>
          <span>Image URL</span>
          <Input
            className="mt-1.5"
            type="url"
            value={url}
            onChange={(e) => update('url', e.currentTarget.value)}
            placeholder="https://example.com/image.png"
          />
        </Label>
        {url ? (
          <figure className="mt-4 overflow-hidden rounded-lg border border-secondary-5 bg-primary-1">
            <img
              src={url}
              alt={alt}
              title={title || undefined}
              className="max-h-[32rem] w-full object-contain"
              {...(width ? { width } : {})}
              {...(height ? { height } : {})}
            />
            {title ? (
              <figcaption className="border-t border-secondary-5 px-3 py-2 text-sm text-primary-11">
                {title}
              </figcaption>
            ) : null}
          </figure>
        ) : (
          <Empty variant="preview">Add an image URL to preview it here.</Empty>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Label className={FIELD_LABEL}>
            <span>Alternative text</span>
            <Input
              className="mt-1.5"
              value={alt}
              onChange={(e) => update('alt', e.currentTarget.value)}
              placeholder="Describe the image"
            />
          </Label>
          <Label className={FIELD_LABEL}>
            <span>Caption</span>
            <Input
              className="mt-1.5"
              value={title}
              onChange={(e) => update('title', e.currentTarget.value)}
              placeholder="Optional caption"
            />
          </Label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Label className={FIELD_LABEL}>
            <span>Width</span>
            <Input
              className="mt-1.5"
              value={width}
              onChange={(e) => update('width', e.currentTarget.value)}
              placeholder="e.g. 640px"
            />
          </Label>
          <Label className={FIELD_LABEL}>
            <span>Height</span>
            <Input
              className="mt-1.5"
              value={height}
              onChange={(e) => update('height', e.currentTarget.value)}
              placeholder="e.g. auto"
            />
          </Label>
        </div>
        <p className="mt-3 text-xs leading-5 text-primary-10">
          Use a stable, publicly accessible image URL. Uploading assets is part of real-content
          integration.
        </p>
        <Button
          className="mt-4"
          size="sm"
          variant="destructive"
          onClick={() => editor.send({ type: 'unset', at: path })}
        >
          <TrashCan aria-hidden="true" /> Delete image
        </Button>
        {children}
      </section>
    </ErrBoundary>
  );
}

Object.assign(Img, { displayName: 'DocsImagePreview' });
Object.assign(renderImage, { displayName: 'DocsImageRenderer' });
Object.assign(ImgEditor, { displayName: 'DocsImageEditor' });
