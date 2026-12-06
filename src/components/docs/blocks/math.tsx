/**
 * src/components/docs/blocks/math.tsx
 * KaTeX block and inline math renderers for Docs.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import katex from 'katex';
import { useEditor } from '@portabletext/editor';
import { cn } from '../../../lib/runtime/runtime.js';
import { createElement, useEffect, useMemo, useRef, useState } from 'react';

// COMPONENTS
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { Button, Popover, PopoverContent, Textarea } from '@terra-symposium/styling/ui';
import React from 'react';
import { Edit, FunctionMath } from '@carbon/icons-react';
import * as PopoverPrimitive from '@radix-ui/react-popover';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../lib/docs/layout-classes.js';

// TYPES
import type {
  BlockTgt,
  DocsBlock,
  PortableTextBlockEditorProps,
  PortableTextBlockRendererProps,
} from '../../../lib/types.js';
import type { JSX } from 'react';
import type { InlineObjectRenderProps } from '@portabletext/editor';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

/**
 * Sanity Portable Text math expression block fields.
 */
type MathBlockData = DocsBlock<'math'>;

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders the formula display and, when supplied, its edit popover.
 *
 * @param code LaTeX source passed to KaTeX.
 * @param inline Whether to render the formula inline instead of as a display block.
 * @param className Additional class applied to the rendered math element.
 * @param write Optional callback that persists changes from the edit popover.
 *
 * @return The formatted math expression or editable math control.
 *
 * @docsId math
 * @docsUseWhen A formula communicates a precise relationship that is awkward to express in prose.
 * @docsConstraint Use KaTeX syntax.
 * @docsConstraint Explain variables in nearby text.
 * @docsConstraint Add text when an essential formula needs explanation.
 * @docsDo Use ordinary text when it expresses the relationship clearly.
 * @docsDo Use display math when a formula needs its own line.
 * @docsDont Do not squeeze a multi-part formula into a sentence.
 * @docsDont Escape dollar signs only for currency or literal text.
 * @docsTip Check the rendered expression as well as the Markdown delimiters.
 * @docsDo KaTeX supports vectors, fractions, and matrices.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-math.png | Docs Insert content menu with Block Math highlighted
 * @docsInsertionStep Choose Block Math or Inline Math from Insert content.
 * @docsInsertionStep Enter KaTeX syntax and explain its variables in nearby text.
 * @docsInsertionStep Preview the expression and its textual explanation.
 * @docsSyntax
 * ```mdx
 * The relationship is $E = mc^2$.
 *
 * $$
 * \frac{a^2}{b_n}
 * $$
 * ```
 * @docsRenderedExample
 * The relationship is $E = mc^2$.
 *
 * $$
 * \frac{a^2}{b_n}
 * $$
 */
// @terra-test-source docs.authoring.math.render
export function renderMath({
  code,
  inline,
  className,
  write,
}: {
  code: string;
  inline?: boolean;
  className?: string;
  write?: (code: string, inline?: boolean) => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(code);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(
    // @terra-test-source docs.authoring.math.sync-formula-state
    () => {
      setVal(code);
    },
    [code],
  );
  useEffect(
    // @terra-test-source docs.authoring.math.editor-actions
    () => {
      if (!ref.current || !write) return;
      (ref.current as BlockTgt).__blockActions = [
        {
          text: 'Edit Formula',
          icon: <Edit className={DOCS_LAYOUT_CLASSES.iconBeforeLabel} aria-hidden="true" />,
          // @terra-test-source docs.authoring.math.open-editor
          onSelect: () => setOpen(true),
        },
        {
          text: `Set to ${inline ? 'Display' : 'Inline'}`,
          icon: <FunctionMath className={DOCS_LAYOUT_CLASSES.iconBeforeLabel} aria-hidden="true" />,
          // @terra-test-source docs.authoring.math.toggle-display-mode
          onSelect: () => write(code, !inline),
        },
      ];
    },
    [code, inline, write],
  );
  const math = createElement(inline ? 'span' : 'div', {
    className: cn('math', !inline && 'my-4 flex w-full justify-center overflow-x-auto', className),
    dangerouslySetInnerHTML: {
      __html: useMemo(
        // @terra-test-source docs.authoring.math.katex-render
        () => {
          if (!code) return '';
          try {
            return katex.renderToString(code, {
              throwOnError: false,
              displayMode: !inline,
              strict: false,
            });
          } catch (err) {
            return `<span class="text-red-500">${String(err)}</span>`;
          }
        },
        [code, inline],
      ),
    },
  });
  if (!write) return math;
  return (
    <ErrBoundary name="MathBlock">
      <Popover open={open} onOpenChange={setOpen}>
        <span
          ref={ref}
          className={cn(
            'math-wrapper relative cursor-context-menu select-none outline-none ring-0',
            inline ? 'inline-block' : 'block',
          )}
          contentEditable={false}
          data-docs-editor-block="math"
          data-math-inline={inline ? 'true' : 'false'}
          data-math-code={code}
        >
          <PopoverPrimitive.Anchor
            className={cn('pointer-events-none', inline ? 'inline-block' : 'block')}
          >
            {math}
          </PopoverPrimitive.Anchor>
        </span>
        <PopoverContent
          align="center"
          className="not-prose z-[120] w-96 space-y-4"
          onClick={
            /* @terra-test-source docs.authoring.math.popover-click */
            (e) => e.stopPropagation()
          }
          onInteractOutside={
            /* @terra-test-source docs.authoring.math.outside-interaction */
            (e) => {
              if (
                (e.target as HTMLElement).closest(
                  '[data-radix-popper-content-wrapper], [data-radix-menu-content]',
                )
              )
                e.preventDefault();
            }
          }
        >
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Edit LaTeX Formula</h4>
            <Textarea
              aria-label="LaTeX formula"
              value={val}
              onChange={
                /* @terra-test-source docs.authoring.math.formula-input */
                (e) => setVal(e.target.value)
              }
              placeholder="f'(x) = ..."
              className="h-32 font-mono text-xs"
            />
          </div>
          <div className={DOCS_LAYOUT_CLASSES.dialogActions}>
            <Button
              variant="ghost"
              size="sm"
              onClick={
                /* @terra-test-source docs.authoring.math.cancel-edit */
                () => {
                  setVal(code);
                  setOpen(false);
                }
              }
            >
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={
                /* @terra-test-source docs.authoring.math.save-edit */
                () => {
                  write(val, inline);
                  setOpen(false);
                }
              }
            >
              Save Formula
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </ErrBoundary>
  );
}

/**
 * Renders a Docs math block from its authored block.
 *
 * @param block Authored math block containing the expression and optional inline flag.
 *
 * @return The rendered math expression.
 */
/* @terra-test-source docs.authoring.math.readonly-block */
function MathBlock({ block }: { block: MathBlockData }): JSX.Element {
  return renderMath({ code: block.code ?? '', inline: Boolean(block.inline) });
}

/**
 * Adapts Portable Text's block-object contract to the math renderer.
 *
 * @param attrs DOM attributes supplied by the Portable Text renderer.
 * @param children Nested editor content associated with the block.
 * @param node Math block data containing its LaTeX source.
 * @param path Portable Text path used to target the editable block.
 * @param readOnly Selects static KaTeX output when editing is unavailable.
 *
 * @return The math block renderer in editable or read-only mode.
 */
/* @terra-test-source docs.authoring.math.block-renderer */
export function renderMathBlock({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<MathBlockData>): JSX.Element {
  return readOnly ? (
    <MathBlock block={node} />
  ) : (
    <MathEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

/**
 * Connects an editable Portable Text math block to the current editor state.
 *
 * @param mathOpts Portable Text editor attributes, nested content, math block data, and its update path.
 * @param mathOpts.attributes DOM attributes applied to the editable block container.
 * @param mathOpts.children Nested editor content rendered after the math controls.
 * @param mathOpts.node Math block whose source and display mode are edited.
 * @param mathOpts.path Portable Text path used to apply math block updates.
 *
 * @return Math expression controls and nested content connected to Portable Text updates.
 */
/* @terra-test-source docs.authoring.math.editor-wrapper */
function MathEditor(mathOpts: PortableTextBlockEditorProps<MathBlockData>): JSX.Element {
  return <MathEditorContent {...mathOpts} editor={useEditor()} />;
}

/**
 * Renders math controls using the editor context supplied by the Portable Text boundary.
 *
 * @param attrs DOM attributes supplied by the Portable Text editor.
 * @param children Nested editor content rendered after the formula.
 * @param node Math block data containing source and display mode.
 * @param path Portable Text path targeted by the `block.set` update.
 * @param editor Editor instance used to persist formula edits.
 *
 * @return The math block controls and any nested editor content.
 */
/* @terra-test-source docs.authoring.math.editor-content */
function MathEditorContent({
  attributes: attrs,
  children,
  node,
  path,
  editor,
}: PortableTextBlockEditorProps<MathBlockData> & {
  editor: ReturnType<typeof useEditor>;
}): JSX.Element {
  const math = node as {
    code?: string;
    inline?: boolean;
  };
  return (
    <div {...attrs} contentEditable={false} data-block="math">
      {renderMath({
        code: math.code ?? '',
        ...(math.inline === undefined ? {} : { inline: math.inline }),
        /* @terra-test-source docs.authoring.math.persist-edit */
        write: (c, i) =>
          editor.send({ type: 'block.set', at: path, props: { code: c, inline: i } }),
      })}
      {children}
    </div>
  );
}

Object.assign(MathBlock, { displayName: 'DocsMathPreview' });
Object.assign(renderMathBlock, { displayName: 'DocsMathRenderer' });
Object.assign(MathEditor, { displayName: 'DocsMathEditor' });
Object.assign(MathEditorContent, { displayName: 'DocsMathEditorContent' });

/**
 * Renders inline Portable Text math as read-only KaTeX.
 *
 * @param attrs DOM attributes supplied by the Portable Text renderer.
 * @param children Nested editor content associated with the inline object.
 * @param node Math object containing the LaTeX source.
 *
 * @returns The inline formula with its editor attributes and nested content.
 */
// @terra-test-source docs.authoring.math.inline-component
export function MathInline({
  attributes: attrs,
  children,
  node,
}: InlineObjectRenderProps): React.JSX.Element {
  return (
    <span
      {...attrs}
      className="mx-1 inline align-baseline"
      contentEditable={false}
      data-terra-inline="math"
      suppressContentEditableWarning
    >
      {renderMath({
        code: (node as { code?: string }).code || '',
        inline: true,
        className: 'align-baseline',
      })}
      {children}
    </span>
  );
}
Object.assign(MathInline, { displayName: 'DocsMathInline' });
