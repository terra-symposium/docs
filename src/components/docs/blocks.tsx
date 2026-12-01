/** Docs block schemas, authoring defaults, and rich block implementations. */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

import katex from 'katex';
import {
  DataTableContent,
  Input,
  AlertError,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Label,
  Popover,
  PopoverContent,
  Textarea,
  DialogDescription,
  DialogFooter,
  PopoverTrigger,
  SearchEmpty,
} from '@terra-symposium/styling/ui';
import { docsValToMd, mdToDocsVal } from '../../lib/docs/markdown-model.js';
import * as TerraQualityRegex from '../../lib/regex.mjs';
import { DocsQuizBlock } from './quiz.js';
import { BlockGuidance } from './BlockGuidance.js';
import { DocsBlocks, DocsMd } from '../MarkdownContent.js';
import { DOCS_BLOCK_TYPES } from '../../lib/docs/block-types.js';
import type {
  DocsBlockOpts,
  DocsBlockType,
  DocsEditorBlockType,
  RichBlock,
} from '../../lib/types.js';
import { useEditor } from '@portabletext/editor';
import { ErrorBoundary } from '@terra-symposium/boundaries/react';
import { Empty } from '@terra-symposium/styling/ui';
import { TerraContentEditor } from './_editor.js';
import type {
  Content,
  BlockTgt,
  Edge,
  FlowNode,
  NodesProps,
  DocTableCell,
  TsDocsItem,
} from '../../lib/types.js';
import type {
  DocsBlock,
  PortableTextBlockEditorProps,
  PortableTextBlockRendererProps,
} from '../../lib/types.js';
import { $hydrating, $transition } from '../../lib/workspace/state.js';
import { cn, isDarkMode, logErr, isRec } from '../../lib/runtime/runtime.js';
import {
  copyLineDown,
  copyLineUp,
  cursorLineBoundaryBackward,
  cursorLineBoundaryForward,
  history,
  historyKeymap,
  indentWithTab,
  moveLineDown,
  moveLineUp,
  selectLineBoundaryBackward,
  selectLineBoundaryForward,
  standardKeymap,
} from '@codemirror/commands';
import { drawSelection, keymap, lineNumbers, placeholder, EditorView } from '@codemirror/view';
import { githubLight } from '@uiw/codemirror-theme-github';
import { htmlToMd } from '../../lib/workspace/editor-dom.js';
import { indentUnit } from '@codemirror/language';
import { isEndpointVal } from '../../lib/runtime/shared.js';
import { languages } from '@codemirror/language-data';
import { markdown } from '@codemirror/lang-markdown';
import { mdTableToHtml, stringifyCodeValue } from '../../lib/runtime/content/markdown.js';
import { oneDark } from '@codemirror/theme-one-dark';
import React, {
  useEffect,
  useRef,
  useState,
  createElement,
  useMemo,
  type JSX,
  type ReactNode,
} from 'react';
import {
  Checkmark,
  Copy,
  Image,
  TrashCan,
  Edit,
  FunctionMath,
  Add,
  Catalog,
  Code as CodeIcon,
  DecisionNode,
  Heading,
  InformationSquare,
  Link,
  Table as AccordionIcon,
  TableSplit,
  TextFont,
  WatsonHealthStackedScrolling_1,
  ChevronDown,
  ChevronRight,
  Close,
  Doc,
  Folder,
  Search,
} from '@carbon/icons-react';
import { Compartment, EditorSelection, EditorState, type Extension } from '@codemirror/state';
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { decodeNodesPayload } from '../../lib/runtime/nodes.js';
import Canvas from '../flow/Nodes.js';
import { actions } from '../../lib/runtime/action-proxy.js';

/*//////////////////////////////////////////////////
TEXT AND IMAGE BLOCKS
//////////////////////////////////////////////////*/

/** Shared presentation for standard Portable Text text, headings, and code blocks. */
export function DocsTextBlock({
  children,
  value,
  id,
}: {
  children: React.ReactNode;
  value?: {
    style?: string;
    children?: unknown[];
  };
  id?: string;
}): React.JSX.Element {
  const style = value?.style ?? 'normal';
  if (style === 'normal') {
    const hasEmbeddedChild =
      Array.isArray(value?.children) &&
      value.children.some(
        (child) =>
          child !== null &&
          typeof child === 'object' &&
          '_type' in child &&
          child._type !== 'span' &&
          child._type !== 'definition',
      );
    return hasEmbeddedChild ? (
      <>{children}</>
    ) : (
      <p id={id} className="text-base first:mt-0">
        {children}
      </p>
    );
  }
  if (style === 'h1')
    return (
      <h1 id={id} className="text-2xl font-bold first:mt-0">
        {children}
      </h1>
    );
  if (style === 'h2')
    return (
      <h2 id={id} className="mb-3 text-xl font-bold first:mt-0">
        {children}
      </h2>
    );
  if (style === 'h3')
    return (
      <h3 id={id} className="text-lg font-bold first:mt-0">
        {children}
      </h3>
    );
  if (style === 'code')
    return (
      <pre
        id={id}
        className="max-w-full overflow-x-auto overflow-y-hidden whitespace-pre break-normal rounded bg-gray-800 p-4 text-white first:mt-0"
      >
        {children}
      </pre>
    );
  if (style === 'blockquote') return <blockquote id={id}>{children}</blockquote>;
  if (style === 'h4') return <h4 id={id}>{children}</h4>;
  if (style === 'h5') return <h5 id={id}>{children}</h5>;
  if (style === 'h6') return <h6 id={id}>{children}</h6>;
  return (
    <p id={id} className="text-base first:mt-0">
      {children}
    </p>
  );
}

export const docsTextBlocks = {
  normal: DocsTextBlock,
  h1: DocsTextBlock,
  h2: DocsTextBlock,
  h3: DocsTextBlock,
  h4: DocsTextBlock,
  h5: DocsTextBlock,
  h6: DocsTextBlock,
  blockquote: DocsTextBlock,
  code: DocsTextBlock,
};

/** Shared read-only image block for Docs and Portable Text consumers. */
export function DocsImage({
  value,
  resolveSrc,
  appearance = 'plain',
}: {
  value: unknown;
  resolveSrc?: (value: unknown) => string | undefined;
  appearance?: 'plain' | 'framed';
}): JSX.Element | null {
  const image = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const src =
    resolveSrc?.(value) ||
    (typeof image.url === 'string'
      ? image.url
      : typeof image.src === 'string'
        ? image.src
        : undefined);
  if (!src) return null;
  const alt =
    typeof image.altText === 'string'
      ? image.altText
      : typeof image.alt === 'string'
        ? image.alt
        : 'Image';
  const width =
    typeof image.width === 'number' || typeof image.width === 'string' ? image.width : undefined;
  const height =
    typeof image.height === 'number' || typeof image.height === 'string' ? image.height : undefined;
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
      {image.caption != null && (
        <figcaption
          className={
            appearance === 'framed' ? 'mt-2 text-center text-sm text-primary-10' : undefined
          }
        >
          {String(image.caption)}
        </figcaption>
      )}
    </figure>
  );
}

/** Adapts the shared image block to Portable Text's component contract. */
export function docsImageRenderer(
  resolveSrc?: (value: unknown) => string | undefined,
  appearance: 'plain' | 'framed' = 'plain',
) {
  return ({ value }: { value: unknown }) => (
    <DocsImage value={value} {...(resolveSrc ? { resolveSrc } : {})} appearance={appearance} />
  );
}

/* Block schema and default values. */
export const DOCS_BLOCK_FIELDS: Record<
  DocsEditorBlockType,
  {
    name: string;
    type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  }[]
> = {
  table: [
    { name: 'header', type: 'string' },
    { name: 'rows', type: 'array' },
    { name: 'markdown', type: 'string' },
  ],
  callout: [
    { name: 'kind', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'content', type: 'array' },
    { name: 'markdown', type: 'string' },
  ],
  code: [
    { name: 'language', type: 'string' },
    { name: 'source', type: 'string' },
    { name: 'value', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  docImage: [
    { name: 'alt', type: 'string' },
    { name: 'url', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'width', type: 'string' },
    { name: 'height', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  embed: [
    { name: 'src', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'width', type: 'string' },
    { name: 'height', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
  math: [
    { name: 'code', type: 'string' },
    { name: 'inline', type: 'boolean' },
    { name: 'markdown', type: 'string' },
  ],
  nodes: [
    { name: 'nodes', type: 'array' },
    { name: 'edges', type: 'array' },
    { name: 'direction', type: 'string' },
    { name: 'height', type: 'number' },
    { name: 'nodeSep', type: 'number' },
    { name: 'rankSep', type: 'number' },
    { name: 'proximityConnect', type: 'boolean' },
    { name: 'markdown', type: 'string' },
  ],
  quiz: [{ name: 'data', type: 'object' }],
  raw: [{ name: 'markdown', type: 'string' }],
  tsDocs: [
    { name: 'scope', type: 'string' },
    { name: 'markdown', type: 'string' },
  ],
};

/**
 * Creates a fresh default payload for one supported Docs editor block type.
 *
 * @param type Editor block type to initialize.
 *
 * @returns A cloned rich block with its required fields and empty editable content.
 */
export function defaultDocsBlock(type: DocsEditorBlockType): RichBlock {
  return structuredClone(
    {
      table: { _type: 'table', header: 'Table', rows: [] },
      callout: { _type: 'callout', kind: 'info', title: 'Note', content: [] },
      code: { _type: 'code', language: 'text', value: '' },
      docImage: { _type: 'docImage', alt: '', url: '' },
      embed: { _type: 'embed', src: '', title: '' },
      math: { _type: 'math', code: '', inline: false },
      nodes: { _type: 'nodes', nodes: [], edges: [], direction: 'TB' },
      quiz: { _type: 'quiz' },
      raw: { _type: 'raw', markdown: '' },
      tsDocs: { _type: 'tsDocs', scope: '' },
    }[type],
  );
}

/**
 * Extracts display text recursively from strings, arrays, and common rich-content fields.
 *
 * @param v Value, nested content, or rich block to read.
 *
 * @returns Human-readable text, with array entries separated by spaces.
 */
function text(v: unknown): string {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(text).join(' ');
  if (v && typeof v === 'object') {
    const item = v as Record<string, unknown>;
    return text(item.markdown ?? item.text ?? item.children ?? item.content ?? '');
  }
  return '';
}

/**
 * Accepts HTTP, HTTPS, and mailto destinations while rejecting other protocols.
 *
 * @param value Candidate URL, including a permitted relative URL.
 *
 * @returns The original non-empty URL string when its resolved protocol is allowed, otherwise `undefined`.
 */
function sUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    return ['https:', 'http:', 'mailto:'].includes(new URL(value, 'https://docs.invalid').protocol)
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Renders a Portable Text block with its style, decorators, links, lists, and inline math.
 *
 * @param block Text block and its optional children, marks, and link definitions.
 *
 * @returns A semantic heading, paragraph, list, blockquote, or inline-content element.
 */
function PortableTextBlockView({ block }: { block: RichBlock }): JSX.Element {
  const style = typeof block.style === 'string' ? block.style : 'normal';
  const Tag = TerraQualityRegex.REGEX_H_2_6_REGEX().test(style)
    ? (style as 'h2' | 'h3' | 'h4' | 'h5' | 'h6')
    : style === 'blockquote'
      ? 'blockquote'
      : 'p';
  /**
   * Renders one Portable Text span or inline math child with its marks and link definitions.
   *
   * @param child Portable Text child value supplied by the host document.
   * @param key Stable React key derived from the parent block position.
   *
   * @returns The supported inline element, plain text, or `null` for unsupported child types.
   */
  const renderPortableTextChild = (child: unknown, key: string): JSX.Element | string | null => {
    if (!child || typeof child !== 'object') return null;
    const member = child as Record<string, unknown>;
    if (member._type === 'math') return <DocsRichBlock key={key} block={member as RichBlock} />;
    if (member._type !== 'span') return null;
    let node: ReactNode = (typeof member.text === 'string' ? member.text : '')
      .split('\n')
      .flatMap((l, i) => (i ? [<br key={`${key}-br-${i}`} />, l] : [l]));
    for (const mark of Array.isArray(member.marks) ? member.marks : []) {
      if (typeof mark !== 'string') continue;
      if (mark === 'strong') node = <strong key={`${key}-strong`}>{node}</strong>;
      else if (mark === 'em') node = <em key={`${key}-em`}>{node}</em>;
      else if (mark === 'underline') node = <u key={`${key}-underline`}>{node}</u>;
      else if (mark === 'strike-through') node = <del key={`${key}-strike`}>{node}</del>;
      else if (mark === 'code') node = <code key={`${key}-code`}>{node}</code>;
      else {
        const href = sUrl(
          (Array.isArray(block.markDefs) ? block.markDefs : []).find(
            (d) => d && typeof d === 'object' && typeof d._key === 'string' && d._key === mark,
          )?.href,
        );
        if (href)
          node = (
            <a key={`${key}-link`} href={href}>
              {node}
            </a>
          );
      }
    }
    return <span key={key}>{node}</span>;
  };
  const rendered = (
    typeof block.children === 'string'
      ? [{ _type: 'span', text: block.children, marks: [] }]
      : Array.isArray(block.children)
        ? block.children
        : []
  ).map((c, i) => renderPortableTextChild(c, `portable-${i}`));
  if (block.listItem === 'bullet')
    return (
      <ul>
        <li>{rendered}</li>
      </ul>
    );
  if (block.listItem === 'number')
    return (
      <ol>
        <li>{rendered}</li>
      </ol>
    );
  return <Tag {...(typeof block.id === 'string' ? { id: block.id } : {})}>{rendered}</Tag>;
}

/**
 * Recursively renders nested rich content, falling back to Markdown or readable text for unknown shapes.
 *
 * @param value Nested Docs value, block, Markdown string, or scalar content.
 * @param options Optional feature flags passed into nested Markdown and block rendering.
 *
 * @returns Rendered child nodes for the nested value.
 */
function NestedContent({
  value,
  options,
}: {
  value: unknown;
  options?: DocsBlockOpts | undefined;
}): JSX.Element {
  if (Array.isArray(value))
    return value.every(
      (item) => item && typeof item === 'object' && typeof item._type === 'string',
    ) ? (
      <DocsBlocks blocks={value as RichBlock[]} options={options} />
    ) : (
      <>
        {value.map((m, i) => (
          <NestedContent key={i} value={m} options={options} />
        ))}
      </>
    );
  if (!value || typeof value !== 'object')
    return typeof value === 'string' ? (
      <DocsMd markdown={value} options={options} />
    ) : (
      <>{text(value)}</>
    );
  const member = value as RichBlock;
  if (member._type === 'block') return <PortableTextBlockView block={member} />;
  if (member._type === 'tabs' || member._type === 'accordion') {
    // Existing Portable Text records live in consumer-owned stores. Convert those records at the
    // ingestion boundary; all newly authored groups and all visible output use Markdown + DocsMarkdown.
    return (
      <DocsMd
        markdown={docsValToMd([member] as unknown as Parameters<typeof docsValToMd>[0])}
        options={options}
      />
    );
  }
  if (typeof member._type === 'string' && DOCS_BLOCK_TYPES.includes(member._type as DocsBlockType))
    return <DocsRichBlock block={member} options={options} />;
  if (Array.isArray(member.content) && member.content.length)
    return <NestedContent value={member.content} options={options} />;
  if (typeof member.markdown === 'string')
    return <DocsMd markdown={member.markdown} options={options} />;
  return <>{text(member)}</>;
}

/**
 * Read-only rendering for every reusable Docs member. Unknown data stays in the value.
 *
 * @param block Rich block value to render, including its type-specific fields.
 * @param options Optional rich-block feature flags for nested content.
 *
 * @returns The read-only React representation of one structured Docs block.
 *
 * @docsId embeds-and-custom-blocks
 * @docsUseWhen An external resource or host-registered component adds needed context at this point in the reading path.
 * @docsConstraint Embed only when readers need the resource in this page.
 * @docsConstraint Reusable leaf embeds need host registration.
 * @docsConstraint Verify access before presenting an embed as working.
 * @docsDo Keep attachment embeds beside their explanation.
 * @docsDo Preserve unknown source in a recoverable form.
 * @docsDont Do not present an unregistered component as working.
 * @docsDont Do not discard unknown source or show raw JSON as prose.
 * @docsTip Link when the destination alone is enough.
 * @docsRenderKind embed
 * @docsDo Embed a reusable leaf only when its host registers it.
 * @docsDo Use Visual embed beside an attachment's explanation.
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-attachment.png | Docs Insert content menu with Add attachment highlighted
 * @docsInsertionStep Choose Add attachment and select an authorized file.
 * @docsInsertionStep Choose Visual embed or link to the file.
 * @docsInsertionStep Verify Markdown embed access in the target host.
 * @docsSyntax
 * ```mdx
 * The reader needs the related guide in place:
 *
 * <Embed src="/consumer/1-usage/0-tree/" title="Tree" />
 * ```
 * @docsRenderedExample
 * The reader needs the Tree reference in place:
 */
export function DocsRichBlock({
  block,
  options,
}: {
  block: RichBlock;
  options?: DocsBlockOpts | undefined;
}): JSX.Element {
  switch (block._type) {
    case 'blockGuidance': {
      const entry = options?.blockGuidanceEntries?.[text(block.id)];
      return entry && typeof entry === 'object' ? (
        <BlockGuidance entry={entry as Parameters<typeof BlockGuidance>[0]['entry']} />
      ) : (
        <p role="alert">No generated block guidance is available for “{text(block.id)}”.</p>
      );
    }
    case 'block':
      return <PortableTextBlockView block={block} />;
    case 'table': {
      const rows = (Array.isArray(block.rows) ? block.rows : []).map((row) =>
        row && typeof row === 'object' && Array.isArray((row as Record<string, unknown>).cells)
          ? ((row as Record<string, unknown>).cells as unknown[])
          : [],
      );
      return (
        <section data-docs-editor-block="DocsTable">
          {text(block.header) && text(block.header) !== 'Table' && (
            <h3 className="sr-only">{text(block.header)}</h3>
          )}
          <DataTableContent
            columns={Array.from(
              { length: rows.reduce((width, row) => Math.max(width, row.length), 0) },
              (_, i) => ({
                key: String(i),
                label: <NestedContent value={rows[0]?.[i]} options={options} />,
                render: (row: unknown[]) => <NestedContent value={row[i]} options={options} />,
              }),
            )}
            rows={rows.slice(1)}
            variant="default"
          />
        </section>
      );
    }
    case 'callout': {
      const content = Array.isArray(block.content) ? (block.content as RichBlock[]) : [];
      const kind =
        text(block.kind).toLowerCase().replace(TerraQualityRegex.REGEX_A_Z0_9_GI_REGEX(), '') ||
        'note';
      return (
        <aside className={`callout ${kind}`} data-docs-aside={kind}>
          <strong className="title">{text(block.title)}</strong>
          <div className="flow copy">
            <NestedContent
              value={
                content.length ? content : typeof block.markdown === 'string' ? block.markdown : ''
              }
              options={options}
            />
          </div>
        </aside>
      );
    }
    case 'code':
      return (
        <CodeBlock code={text(block.value)} language={text(block.language) || 'text'} tone="view" />
      );
    case 'docImage':
      return sUrl(block.url) ? (
        <figure>
          <img src={sUrl(block.url)} alt={text(block.alt)} />
        </figure>
      ) : (
        <p>Image URL unavailable</p>
      );
    case 'embed':
      return sUrl(block.src) ? (
        <iframe
          title={text(block.title) || 'Embedded content'}
          src={sUrl(block.src)}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      ) : (
        <p>Embed URL unavailable</p>
      );
    case 'math': {
      const code = text(block.code);
      const html = katex.renderToString(code, {
        displayMode: !block.inline,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
      return block.inline ? (
        <span className="math" aria-label={code} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="math" aria-label={code} dangerouslySetInnerHTML={{ __html: html }} />
      );
    }
    case 'nodes': {
      return <NodesBlock block={block as Parameters<typeof NodesBlock>[0]['block']} />;
    }
    case 'raw': {
      const markdown = text(block.markdown);
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(markdown.trim())) return <hr data-docs-raw-divider />;
      return <CodeBlock code={markdown} language="text" tone="view" />;
    }
    case 'tsDocs':
      return (
        <section className="tsdocs">
          <strong>TypeScript: {text(block.scope)}</strong>
          {block.markdown && <p>{text(block.markdown)}</p>}
        </section>
      );
    case 'quiz':
      return block.data !== undefined ? (
        <DocsQuizBlock
          data={block.data}
          renderMd={(markdown) => (
            <DocsBlocks
              blocks={mdToDocsVal(markdown, options) as RichBlock[]}
              {...(options ? { options } : {})}
            />
          )}
        />
      ) : (
        <DocsQuizBlock />
      );
    default:
      return (
        <div data-unsupported-block={block._type}>
          <CodeBlock code={block.markdown ?? JSON.stringify(block)} language="text" tone="view" />
        </div>
      );
  }
}

/**
 * The portable Docs members. A host can disable any member without changing stored data.
 */
/**
 * Sanity Portable Text callout data consumed by the docs editor and renderer.
 */
/* Callout blocks. */
type CalloutBlock = DocsBlock<'callout'>;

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
    <ErrorBoundary name="CalloutBlock">
      <aside className="block [&>:first-child]:!mt-0 [&>:last-child]:!mb-0" data-docs-aside={kind}>
        <h4 className="title">
          {typeof block.title === 'string' ? block.title : kind === 'note' ? 'Note' : kind}
        </h4>
        <TerraContentEditor
          content={(block.content ?? []) as unknown as Content}
          docsAttachments={[]}
          nested
          readOnly
        />
      </aside>
    </ErrorBoundary>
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
function CalloutEditor({
  attributes: attrs,
  children,
  node,
  path,
}: PortableTextBlockEditorProps<CalloutBlock>): JSX.Element {
  const editor = useEditor();
  const block = node;
  const kind = typeof block.kind === 'string' ? block.kind : 'note';
  return (
    <ErrorBoundary name="CalloutEditor">
      <aside
        {...attrs}
        contentEditable={false}
        className="block rounded-md border border-primary-5 p-4"
        data-block="callout"
        data-docs-aside={kind}
      >
        <Input
          aria-label="Callout title"
          className="mb-3 border-0 bg-transparent px-0 text-lg font-bold shadow-none"
          value={typeof block.title === 'string' ? block.title : kind === 'note' ? 'Note' : kind}
          onChange={(e) =>
            editor.send({
              type: 'block.set',
              at: path,
              props: { title: e.currentTarget.value },
            })
          }
        />
        <TerraContentEditor
          content={(block.content ?? []) as unknown as Content}
          docsAttachments={[]}
          nested
          onChange={(c) =>
            editor.send({
              type: 'block.set',
              at: path,
              props: { content: c as Content, markdown: '' },
            })
          }
        />
        {children}
      </aside>
    </ErrorBoundary>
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
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-callout.png | Docs Insert content menu with Callout highlighted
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
export function renderCallout({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<CalloutBlock>): React.JSX.Element {
  return readOnly ? (
    <Callout block={node} />
  ) : (
    <CalloutEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

Object.assign(Callout, { displayName: 'DocsCalloutPreview' });

Object.assign(CalloutEditor, { displayName: 'DocsCalloutEditor' });

Object.assign(renderCallout, { displayName: 'DocsCalloutRenderer' });

/**
 * Supported programming languages for code blocks.
 *
 * @remarks Used to initialize the CodeMirror environment correctly.
 */
/* Code blocks. */
const LANGS = [
  'text',
  'astro',
  'bash',
  'css',
  'html',
  'javascript',
  'json',
  'jsx',
  'math',
  'mdx',
  'shell',
  'typescript',
  'tsx',
  'yaml',
] as const;

const light = [githubLight] satisfies Extension[];

const dark = [oneDark] satisfies Extension[];

const codeSrcCache = new Map<string, Promise<string>>();

/**
 * Expands CodeMirror to its measured content height after mount or visibility changes.
 *
 * @param v CodeMirror view whose editor height needs to match its content.
 */
const expand = (v: EditorView | null): void => {
  if (!v) return;
  // Keep the code block editor's measured viewport aligned with its rendered content.
  if (
    (
      v as EditorView & {
        viewState?: {
          printing: boolean;
        };
      }
    ).viewState
  )
    (
      v as EditorView & {
        viewState?: {
          printing: boolean;
        };
      }
    ).viewState!.printing = true;
  v.requestMeasure({
    read: (v) => Math.ceil(v.contentHeight),
    write: (h, v) => {
      v.dom.style.height = `${h}px`;
      v.scrollDOM.style.height = `${h}px`;
    },
  });
};

/**
 * Renders the loading placeholder for deferred Docs content.
 *
 * @param src Optional source URL attached to the placeholder for editor lookup.
 *
 * @return The loading placeholder.
 */
function BlockSkeleton({ source: src }: { source?: string }): JSX.Element {
  return (
    <div
      className="h-24 w-full animate-pulse rounded-sm bg-primary-3"
      data-docs-block-skeleton
      data-docs-code-source={src}
    />
  );
}

/**
 * Resolves the primary language format identifier from a passed string.
 *
 * @param v - The unformatted language identifier.
 *
 * @return The resolved language name string.
 *
 * @remarks Used generally for syntax highlighting assignments.
 */
function langOf(v: string): string {
  return v?.trim().toLowerCase() || 'text';
}

/**
 * Renders a code block as a static preview or an editable CodeMirror surface and relays source changes to the host.
 *
 * @param blockOptions Source text, language, display mode, and optional endpoint or editor controls.
 * @param blockOptions.className Additional classes merged into the outer code surface.
 * @param blockOptions.code Code value shown in the preview or loaded into CodeMirror.
 * @param blockOptions.docsSource Marks code as Markdown-authored Docs source for preview normalization.
 * @param blockOptions.language Language identifier used for syntax highlighting and, when enabled, language selection.
 * @param blockOptions.source Optional endpoint whose response is displayed as received code.
 * @param blockOptions.tone Selects a static preview or the interactive editor layout.
 * @param blockOptions.placeholder Text shown in CodeMirror while the code value is empty.
 * @param blockOptions.expandAll Expands the editor to fit the full code value.
 * @param blockOptions.fullHeight Lets the edit-mode surface fill its available vertical space.
 * @param blockOptions.languageEditable Allows language selection for a local editable block.
 * @param blockOptions.readOnly Prevents typing and edit callbacks while retaining the edit-mode layout.
 * @param blockOptions.onCodeChange Receives each code edit from CodeMirror.
 * @param blockOptions.onCommit Receives the code and language when the editor commits them.
 * @param blockOptions.onLanguageChange Receives the selected language and current code after a language change.
 *
 * @return A syntax-highlighted code preview or a CodeMirror editor with the requested controls.
 *
 * @remarks View mode can resolve source-backed blocks through the host adapter; edit mode never commits without the caller's callback.
 *
 * @docsId code
 * @docsUseWhen Show a short literal or a copyable example that advances the reader's task.
 * @docsConstraint Use inline code for short identifiers and fenced code for examples.
 * @docsConstraint Label fenced blocks with their language.
 * @docsDo Break long chains and arguments across lines when that improves reading.
 * @docsDo Keep explanation in prose rather than making readers infer it from code.
 * @docsDont Do not fence a single short identifier.
 * @docsDont Do not escape every backtick in nested examples; use a longer outer fence.
 * @docsDont Do not add imports for built-in Docs Markdown blocks.
 * @docsDont Do not claim host support without a real endpoint.
 * @docsTip Verify source-backed values in the target host.
 * @docsDo Use a working endpoint for source-backed examples.
 * @docsDont Do not present sample endpoints as working receivers.
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-code.png | Docs Insert content menu with Code highlighted
 * @docsInsertionStep Choose + Insert content → Code.
 * @docsInsertionStep Choose the real language and enter the multiline example.
 * @docsInsertionStep Preview and copy the block to confirm the source is useful.
 * @docsSyntax
 * ```mdx
 * Use `onChange` to receive edits:
 *
 * ~~~mdx
 * <Docs mode="edit" value={value} onChange={saveValue} />
 * ~~~
 * ```
 * @docsRenderedExample
 * Use `onChange` to receive edits:
 *
 * ```mdx
 * <Docs mode="edit" value={value} onChange={saveValue} />
 * ```
 */
export function CodeBlock(
  blockOptions:
    | {
        className?: string;
        code?: unknown;
        docsSource?: boolean;
        language: string;
        source?: string;
        tone: 'edit';
        placeholder?: string;
        expandAll?: boolean;
        fullHeight?: boolean;
        languageEditable?: boolean;
        readOnly?: boolean;
        onCodeChange?: (code: string) => void;
        onCommit?: (code: string, language: string) => void;
        onLanguageChange?: (language: string, code: string) => void;
      }
    | {
        className?: string;
        code?: unknown;
        docsSource?: boolean;
        language: string;
        source?: string;
        tone: 'view';
        placeholder?: string;
      },
): JSX.Element {
  // STATES
  const src =
    blockOptions.source?.trim() ||
    (typeof blockOptions.code === 'string' && isEndpointVal(blockOptions.code)
      ? blockOptions.code.trim()
      : '');
  const locked = blockOptions.tone === 'view' || blockOptions.readOnly === true;
  const docsSrc = blockOptions.docsSource === true;
  // Keep intentional leading/trailing newlines. Stripping them here causes a
  // controlled Docs editor to undo a CodeMirror Enter transaction on rerender.
  // Portable Text `code.value` is already the authored source. Decoding escape
  // sequences here changes valid code such as `"Hello\\n"` into multiple
  // rendered lines. Only the Docs source serializer needs the legacy unwrapping.
  const code =
    typeof blockOptions.code === 'string' && !blockOptions.docsSource
      ? blockOptions.code
      : stringifyCodeValue(blockOptions.code);
  const viewCode = docsSrc
    ? code.replace(
        /<Code\b([\s\S]*?)>(?:\s*\{`((?:\\.|[^`])*)`\}\s*|\s*([\s\S]*?)\s*)<\/Code>/g,
        (_match, p, e, v) => {
          return `\n<Code${p}>\n${/* prettier-ignore */ e !== undefined ? e.replace(TerraQualityRegex.REGEX_G_REGEX_11(), '$1').replace(TerraQualityRegex.REGEX_N_G_REGEX_2(), '\n') : (v || '').trim()}\n</Code>\n`;
        },
      )
    : code;
  const [copied, setCopied] = useState(false);
  const [resCode, setResCode] = useState(() => viewCode);
  const [receivedState, setReceivedState] = useState<'error' | 'loading' | 'received'>(
    src ? 'loading' : 'received',
  );
  const [receivedErr, setReceivedErr] = useState('');
  // REFS
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const theme = useRef(new Compartment());
  /**
   * Uses the rendered Docs theme, which may be scoped below the document root.
   */
  const darkCodeTheme = (): boolean => {
    const colorScheme = host.current ? getComputedStyle(host.current).colorScheme : '';
    return colorScheme === 'dark' || (colorScheme !== 'light' && isDarkMode());
  };
  /**
   * Returns the source code snapshot used to synchronize the editor view.
   *
   * @returns Current code value supplied to the editor.
   */
  const codeVal = (): string => viewCode;
  const codeRef = useRef(resCode);
  const langRef = useRef(langOf(blockOptions.language));
  const chgRef = useRef(blockOptions.tone === 'edit' ? blockOptions.onCodeChange : undefined);
  const cmtRef = useRef(blockOptions.tone === 'edit' ? blockOptions.onCommit : undefined);
  // SYNC REFS
  chgRef.current = blockOptions.tone === 'edit' ? blockOptions.onCodeChange : undefined;
  cmtRef.current = blockOptions.tone === 'edit' ? blockOptions.onCommit : undefined;
  codeRef.current = resCode;
  langRef.current = langOf(blockOptions.language);
  // DERIVED
  const curLang = langOf(blockOptions.language);
  const expAll = 'expandAll' in blockOptions && blockOptions.expandAll === true;
  const fullHeight = blockOptions.tone === 'edit' && blockOptions.fullHeight === true;
  // RENDER HELPERS
  // EFFECTS
  useEffect(() => {
    const n = codeVal();
    if (!src) {
      setResCode(n);
      setReceivedState('received');
      setReceivedErr('');
      return;
    }
    setResCode(n);
    setReceivedState('loading');
    setReceivedErr('');
    let a = true;
    const req =
      codeSrcCache.get(src) ??
      fetch(new URL(src, window.location.origin).toString(), {
        headers: { Accept: 'application/json, text/plain, */*' },
      }).then(async (r) => {
        const text = (await r.text()).trimEnd();
        if (!r.ok) {
          throw new Error(
            (() => {
              try {
                const val = JSON.parse(text) as {
                  error?: unknown;
                };
                return typeof val.error === 'string'
                  ? val.error
                  : `Endpoint request failed: ${r.status}`;
              } catch {
                return text || `Endpoint request failed: ${r.status}`;
              }
            })(),
          );
        }
        return text;
      });
    codeSrcCache.set(src, req);
    if (codeSrcCache.size > 32 && codeSrcCache.keys().next().value !== undefined)
      codeSrcCache.delete(codeSrcCache.keys().next().value as string);
    void req.then(
      (t) => {
        if (!a) return;
        setResCode(t);
        setReceivedState('received');
      },
      (e) => {
        codeSrcCache.delete(src);
        if (!a) return;
        const msg = e instanceof Error ? e.message : 'Unable to receive the API value.';
        logErr('DocsCode', `Failed to receive ${src}`, { message: msg });
        setResCode(n);
        setReceivedErr(msg);
        setReceivedState('error');
      },
    );
    return () => {
      a = false;
    };
  }, [docsSrc, blockOptions.code, blockOptions.source, src]);
  useEffect(() => {
    let a = true;
    let aEnterHandler: ((event: KeyboardEvent) => void) | undefined;
    if (blockOptions.tone === 'edit') $hydrating.set($hydrating.get() + 1);
    const hydration = {
      finished: false,
      fallback: undefined as ReturnType<typeof setTimeout> | undefined,
      release: () => {
        if (hydration.finished) return;
        hydration.finished = true;
        if (hydration.fallback) clearTimeout(hydration.fallback);
        hydration.fallback = undefined;
        if (blockOptions.tone === 'edit') $hydrating.set(Math.max(0, $hydrating.get() - 1));
      },
    };
    hydration.fallback = setTimeout(() => hydration.release(), 3000);
    void (async () => {
      if (!host.current) return;
      const n = host.current;
      let exts: Promise<Extension[]> | Extension[] = (async (): Promise<Extension[]> => {
        const lang = langOf(langRef.current);
        if (lang === 'md' || lang === 'markdown' || lang === 'mdx') return [markdown()];
        const parser = languages.find(
          (e) =>
            e.name.toLowerCase() === lang ||
            e.extensions.some((extension) => extension.toLowerCase() === lang),
        );
        if (!parser) return [];
        try {
          return [await parser.load()];
        } catch {
          return [];
        }
      })();
      exts = await exts;
      if (!a) return;
      view.current?.destroy();
      n.replaceChildren();
      const editorView = new EditorView({
        parent: n,
        state: EditorState.create({
          doc: codeRef.current,
          extensions: [
            theme.current.of(darkCodeTheme() ? dark : light),
            drawSelection(),
            history(),
            lineNumbers(),
            indentUnit.of('\t'),
            EditorState.allowMultipleSelections.of(true),
            ...(blockOptions.placeholder ? [placeholder(blockOptions.placeholder)] : []),
            keymap.of([
              ...standardKeymap,
              ...historyKeymap,
              {
                key: 'Mod-ArrowLeft',
                run: cursorLineBoundaryBackward,
                shift: selectLineBoundaryBackward,
              },
              {
                key: 'Mod-ArrowRight',
                run: cursorLineBoundaryForward,
                shift: selectLineBoundaryForward,
              },
              {
                key: 'Mod-Shift-l',
                run: (view) => {
                  const selectedLines = new Set<number>();
                  for (const range of view.state.selection.ranges) {
                    for (
                      let line = view.state.doc.lineAt(range.from).number;
                      line <=
                      view.state.doc.lineAt(
                        range.empty ? range.to : Math.max(range.to - 1, range.from),
                      ).number;
                      line++
                    )
                      selectedLines.add(line);
                  }
                  if (
                    !selectedLines.size ||
                    (selectedLines.size === 1 &&
                      view.state.selection.ranges.length === 1 &&
                      view.state.selection.main.empty)
                  )
                    return false;
                  view.dispatch({
                    selection: EditorSelection.create(
                      Array.from(selectedLines, (line) =>
                        EditorSelection.cursor(view.state.doc.line(line).to),
                      ),
                    ),
                    scrollIntoView: true,
                    userEvent: 'select',
                  });
                  return true;
                },
              },
              { key: 'Alt-ArrowUp', run: (view) => moveLineUp(view) },
              { key: 'Alt-ArrowDown', run: (view) => moveLineDown(view) },
              { key: 'Shift-Alt-ArrowUp', run: (view) => copyLineUp(view) },
              { key: 'Shift-Alt-ArrowDown', run: (view) => copyLineDown(view) },
              indentWithTab,
            ]),
            ...(locked || src
              ? [EditorState.readOnly.of(true), EditorView.editable.of(false)]
              : []),
            ...(Array.isArray(exts) ? exts : []),
            EditorView.updateListener.of((u) => {
              const lineSet = new Set<number>();
              for (const r of u.state.selection.ranges) {
                for (
                  let n = u.state.doc.lineAt(r.from).number - 1;
                  n <= u.state.doc.lineAt(r.empty ? r.to : Math.max(r.to - 1, r.from)).number - 1;
                  n++
                )
                  lineSet.add(n);
              }
              if (lineSet.size > 1) {
                u.view.dom.setAttribute(
                  'data-docs-multicursor',
                  JSON.stringify({
                    lines: Array.from(lineSet).sort((a, b) => a - b),
                  }),
                );
              } else u.view.dom.removeAttribute('data-docs-multicursor');
              if (!u.docChanged || blockOptions.tone !== 'edit' || src || blockOptions.readOnly)
                return;
              codeRef.current = u.state.doc.toString();
              chgRef.current?.(codeRef.current);
            }),
            EditorView.domEventHandlers({
              blur: () => {
                if (blockOptions.tone !== 'edit' || blockOptions.readOnly) return;
                cmtRef.current?.(codeRef.current, langRef.current);
              },
              paste: (evt, v) => {
                if (blockOptions.tone !== 'edit' || blockOptions.readOnly) return false;
                if (!evt.clipboardData) return false;
                const html = evt.clipboardData.getData('text/html'),
                  plain = evt.clipboardData.getData('text/plain'),
                  types = Array.from(evt.clipboardData.types ?? []),
                  isVSCode = types.includes('vscode-editor-data');
                if (html && !isVSCode) {
                  const md = htmlToMd(html);
                  if (md && md !== plain) {
                    evt.preventDefault();
                    v.dispatch({
                      changes: {
                        from: v.state.selection.main.from,
                        to: v.state.selection.main.to,
                        insert: md,
                      },
                      selection: {
                        anchor: v.state.selection.main.from + md.length,
                      },
                      scrollIntoView: true,
                    });
                    return true;
                  }
                }
                if (plain) {
                  let transformed = plain,
                    changed = false;
                  if (transformed.includes('/`/`/`')) {
                    transformed = transformed.replaceAll('/`/`/`', '```');
                    changed = true;
                  }
                  if (transformed.includes('&grave;')) {
                    transformed = transformed.replaceAll('&grave;', '&amp;grave;');
                    changed = true;
                  }
                  const table = mdTableToHtml(transformed);
                  if (table) {
                    transformed = table;
                    changed = true;
                  }
                  if (changed) {
                    evt.preventDefault();
                    v.dispatch({
                      changes: {
                        from: v.state.selection.main.from,
                        to: v.state.selection.main.to,
                        insert: transformed,
                      },
                      selection: {
                        anchor: v.state.selection.main.from + transformed.length,
                      },
                      scrollIntoView: true,
                    });
                    return true;
                  }
                }
                return false;
              },
            }),
          ],
        }),
      });
      /**
       * Inserts a newline directly into CodeMirror when Enter is pressed in editable code.
       *
       * @param event Keyboard event from the active code editor.
       *
       * @returns No value; ignored keys pass through to CodeMirror's normal handlers.
       */
      const onCodeEnter = (event: KeyboardEvent): void => {
        if (event.key !== 'Enter' || blockOptions.tone !== 'edit' || blockOptions.readOnly || src)
          return;
        const aView = view.current;
        if (!aView) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const { from, to } = aView.state.selection.main;
        aView.dispatch({
          changes: { from, to, insert: '\n' },
          selection: { anchor: from + 1 },
          scrollIntoView: true,
          userEvent: 'input.type',
        });
      };
      aEnterHandler = onCodeEnter;
      editorView.contentDOM.addEventListener('keydown', onCodeEnter, true);
      view.current = editorView;
      (
        editorView.dom as HTMLDivElement & {
          cmView?: {
            view: EditorView;
          };
        }
      ).cmView = {
        view: editorView,
      };
      if (expAll) {
        expand(view.current);
        queueMicrotask(() => {
          expand(view.current);
        });
        requestAnimationFrame(() => {
          expand(view.current);
          view.current?.requestMeasure();
          setTimeout(() => {
            expand(view.current);
            view.current?.requestMeasure();
          }, 250);
        });
      } else requestAnimationFrame(() => view.current?.requestMeasure());
      if (document.fonts) {
        try {
          await document.fonts.ready;
        } catch {
          // Font readiness is an optional measurement optimization.
        }
      }
      if (a) view.current?.requestMeasure();
      hydration.release();
    })();
    return () => {
      a = false;
      hydration.release();
      if (view.current) {
        if (aEnterHandler)
          view.current.contentDOM.removeEventListener('keydown', aEnterHandler, true);
        delete (
          view.current.dom as HTMLDivElement & {
            cmView?: {
              view: EditorView;
            };
          }
        ).cmView;
      }
      view.current?.destroy();
      view.current = null;
    };
  }, [expAll, locked, blockOptions.language, blockOptions.tone, src]);
  useEffect(() => {
    return $transition.listen((i) => {
      if (!i && view.current)
        requestAnimationFrame(() => {
          if (expAll) expand(view.current);
          view.current?.requestMeasure();
          setTimeout(() => {
            if (expAll) expand(view.current);
            view.current?.requestMeasure();
          }, 250);
        });
    });
  }, [expAll]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    /**
     * Applies the active system theme to the mounted CodeMirror editor.
     */
    const sync = (): void => {
      if (!view.current) return;
      view.current.dispatch({
        effects: theme.current.reconfigure(darkCodeTheme() ? dark : light),
      });
    };
    sync();
    m.addEventListener('change', sync);
    return () => {
      m.removeEventListener('change', sync);
    };
  }, []);
  useEffect(() => {
    const n = codeVal();
    if (!view.current || view.current?.state.doc.toString() === n) return;
    view.current.dispatch({
      changes: { from: 0, to: view.current.state.doc.length, insert: n },
    });
    codeRef.current = n;
    if (expAll) expand(view.current);
    view.current.requestMeasure();
  }, [expAll, blockOptions.code]);
  useEffect(() => {
    if (!src || !view.current || view.current?.state.doc.toString() === resCode) return;
    view.current.dispatch({
      changes: { from: 0, to: view.current.state.doc.length, insert: resCode },
    });
    codeRef.current = resCode;
    if (expAll) expand(view.current);
    view.current.requestMeasure();
  }, [expAll, resCode, src]);
  useEffect(() => {
    if (!host.current || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const obs = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => view.current?.requestMeasure());
    });
    obs.observe(host.current);
    return () => {
      cancelAnimationFrame(frame);
      obs.disconnect();
    };
  }, []);
  // RENDER
  return (
    <ErrorBoundary name="CodeBlock">
      <div
        className={cn(
          'code-block relative m-0 flow-root w-full max-w-full overflow-hidden rounded-sm border border-primary-6 bg-primary-1',
          '[&_.cm-editor]:!h-auto [&_.cm-editor]:!max-h-none [&_.cm-editor]:!bg-primary-1',
          '[&_.cm-scroller]:!h-auto [&_.cm-scroller]:!max-h-none [&_.cm-scroller]:overflow-x-auto [&_.cm-scroller]:overflow-y-hidden',
          '[&_.cm-scroller]:!text-[13px] [&_.cm-scroller]:!leading-[16px]',
          '[&_.cm-content]:!my-0 [&_.cm-content]:!min-h-0 [&_.cm-content]:whitespace-pre [&_.cm-content]:break-normal',
          '[&_.cm-line]:!min-h-[16px]',
          '[&_.cm-gutters]:!border-r [&_.cm-gutters]:!border-r-primary-6 [&_.cm-gutters]:!bg-primary-1 [&_.cm-gutters]:!text-primary-10',
          '[&_.cm-gutterElement]:!font-mono [&_.cm-gutterElement]:!text-[13px] [&_.cm-gutterElement]:!tabular-nums',
          fullHeight &&
            'flex min-h-[50vh] flex-col [&_.cm-editor]:!min-h-[calc(50vh-1.75rem)] [&_.cm-scroller]:!min-h-[calc(50vh-1.75rem)]',
          'transition-all duration-200',
          blockOptions.className,
        )}
        data-docs-code-block={blockOptions.tone}
        data-docs-code-editor
        data-docs-code-source={src || 'local'}
        contentEditable={blockOptions.tone === 'edit' ? false : undefined}
        suppressContentEditableWarning
      >
        <div className="code-header flex items-center justify-between gap-2 border-b border-primary-6 bg-primary-2 px-2 py-px">
          {blockOptions.tone === 'view' ||
          !(blockOptions.tone === 'edit'
            ? blockOptions.languageEditable !== false && !src
            : false) ? (
            <p className="!my-0 text-xs font-medium text-primary-11">{langOf(curLang)}</p>
          ) : (
            <Select
              size="xs"
              value={curLang}
              onValueChange={(v) => {
                langRef.current = langOf(v);
                blockOptions.onLanguageChange?.(langRef.current, codeRef.current);
              }}
            >
              <SelectTrigger aria-label="Select code language">
                <span aria-label={curLang}>{langOf(curLang)}</span>
              </SelectTrigger>
              <SelectContent align="start">
                {(LANGS.includes(langOf(blockOptions.language) as (typeof LANGS)[number])
                  ? LANGS
                  : [...LANGS, langOf(blockOptions.language)]
                ).map((v) => (
                  <SelectItem key={v} value={v}>
                    {langOf(v)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            variant="outline"
            size="xs"
            className="aspect-square size-6"
            aria-label={copied ? 'Copied' : 'Copy'}
            title={copied ? 'Copied' : 'Copy'}
            onClick={() => {
              void navigator.clipboard.writeText(resCode).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1200);
              });
            }}
          >
            {copied ? <Checkmark aria-hidden="true" /> : <Copy aria-hidden="true" />}
          </Button>
        </div>
        <div
          {...(!src && { ref: host })}
          className={cn(
            'code-body w-full max-w-full overflow-x-auto overflow-y-hidden text-inherit',
            fullHeight && 'min-h-0 flex-1',
          )}
        >
          {src ? (
            <div
              className="min-w-0 max-w-full"
              data-docs-code-source={src}
              data-state={receivedState}
            >
              <div hidden={receivedState !== 'loading'} className="p-3">
                <BlockSkeleton source={src} />
              </div>
              <div hidden={receivedState !== 'error'}>
                <AlertError title="API value unavailable" description={receivedErr} />
              </div>
              <div
                ref={host}
                hidden={receivedState !== 'received'}
                className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
                data-docs-code-received
                data-docs-code-source={src}
                data-state={receivedState}
              />
            </div>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden">
              {
                /* prettier-ignore */ blockOptions.tone === 'view' ? (<div className='code-fallback m-0 flex max-w-full flex-col overflow-x-auto overflow-y-hidden bg-transparent p-0 text-sm leading-6' data-docs-code-fb='true'>
			{(blockOptions.tone === 'view' ? resCode.replace(TerraQualityRegex.REGEX_R_N_G_REGEX(), '\n').split('\n') : []).map((l, i) => (<div key={i} className='code-line flex min-w-full text-sm leading-6'>
					<div className='min-w-10 shrink-0 select-none border-r border-primary-6 px-2 text-right font-mono tabular-nums leading-6 text-primary-10'>{i + 1}</div>
					<span className='block whitespace-pre px-1 leading-6 text-inherit'>{l || ' '}</span>
				</div>))}
		</div>) : <div className='code-fallback m-0 max-w-full overflow-x-auto overflow-y-hidden whitespace-pre bg-transparent p-0 text-inherit' data-docs-code-fb='true'>{resCode}</div>
              }
            </div>
          )}
        </div>
      </div>
    </ErrorBoundary>
  );
}

Object.assign(BlockSkeleton, { displayName: 'DocsCodeBlockSkeleton' });

/**
 * Sanity Portable Text code-block fields used by the docs editor.
 */
/* Code block Portable Text adapters. */
type CodeBlockData = DocsBlock<'code'>;

/**
 * Renders a Docs code block from its authored block.
 *
 * @param block Authored code block containing source text, language, and optional endpoint.
 *
 * @return The authored code block and its preview.
 */
function Code({ block }: { block: CodeBlockData }): JSX.Element {
  return (
    <ErrorBoundary name="Code">
      <CodeBlock
        code={typeof block.value === 'string' ? block.value : ''}
        language={block.language ?? 'text'}
        {...(block.source !== undefined ? { source: block.source } : {})}
        tone="view"
      />
    </ErrorBoundary>
  );
}

/**
 * Adapts Portable Text's block-object contract to the code renderer.
 *
 * @param attrs DOM attributes supplied by the Portable Text renderer.
 * @param children Nested editor content associated with the code block.
 * @param node Code block fields used by either the static preview or editor.
 * @param path Portable Text path targeted by code and language edits.
 * @param readOnly Selects the static code preview when editing is disabled.
 *
 * @return The code block renderer in editable or read-only mode.
 */
export function renderCode({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<CodeBlockData>): JSX.Element {
  return readOnly ? (
    <Code block={node} />
  ) : (
    <CodeEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

/**
 * Connects the code block's local controls to its Portable Text state.
 *
 * @param attrs DOM attributes supplied by the Portable Text editor.
 * @param children Nested editor content rendered after the CodeMirror surface.
 * @param node Code block whose source, language, and endpoint are being edited.
 * @param path Portable Text path targeted by code updates.
 *
 * @return The editable code block controls.
 */
function CodeEditor({
  attributes: attrs,
  children,
  node,
  path,
}: PortableTextBlockEditorProps<CodeBlockData>): JSX.Element {
  const editor = useEditor();
  const code = node;
  const [endpoint, setEndpoint] = useState(code.source ?? '');
  const [endpointDialog, setEndpointDialog] = useState<'change' | 'receive' | null>(null);
  const boundary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!boundary.current) return;
    /**
     * Stops code-editor input and focus events from triggering the parent Portable Text editor.
     *
     * @param e DOM event originating within the code editor boundary.
     *
     * @returns No value; the event is stopped before reaching the parent editor.
     */
    const stop = (e: Event): void => e.stopPropagation();
    const es = [
      'beforeinput',
      'input',
      'keydown',
      'keyup',
      'paste',
      'copy',
      'cut',
      'focusin',
      'focusout',
      'pointerdown',
      'pointerup',
    ];
    const el = boundary.current;
    for (const e of es) el.addEventListener(e, stop);
    return () => {
      for (const e of es) el.removeEventListener(e, stop);
    };
  }, [code.source]);
  useEffect(() => {
    if (!boundary.current) return;
    const block = boundary.current as BlockTgt;
    block.__blockActions = code.source
      ? [
          {
            text: 'Change API endpoint',
            onSelect: () => setEndpointDialog('change'),
          },
          {
            text: 'Convert to local definition',
            onSelect: () => {
              const received = boundary.current?.querySelector<HTMLElement>(
                '[data-docs-code-received][data-state="received"]',
              );
              if (!received) return;
              const localCode = { ...code };
              delete localCode.source;
              editor.send({
                type: 'set',
                at: path,
                value: {
                  ...localCode,
                  language: code.language ?? 'json',
                  value: received.textContent ?? '',
                },
              });
            },
          },
        ]
      : [
          {
            text: 'Convert to received value',
            onSelect: () => setEndpointDialog('receive'),
          },
        ];
    return () => {
      delete block.__blockActions;
    };
  }, [code.language, code.source, editor, path]);
  useEffect(() => setEndpoint(code.source ?? ''), [code.source]);
  /**
   * Writes the edited code and language while preserving the current API endpoint.
   *
   * @param val New code text produced by the block editor.
   * @param lang Language label selected for syntax highlighting.
   *
   * @returns No value; sends the changed block fields to the Portable Text editor.
   */
  const update = (val: string, lang = code.language ?? 'text'): void =>
    editor.send({
      type: 'block.set',
      at: path,
      props: { language: lang, source: code.source, value: val },
    });
  return (
    <ErrorBoundary name="CodeBlock">
      <>
        <div
          {...attrs}
          ref={boundary}
          contentEditable={false}
          data-block="code"
          data-docs-editor-block="code"
        >
          <CodeBlock
            code={typeof code.value === 'string' ? code.value : ''}
            expandAll
            language={code.language ?? 'text'}
            {...(code.source !== undefined ? { source: code.source } : {})}
            tone="edit"
            onCodeChange={(v) => update(v)}
            onCommit={(v, l) => update(v, l)}
            onLanguageChange={(l, v) => update(v, l)}
          />
          {children}
        </div>
        <Dialog open={endpointDialog !== null} onOpenChange={(o) => !o && setEndpointDialog(null)}>
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>
                {endpointDialog === 'receive' ? 'Convert to received value' : 'Change API endpoint'}
              </DialogTitle>
            </DialogHeader>
            <Label htmlFor="docs-code-endpoint">API endpoint</Label>
            <Input
              id="docs-code-endpoint"
              value={endpoint}
              onChange={(e) => setEndpoint(e.currentTarget.value)}
            />
            <div className={DOCS_LAYOUT_CLASSES.dialogActions}>
              <Button variant="outline" onClick={() => setEndpointDialog(null)}>
                Cancel
              </Button>
              <Button
                disabled={!endpoint.trim()}
                onClick={() => {
                  const src = endpoint.trim();
                  if (!src) return;
                  editor.send({
                    type: 'set',
                    at: path,
                    value: {
                      ...code,
                      language: code.language ?? 'json',
                      source: src,
                      value: code.value ?? '',
                    },
                  });
                  setEndpointDialog(null);
                }}
              >
                {endpointDialog === 'receive' ? 'Receive value' : 'Change API endpoint'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    </ErrorBoundary>
  );
}

Object.assign(Code, { displayName: 'DocsCodePreview' });

Object.assign(renderCode, { displayName: 'DocsCodeRenderer' });

Object.assign(CodeEditor, { displayName: 'DocsCodeEditor' });

/**
 * Sanity Portable Text image fields authored in documentation content.
 */
/* Image blocks. */
type DocsImgBlock = DocsBlock<'docImage'>;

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
      <ErrorBoundary name="Image">
        <AlertError title="Image unavailable" description="This image block has no URL." />
      </ErrorBoundary>
    );
  return (
    <ErrorBoundary name="Image">
      <img
        src={url}
        alt={typeof block.alt === 'string' ? block.alt : ''}
        className="max-w-full"
        {...(width === undefined ? {} : { width })}
        {...(height === undefined ? {} : { height })}
      />
    </ErrorBoundary>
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
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-attachment.png | Docs Insert content menu with Add attachment highlighted
 * @docsInsertionStep Edit: choose Add attachment and select an image.
 * @docsInsertionStep Choose Visual embed and add specific alt text.
 * @docsInsertionStep Preview beside prose and confirm it loads.
 * @docsSyntax
 * ```mdx
 * This screenshot shows how headings and code appear in Docs:
 *
 * ![Docs page showing headings and a code example](/_docs/assets/consumer/1-usage/2-blocks/docs-authoring-ui.png "Rendered Docs page")
 * ```
 * @docsRenderedExample
 * This screenshot shows how headings and code appear in Docs:
 *
 * ![Docs page showing headings and a code example](/_docs/assets/consumer/1-usage/2-blocks/docs-authoring-ui.png "Rendered Docs page")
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
 * @param node Current image block data.
 * @param path Path of the image block in the document.
 *
 * @return The editable image block controls.
 */
function ImgEditor({
  attributes: attrs,
  children,
  node,
  path,
}: PortableTextBlockEditorProps<DocsImgBlock>): JSX.Element {
  const editor = useEditor();
  const url = typeof node.url === 'string' ? node.url : '';
  const alt = typeof node.alt === 'string' ? node.alt : '';
  const title = typeof node.title === 'string' ? node.title : '';
  const width = typeof node.width === 'string' || typeof node.width === 'number' ? node.width : '';
  const height =
    typeof node.height === 'string' || typeof node.height === 'number' ? node.height : '';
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
    <ErrorBoundary name="ImageBlock">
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
        <label className={`mt-4 ${FIELD_LABEL}`}>
          <span>Image URL</span>
          <Input
            className="mt-1.5"
            type="url"
            value={url}
            onChange={(e) => update('url', e.currentTarget.value)}
            placeholder="https://example.com/image.png"
          />
        </label>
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
          <label className={FIELD_LABEL}>
            <span>Alternative text</span>
            <Input
              className="mt-1.5"
              value={alt}
              onChange={(e) => update('alt', e.currentTarget.value)}
              placeholder="Describe the image"
            />
          </label>
          <label className={FIELD_LABEL}>
            <span>Caption</span>
            <Input
              className="mt-1.5"
              value={title}
              onChange={(e) => update('title', e.currentTarget.value)}
              placeholder="Optional caption"
            />
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={FIELD_LABEL}>
            <span>Width</span>
            <Input
              className="mt-1.5"
              value={width}
              onChange={(e) => update('width', e.currentTarget.value)}
              placeholder="e.g. 640px"
            />
          </label>
          <label className={FIELD_LABEL}>
            <span>Height</span>
            <Input
              className="mt-1.5"
              value={height}
              onChange={(e) => update('height', e.currentTarget.value)}
              placeholder="e.g. auto"
            />
          </label>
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
    </ErrorBoundary>
  );
}

Object.assign(Img, { displayName: 'DocsImagePreview' });

Object.assign(renderImage, { displayName: 'DocsImageRenderer' });

Object.assign(ImgEditor, { displayName: 'DocsImageEditor' });

/**
 * Converts recognized YouTube links to embed URLs and renders other sources in an iframe unchanged.
 *
 * @param block External source URL, title, and optional frame dimensions.
 *
 * @return The embedded frame, or `null` when the block has no source URL.
 */
/* Embed blocks. */
export function Embed({ block }: { block: DocsBlock<'embed'> }): JSX.Element | null {
  if (!block.src) return null;
  let embedSrc = block.src;
  try {
    const url = new URL(block.src);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId: string | undefined;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const [, route, routeId] = url.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/) ?? [];
      if (route) videoId = routeId;
      else if (url.pathname === '/watch') videoId = url.searchParams.get('v') ?? undefined;
    } else if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0];
    }
    if (videoId && /^[\w-]+$/.test(videoId)) {
      const embed = new URL(
        `https://${host === 'youtube-nocookie.com' ? 'www.youtube-nocookie.com' : 'www.youtube.com'}/embed/${videoId}`,
      );
      for (const param of ['list', 'index', 'playsinline', 'rel']) {
        const value = url.searchParams.get(param);
        if (value) embed.searchParams.set(param, value);
      }
      const time = url.searchParams.get('start') ?? url.searchParams.get('t');
      let seconds: number | undefined;
      if (time && /^\d+$/.test(time)) seconds = Number(time);
      else if (time) {
        const match = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
        if (match?.[0]) {
          const duration =
            Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
          if (duration > 0) seconds = duration;
        }
      }
      if (seconds !== undefined) embed.searchParams.set('start', String(seconds));
      embedSrc = embed.toString();
    }
  } catch {
    // Keep the source URL when it cannot be parsed.
  }
  return (
    <ErrorBoundary name="Embed">
      <iframe
        className="my-6 w-full border-0"
        src={embedSrc}
        title={block.title ?? block.src}
        style={{
          height: block.height ?? '500px',
          width: block.width ?? '100%',
        }}
      />
    </ErrorBoundary>
  );
}

Object.assign(Embed, { displayName: 'DocsEmbed' });

/**
 * Sanity Portable Text math expression block fields.
 */
/* Math blocks. */
type MathBlockData = DocsBlock<'math'>;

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
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-math.png | Docs Insert content menu with Block Math highlighted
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
  useEffect(() => {
    setVal(code);
  }, [code]);
  useEffect(() => {
    if (!ref.current || !write) return;
    (ref.current as BlockTgt).__blockActions = [
      {
        text: 'Edit Formula',
        icon: <Edit className={DOCS_LAYOUT_CLASSES.iconBeforeLabel} aria-hidden="true" />,
        onSelect: () => setOpen(true),
      },
      {
        text: `Set to ${inline ? 'Display' : 'Inline'}`,
        icon: <FunctionMath className={DOCS_LAYOUT_CLASSES.iconBeforeLabel} aria-hidden="true" />,
        onSelect: () => write(code, !inline),
      },
    ];
  }, [code, inline, write]);
  const math = createElement(inline ? 'span' : 'div', {
    className: cn('math', !inline && 'my-4 flex w-full justify-center overflow-x-auto', className),
    dangerouslySetInnerHTML: {
      __html: useMemo(() => {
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
      }, [code, inline]),
    },
  });
  if (!write) return math;
  return (
    <ErrorBoundary name="MathBlock">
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
          onClick={(e) => e.stopPropagation()}
          onInteractOutside={(e) => {
            if (
              (e.target as HTMLElement).closest(
                '[data-radix-popper-content-wrapper], [data-radix-menu-content]',
              )
            )
              e.preventDefault();
          }}
        >
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Edit LaTeX Formula</h4>
            <Textarea
              aria-label="LaTeX formula"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder="f'(x) = ..."
              className="h-32 font-mono text-xs"
            />
          </div>
          <div className={DOCS_LAYOUT_CLASSES.dialogActions}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setVal(code);
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                write(val, inline);
                setOpen(false);
              }}
            >
              Save Formula
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </ErrorBoundary>
  );
}

/**
 * Renders a Docs math block from its authored block.
 *
 * @param block Authored math block containing the expression and optional inline flag.
 *
 * @return The rendered math expression.
 */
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
 * @param mathOptions Portable Text editor attributes, nested content, math block data, and its update path.
 * @param mathOptions.attributes DOM attributes applied to the editable block container.
 * @param mathOptions.children Nested editor content rendered after the math controls.
 * @param mathOptions.node Math block whose source and display mode are edited.
 * @param mathOptions.path Portable Text path used to apply math block updates.
 *
 * @return Math expression controls and nested content connected to Portable Text updates.
 */
function MathEditor(mathOptions: PortableTextBlockEditorProps<MathBlockData>): JSX.Element {
  return <MathEditorContent {...mathOptions} editor={useEditor()} />;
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
 * Decodes Docs graph data and renders a filtered React Flow preview.
 *
 * @param diagramOptions Graph data, layout options, and presentation props for the flow canvas.
 * @param diagramOptions.className Additional classes merged into the Docs and canvas containers.
 * @param diagramOptions.nodes Serialized or typed nodes to decode and validate before rendering.
 * @param diagramOptions.edges Serialized or typed edges to decode and validate before rendering.
 * @param diagramOptions.direction Optional top-to-bottom or left-to-right graph layout.
 * @param diagramOptions.height Graph viewport height in pixels; defaults to 384 when omitted or invalid.
 * @param diagramOptions.nodeSep Optional horizontal separation between sibling nodes in the layout.
 * @param diagramOptions.rankSep Optional separation between graph ranks in the layout.
 * @param diagramOptions.proximityConnect Whether the layout may connect eligible nearby nodes automatically.
 * @param diagramOptions.showBg Whether to display the graph background grid.
 * @param diagramOptions.showCtrls Whether to display graph controls.
 *
 * @return A Docs diagram container with the validated graph and requested layout options.
 */
/* Diagram blocks. */
function NodesRenderer(
  diagramOptions: NodesProps & {
    className?: string;
  },
): JSX.Element {
  const {
    className,
    nodes: rawNodes,
    edges: rawEdges,
    direction,
    height,
    nodeSep,
    rankSep,
    proximityConnect,
    ...rest
  } = diagramOptions;
  const resolvedHeight = Number.isFinite(Number(height)) ? Number(height) : 384;
  return (
    <ErrorBoundary name="Nodes">
      <div
        className={cn(
          'block not-prose relative my-0 flow-root transition-all duration-200 [&>:first-child]:!mt-0 [&>:last-child]:!mb-0 [&_.flow-node-handle]:invisible',
          className,
        )}
        data-docs-editor-block="Nodes"
        style={{ height: resolvedHeight, width: '100%' }}
        contentEditable={false}
        suppressContentEditableWarning
      >
        <Canvas
          {...rest}
          height={resolvedHeight}
          {...(direction === undefined ? {} : { direction })}
          {...(nodeSep === undefined ? {} : { nodeSep })}
          {...(rankSep === undefined ? {} : { rankSep })}
          {...(proximityConnect === undefined ? {} : { proximityConnect })}
          nodes={decodeNodesPayload(rawNodes).filter((n): n is FlowNode => {
            if (!n || typeof n !== 'object') return false;
            const val = n as Record<string, unknown>;
            return typeof val.id === 'string' && Boolean(val.data && typeof val.data === 'object');
          })}
          edges={decodeNodesPayload(rawEdges).filter((e): e is Edge => {
            if (!e || typeof e !== 'object') return false;
            const val = e as Record<string, unknown>;
            return (
              typeof val.id === 'string' &&
              typeof val.source === 'string' &&
              typeof val.target === 'string'
            );
          })}
          className={className}
        />
      </div>
    </ErrorBoundary>
  );
}

/**
 * Renders a Portable Text nodes block through the Docs flow canvas.
 *
 * @param block Portable Text nodes block with graph data and optional layout settings.
 *
 * @return The nodes block inside its rendering error boundary.
 *
 * @docsId diagrams
 * @docsUseWhen A process, dependency, or decision is clearer as connected nodes than as a short list.
 * @docsConstraint Use a diagram only when its connections clarify the idea.
 * @docsConstraint Keep explanatory prose outside the diagram.
 * @docsConstraint In Markdown, provide valid JSON arrays for `nodes` and `edges`.
 * @docsConstraint Every edge must point to an existing source and target node.
 * @docsDo Match each node type to its role.
 * @docsDo Keep each node and edge on one line.
 * @docsDo Preview labels and connections.
 * @docsDont Do not add a diagram when it only repeats labels or a linear list.
 * @docsDont Do not point edges to missing nodes.
 * @docsDont Do not use empty node or edge arrays.
 * @docsDont Do not use a node type for the wrong role.
 * @docsTip Prefer a list for a short sequence.
 * @docsRenderKind nodes
 * @docsTip Use a table for repeated attributes.
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-nodes.png | Docs Insert content menu with Nodes highlighted
 * @docsInsertionStep Choose + Insert content → Nodes.
 * @docsInsertionStep Add nodes and connect each edge to an existing node.
 * @docsInsertionStep Preview labels and connections.
 * @docsSyntax
 * ```mdx
 * <Nodes
 *   nodes={[
 *     { "id": "edit", "type": "origin", "data": { "title": "Docs receives edit" } },
 *     { "id": "save", "type": "terminator", "data": { "title": "Host saves value" } }
 *   ]}
 *   edges={[{ "id": "edit-save", "source": "edit", "target": "save" }]}
 * />
 * ```
 * @docsRenderedExample
 * The relationship is shown as a flow: Docs receives edit → Host saves value.
 */
export function NodesBlock({ block }: { block: DocsBlock<'nodes'> }): JSX.Element {
  const height = Number(block.height);
  return (
    <ErrorBoundary name="NodesBlock">
      <NodesRenderer
        {...(block.nodes === undefined
          ? {}
          : {
              nodes: block.nodes as unknown as NonNullable<NodesProps['nodes']>,
            })}
        {...(block.edges === undefined
          ? {}
          : {
              edges: block.edges as unknown as NonNullable<NodesProps['edges']>,
            })}
        {...(block.direction === 'TB' || block.direction === 'LR'
          ? { direction: block.direction }
          : {})}
        {...(Number.isFinite(height) ? { height } : {})}
        {...(block.nodeSep === undefined ? {} : { nodeSep: block.nodeSep })}
        {...(block.proximityConnect === undefined
          ? {}
          : { proximityConnect: block.proximityConnect })}
        {...(block.rankSep === undefined ? {} : { rankSep: block.rankSep })}
        {...(typeof block.showBg === 'boolean' ? { showBg: block.showBg } : {})}
        {...(typeof block.showCtrls === 'boolean' ? { showCtrls: block.showCtrls } : {})}
        {...(typeof block.className === 'string' ? { className: block.className } : {})}
      />
    </ErrorBoundary>
  );
}

Object.assign(NodesRenderer, { displayName: 'DocsNodesRenderer' });

Object.assign(NodesBlock, { displayName: 'DocsNodesBlock' });

/**
 * Keeps unrecognized Markdown visible verbatim while turning horizontal-rule syntax into a divider.
 *
 * @param block Raw Markdown string rendered as a horizontal rule or a source-preserving code block.
 *
 * @return A divider for Markdown rules, otherwise a source-preserving Markdown code block.
 */
/* Raw Markdown blocks. */
export function Raw({ block }: { block: DocsBlock<'raw'> }): JSX.Element {
  const markdown = block.markdown ?? '';
  return (
    <ErrorBoundary name="Raw">
      {/^(?:\*(?:[\t ]*\*){2,}|-(?:[\t ]*-){2,}|_(?:[\t ]*_){2,})[\t ]*$/.test(
        markdown.replace(/\r\n?/g, '\n').trim(),
      ) ? (
        <hr
          className="my-16 h-px w-full border-0 bg-primary-6 print:hidden"
          data-docs-raw-divider
        />
      ) : (
        <CodeBlock docsSource code={markdown} language="mdx" tone="view" />
      )}
    </ErrorBoundary>
  );
}

Object.assign(Raw, { displayName: 'DocsRawMarkup' });

/**
 * Sanity Portable Text table rows and headers.
 */
/* Table blocks. */
type TableBlock = DocsBlock<'table'> & {
  header?: string;
  rows?: TableRow[];
};

/**
 * Table row fields rendered by the table block.
 */
type TableRow = {
  _key?: string;
  _type?: 'row';
  cells?: DocTableCell[];
};

/**
 * Sanity Portable Text table cell content and formatting.
 */
type TableCell = DocTableCell;

// hygiene-ignore single-use -- Keep authored key resolution separate from row and cell rendering so persisted keys have one rule.
/**
 * Reads a serialized block key or falls back to its stable row or column index.
 *
 * @param val Candidate cell or row data.
 * @param fallback Index-based key to use when the content has no string `_key`.
 *
 * @return A string suitable for React's `key` attribute.
 */
const key = (val: unknown, fallback: string): string =>
  isRec(val) && typeof val._key === 'string' ? val._key : fallback;

/**
 * Creates a compact identifier for newly inserted table content.
 *
 * @return A UUID without hyphens.
 */
const newKey = (): string => crypto.randomUUID().replaceAll('-', '');

/**
 * Creates a new table cell, with a paragraph when initial text is provided.
 *
 * @param text Optional initial cell text.
 *
 * @return Portable Text cell data with fresh keys for its nested records.
 */
const cell = (text = ''): TableCell => ({
  _key: newKey(),
  _type: 'cell',
  content: text
    ? [
        {
          _key: newKey(),
          _type: 'block',
          children: [{ _key: newKey(), _type: 'span', marks: [], text }],
          markDefs: [],
          style: 'normal',
        },
      ]
    : [],
});

/**
 * Renders a Docs table and its nested cell content.
 *
 * @param block Authored table with its heading and row/cell content.
 *
 * @return The accessible table view.
 */
function Table({ block }: { block: TableBlock }): React.JSX.Element {
  const rows = (block.rows ?? []) as TableRow[];
  /**
   * Renders the Portable Text stored in one table cell.
   *
   * @param c - Cell data, or `undefined` when the row is padded to the table width.
   *
   * @returns A nested read-only editor for populated cells, or `null` for an empty cell.
   */
  const renderCell = (c: DocTableCell | undefined): React.JSX.Element | null =>
    c ? (
      <TerraContentEditor
        content={(Array.isArray(c.content) ? c.content : []) as unknown as Content}
        docsAttachments={[]}
        nested
        readOnly
      />
    ) : null;
  return (
    <ErrorBoundary name="TableBlock">
      <section className="my-6 overflow-x-auto" data-docs-editor-block="DocsTable">
        {block.header && block.header !== 'Table' && <h3 className="sr-only">{block.header}</h3>}
        <DataTableContent
          columns={Array.from(
            {
              length: rows.reduce(
                (m, r) => Math.max(m, Array.isArray(r.cells) ? r.cells.length : 0),
                0,
              ),
            },
            (_, i) => ({
              key: String(i),
              label: renderCell(rows[0]?.cells?.[i]),
              render: (row: TableRow) => renderCell(row.cells?.[i]),
            }),
          )}
          rows={rows.slice(1)}
          rowKey={(row, i) => key(row, `${i}`)}
        />
      </section>
    </ErrorBoundary>
  );
}

/**
 * Renders editable Docs table controls and cells.
 *
 * @param attrs Attributes applied to the editor wrapper.
 * @param children Nested Portable Text content retained below the table controls.
 * @param node Current table data.
 * @param path Path of the table block in the document.
 *
 * @return The editable table controls and cells.
 */
function TableEditor({
  attributes: attrs,
  children,
  node,
  path,
}: PortableTextBlockEditorProps<TableBlock>): React.JSX.Element {
  const editor = useEditor();
  const block = node;
  const rows = block.rows ?? [];
  const colCount = Math.max(1, ...rows.map((r) => r.cells?.length ?? 0));
  /**
   * Replaces the table rows at this block's Portable Text path.
   *
   * @param nRows - Complete row list after an insertion, deletion, or cell change.
   *
   * @returns No value; the editor action writes the new rows to the block.
   */
  const update = (nRows: NonNullable<TableBlock['rows']>): void =>
    editor.send({ type: 'block.set', at: path, props: { rows: nRows } });
  return (
    <ErrorBoundary name="TableEditor">
      <section
        {...attrs}
        contentEditable={false}
        className="my-6 overflow-x-auto rounded-md border border-primary-5 p-3"
        data-block="table"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Input
            aria-label="Table heading"
            className="max-w-sm"
            value={block.header ?? ''}
            onChange={(e) =>
              editor.send({
                type: 'block.set',
                at: path,
                props: { header: e.currentTarget.value },
              })
            }
            placeholder="Table heading"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              update([
                ...rows,
                {
                  _key: newKey(),
                  _type: 'row',
                  cells: Array.from({ length: colCount }, () => cell()),
                },
              ])
            }
          >
            <Add aria-hidden="true" /> Row
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              update(
                rows.map((r) => ({
                  ...r,
                  cells: [...(r.cells ?? []), cell()],
                })),
              )
            }
          >
            <Add aria-hidden="true" /> Column
          </Button>
        </div>
        <table className="w-full border-collapse text-left">
          <tbody>
            {rows.map((r, v) => (
              <tr key={r._key}>
                {Array.from({ length: colCount }, (_cell, i) => {
                  const Tag = i === 0 ? 'th' : 'td';
                  return (
                    <Tag
                      key={r.cells?.[i]?._key ?? i}
                      className="border border-primary-5 p-1 align-top"
                    >
                      <textarea
                        aria-label={`Table cell ${v + 1}, ${i + 1}`}
                        className="min-h-10 w-full resize-y bg-transparent p-1 outline-none"
                        value={((c: TableCell | undefined) => {
                          return Array.isArray(c?.content)
                            ? c.content
                                .map((b) =>
                                  Array.isArray(b.children)
                                    ? b.children
                                        .map((c) =>
                                          'text' in c && typeof c.text === 'string' ? c.text : '',
                                        )
                                        .join('')
                                    : '',
                                )
                                .join('\n')
                            : '';
                        })(r.cells?.[i])}
                        onChange={({ currentTarget: { value: text } }) => {
                          update(
                            rows.map((r, c) => ({
                              ...r,
                              cells: Array.from({ length: colCount }, (_cell, x) => {
                                const curr = r.cells?.[x] ?? cell();
                                return c === v && x === i
                                  ? { ...curr, content: cell(text).content ?? [] }
                                  : curr;
                              }),
                            })),
                          );
                        }}
                      />
                    </Tag>
                  );
                })}
                <td className="w-9 p-1">
                  <Button
                    aria-label={`Delete row ${v + 1}`}
                    size="icon"
                    variant="ghost"
                    onClick={() => update(rows.filter((_row, i) => i !== v))}
                  >
                    <TrashCan aria-hidden="true" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {colCount > 1 && (
          <div className="mt-2 flex gap-1">
            {Array.from({ length: colCount }, (_cell, v) => (
              <Button
                key={v}
                size="xs"
                variant="ghost"
                onClick={() =>
                  update(
                    rows.map((r) => ({
                      ...r,
                      cells: (r.cells ?? []).filter((_cell, i) => i !== v),
                    })),
                  )
                }
              >
                Delete column {v + 1}
              </Button>
            ))}
          </div>
        )}
        {children}
      </section>
    </ErrorBoundary>
  );
}

/**
 * Chooses a read-only table preview or the editor-backed table controls.
 *
 * @param attrs Portable Text attributes applied to the editor wrapper.
 * @param children Nested Portable Text content retained inside the wrapper.
 * @param node Authored table block to display or edit.
 * @param path Editor path used when rows, cells, or the heading change.
 * @param readOnly Whether the workspace displays or edits this block.
 *
 * @return The table renderer in editable or read-only mode.
 *
 * @docsId tables
 * @docsUseWhen Compare repeated attributes that share meaningful columns.
 * @docsConstraint Use tables for one comparison with shared columns.
 * @docsConstraint Introduce each table and interpret it afterward.
 * @docsConstraint Add explanatory prose between adjacent tables.
 * @docsConstraint Show history once in a chronological table.
 * @docsConstraint Put useful emoji on the independent category axis.
 * @docsDont Fence source text that contains unescaped table pipes.
 * @docsDo Keep headers short and unbolded.
 * @docsDo Use structured data when host-supplied cells need rich content.
 * @docsDo Use HTML only when structure such as a caption matters.
 * @docsDont Do not scatter decorative emoji through dependent value cells.
 * @docsDont Do not use HTML for an ordinary two-column grid.
 * @docsDont Do not flatten rich Portable Text cells into prose.
 * @docsTip Check cell wrapping and scan the category axis in the rendered page.
 * @docsDo Use pipe tables for simple repeated rows.
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-table.png | Docs Insert content menu with Table highlighted
 * @docsInsertionStep Choose + Insert content → Table.
 * @docsInsertionStep Enter short headers and comparable row values.
 * @docsInsertionStep Preview cell wrapping and confirm columns compare like values.
 * @docsSyntax
 * ```mdx
 * | Stage     | Owner |
 * | --------- | ----- |
 * | 🖥️ Render | Docs  |
 * | 💾 Save   | Host  |
 * ```
 * @docsRenderedExample
 * | Stage     | Owner |
 * | --------- | ----- |
 * | 🖥️ Render | Docs  |
 * | 💾 Save   | Host  |
 */
export function renderTable({
  attributes: attrs,
  children,
  node,
  path,
  readOnly,
}: PortableTextBlockRendererProps<TableBlock>): React.JSX.Element {
  return readOnly ? (
    <Table block={node} />
  ) : (
    <TableEditor attributes={attrs} children={children} node={node} path={path} />
  );
}

Object.assign(Table, { displayName: 'DocsTablePreview' });

Object.assign(TableEditor, { displayName: 'DocsTableEditor' });

Object.assign(renderTable, { displayName: 'DocsTableRenderer' });

/**
 * Loads and renders TypeScript documentation for a selected scope.
 *
 * @param scope Package or symbol scope whose TypeScript reference entries should be loaded.
 * @param className Additional class applied to the rendered reference panel.
 *
 * @return The API reference panel, or `null` when no scope is selected.
 */
/* TypeScript documentation blocks. */
function TsDocsRenderer({
  scope,
  className,
}: {
  scope?: string;
  className?: string;
}): React.JSX.Element | null {
  const [items, setItems] = useState<TsDocsItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!scope) return;
    let a = true;
    actions.read
      .tsdocs({ scope })
      .then(
        async ({
          data: d,
          error: e,
        }: {
          data?: {
            docs?: Array<{
              slug: string;
              title: string;
              body: string;
            }>;
          } | null;
          error?: unknown;
        }) => {
          if (e || !d?.docs) throw e || new Error('Failed to fetch tsdocs');
          const docs: TsDocsItem[] = [];
          for (const entry of d.docs) {
            const { data: body, error: bodyErr } = await actions.read.source.body({
              source: entry.body,
            });
            if (bodyErr || !body) throw bodyErr || new Error(`Failed to parse ${entry.slug}`);
            docs.push({ slug: entry.slug, title: entry.title, body });
          }
          if (a) setItems(docs);
        },
      )
      .catch((e: unknown) => {
        if (a) setErr(e instanceof Error ? e.message : 'Failed to fetch tsdocs');
      });
    return () => {
      a = false;
    };
  }, [scope]);
  if (!scope) return null;
  if (err)
    return (
      <ErrorBoundary name="TsDocsRenderer">
        <AlertError title="TsDocs Error" description={err} />
      </ErrorBoundary>
    );
  if (!items)
    return (
      <ErrorBoundary name="TsDocsRenderer">
        <div
          className="h-24 w-full animate-pulse rounded-sm bg-primary-3"
          data-docs-block-skeleton
        />
      </ErrorBoundary>
    );
  if (items.length === 0)
    return (
      <ErrorBoundary name="TsDocsRenderer">
        <Empty>
          No tsdocs found for <code>{scope}</code>.
        </Empty>
      </ErrorBoundary>
    );
  return (
    <ErrorBoundary name="TsDocsRenderer">
      <div className={cn('tsdocs-wrapper max-w-none space-y-10', className)}>
        {items.length > 1 && (
          <nav aria-label="TSDocs contents">
            <ul className="m-0 list-none p-0">
              {items.map((d) => (
                <li key={d.slug}>
                  <a
                    href={`#${d.slug.replaceAll('/', '-')}`}
                    className="text-primary-9 hover:underline"
                  >
                    {d.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {items.map((d) => (
          <section key={d.slug} id={d.slug.replaceAll('/', '-')}>
            {items.length > 1 && <h2>{d.title}</h2>}
            <TerraContentEditor
              content={d.body as unknown as Content}
              docsAttachments={[]}
              nested
              readOnly
            />
          </section>
        ))}
      </div>
    </ErrorBoundary>
  );
}

/**
 * Selects the TypeScript API scope whose entries the reference renderer loads and displays.
 *
 * @param block TypeScript Docs block selecting the API scope to display.
 *
 * @return The selected API reference, or `null` when the block has no scope.
 *
 * @docsId typescript-docs
 * @docsUseWhen Readers need API details after they understand the task the API supports.
 * @docsConstraint Use an API scope the host serves.
 * @docsConstraint Explain the task and the API’s relevance before the generated reference.
 * @docsDo Name the API readers should inspect first.
 * @docsDo Confirm the selected scope exists at the published route.
 * @docsDont Use a short example for one trivial call.
 * @docsDont Do not use an empty or unavailable scope.
 * @docsTip Place the reference after its task explanation.
 * @docsRenderKind tsdocs
 * @docsEditorImage /_docs/assets/consumer/1-usage/2-blocks/insert-typescript.png | Docs Insert content menu with TypeScript docs highlighted
 * @docsInsertionStep Choose + Insert content → TypeScript docs.
 * @docsInsertionStep Choose a scope the host serves and publish it at the documented route.
 * @docsInsertionStep Preview the generated reference and verify the API scope resolves.
 * @docsSyntax
 * ```mdx
 * ## Component API
 *
 * Use this reference to check the props after reading the edit-and-save flow.
 *
 * <TsDocs scope="@terra-symposium/docs" />
 * ```
 * @docsRenderedExample
 * ## Component API
 *
 * Use this reference to check the props after reading the edit-and-save flow.
 */
export function TsDocs({ block }: { block: DocsBlock<'tsDocs'> }): React.JSX.Element | null {
  return (
    <ErrorBoundary name="TsDocs">
      <TsDocsRenderer {...(block.scope === undefined ? {} : { scope: block.scope })} />
    </ErrorBoundary>
  );
}

Object.assign(TsDocsRenderer, { displayName: 'TsDocsRenderer' });

Object.assign(TsDocs, { displayName: 'TsDocs' });

/* Block icons and Markdown image helpers. */
export const DOCS_BLOCK_ICONS = {
  accordion: AccordionIcon,
  callout: InformationSquare,
  code: CodeIcon,
  docImage: Image,
  embed: Link,
  heading: Heading,
  math: FunctionMath,
  nodes: DecisionNode,
  quiz: Catalog,
  paragraph: TextFont,
  raw: CodeIcon,
  table: TableSplit,
  tabs: WatsonHealthStackedScrolling_1,
  tsDocs: Catalog,
} as const;

/**
 * Composes a full markdown syntax block identifying an image reference.
 *
 * @param src - Direct path or remote location pointer.
 * @param alt - Descriptive accessibility text representing the image payload.
 *
 * @return Clean MD string containing image formatting descriptors.
 *
 * @remarks Strips out un-intended bracketing prior to final execution.
 */
export function toImgMd(src: string, alt = ''): string {
  return `\n![${alt.replace(/[[\]]/g, '').trim()}](<${src}>)\n`;
}

/**
 * Synthesizes a valid image alt description parsing base filename syntax.
 *
 * @param v - The target filename including extension suffixes.
 *
 * @return Normalized text title equivalent.
 *
 * @remarks Scrubs file identifiers leaving human-readable labels automatically.
 */
export function toImgAlt(v: string): string {
  return v
    .replace(/\.[^.]+$/u, '')
    .replace(TerraQualityRegex.REGEX_G_REGEX_8(), ' ')
    .trim();
}

/**
 * Lets the user select one or more published TypeDoc scopes.
 *
 * @param value Currently selected scope path, or selected paths in multiple mode.
 * @param onChange Receives the newly selected path or path list.
 * @param className Additional classes applied to the selector trigger or inline surface.
 * @param variant Chooses a dialog-based selector or an inline tree.
 * @param multiple Allows selecting a set of TypeDoc scopes.
 *
 * @return The TypeDoc selector populated from the host's available paths.
 *
 * @remarks Scope data is loaded through the host `tsdocs` action and filtered locally as the user types.
 */
export function TsDocsSelect({
  value,
  onChange,
  className,
  variant = 'dialog',
  multiple = false,
}: {
  value?: string | string[];
  onChange: (val: string | string[]) => void;
  className?: string;
  variant?: 'dialog' | 'inline';
  multiple?: boolean;
}): React.JSX.Element {
  // STATES
  const [scopes, setScopes] = useState<
    {
      path: string;
      type: 'folder' | 'file';
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  // EFFECTS
  useEffect(() => {
    let a = true;
    actions.read
      .tsdocs({})
      .then(
        ({
          data: d,
          error: err,
        }: {
          data?: {
            scopes?: typeof scopes;
          } | null;
          error?: unknown;
        }) => {
          if (err) throw err;
          if (a && d?.scopes) setScopes(d.scopes);
        },
      )
      .catch((e: unknown) => {
        logErr('TsDocsSelect', 'Failed to fetch scopes', e);
      })
      .finally(() => {
        if (a) setLoading(false);
      });
    return () => {
      a = false;
    };
  }, []);
  const selSet = useMemo(
    () =>
      new Set<string>(
        multiple
          ? Array.isArray(value)
            ? value
            : value
              ? [value]
              : []
          : value && typeof value === 'string'
            ? [value]
            : [],
      ),
    [value, multiple],
  );
  const visibleScopes = useMemo(() => {
    if (!search.trim())
      return scopes.filter((s) => {
        const parts = s.path.split('/');
        parts.pop();
        let cur = '';
        for (const p of parts) {
          cur = cur ? `${cur}/${p}` : p;
          if (!expanded.has(cur)) return false;
        }
        return true;
      });
    return scopes.filter((s) => s.path.toLowerCase().includes(search.toLowerCase()));
  }, [scopes, expanded, search]);
  // RENDER HELPERS
  /**
   * Renders the TypeDoc scope tree.
   *
   * @return The scope tree.
   */
  const renderTree = (): React.JSX.Element => (
    <div className="flex flex-col gap-0.5">
      {visibleScopes.map((s) => {
        const isFolder = s.type === 'folder',
          isSearching = !!search.trim(),
          depth = isSearching ? 0 : s.path.split('/').length - 1;
        const isExpanded = expanded.has(s.path),
          isSel = selSet.has(s.path);
        return (
          <div key={s.path} className="flex w-full items-center">
            <div style={{ width: `${depth * 1.25}rem` }} className="shrink-0" />
            {!isSearching && (
              <button
                type="button"
                aria-label={
                  isExpanded
                    ? `Collapse ${s.path.split('/').pop() ?? 'folder'}`
                    : `Expand ${s.path.split('/').pop() ?? 'folder'}`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((p) => {
                    const n = new Set(p);
                    if (n.has(s.path)) n.delete(s.path);
                    else n.add(s.path);
                    return n;
                  });
                }}
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded text-primary-10 transition-colors hover:bg-primary-3 hover:text-primary-12',
                  !isFolder && 'invisible',
                )}
              >
                {isFolder &&
                  (isExpanded ? (
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  ))}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (multiple) {
                  const n = new Set(selSet);
                  if (n.has(s.path)) n.delete(s.path);
                  else n.add(s.path);
                  onChange(Array.from(n));
                } else {
                  onChange(s.path);
                  setDialogOpen(false);
                }
              }}
              className={cn(
                'flex w-full min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-primary-3',
                isSel ? 'bg-primary-4 font-medium text-primary-12' : 'text-primary-11',
                isSearching && 'ml-1',
              )}
            >
              {isFolder ? (
                <Folder className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Doc className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">
                {isSearching ? s.path : s.path.split('/').pop()}
              </span>
              {multiple && isSel && (
                <Checkmark className="size-4 shrink-0 text-primary-12" aria-hidden="true" />
              )}
            </button>
          </div>
        );
      })}
      {scopes.length === 0 && !loading && <Empty variant="padded">No TypeDoc entries found.</Empty>}
      {scopes.length > 0 && visibleScopes.length === 0 && <SearchEmpty query={search} />}
    </div>
  );
  const TriggerDiv = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    (p, r) => (
      <div
        ref={r}
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={dialogOpen}
        aria-label="Select TSDocs scope"
        onKeyDown={(e) => {
          p.onKeyDown?.(e);
          if (!e.defaultPrevented && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            p.onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
          }
        }}
        {...p}
        className={cn(
          'flex min-h-9 w-full cursor-pointer items-center justify-start rounded-md border border-primary-6 bg-transparent px-3 py-2 text-xs shadow-sm transition-colors hover:bg-primary-3 focus:outline-none focus:ring-1 focus:ring-ring',
          multiple && selSet.size > 0 ? 'h-auto flex-wrap gap-1.5' : '',
          p.className,
        )}
      >
        {loading ? (
          <span className="text-primary-11">Loading scopes...</span>
        ) : selSet.size > 0 ? (
          Array.from(selSet).map((s) => (
            <span
              key={s}
              className="flex cursor-default items-center gap-1 rounded bg-primary-5 px-1.5 py-0.5 text-[10px] font-medium text-primary-12"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              {s.split('/').pop()}
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remove ${s.split('/').pop() ?? s}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (multiple) {
                    const n = new Set(selSet);
                    n.delete(s);
                    onChange(Array.from(n));
                  } else onChange('');
                }}
              >
                <Close className="size-2.5" aria-hidden="true" />
              </Button>
            </span>
          ))
        ) : (
          <span className="text-primary-11">Select scope...</span>
        )}
      </div>
    ),
  );
  TriggerDiv.displayName = 'TriggerDiv';
  // RENDER
  if (variant === 'inline')
    return (
      <ErrorBoundary name="TsDocsSelect">
        <Popover
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o);
            if (!o) setSearch('');
          }}
        >
          <PopoverTrigger asChild>
            <TriggerDiv className={className} />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[var(--radix-popover-trigger-width)] p-0"
            style={{ width: 'var(--radix-popover-trigger-width)' }}
          >
            <div className="border-b border-primary-6 p-1">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-9"
                  aria-hidden="true"
                />
                <Input
                  autoFocus
                  placeholder="Search scopes..."
                  aria-label="Search scopes"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                  className="h-8 border-none bg-transparent pl-9 text-xs shadow-none focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="max-h-60 flex-1 overflow-y-auto p-1">{renderTree()}</div>
          </PopoverContent>
        </Popover>
      </ErrorBoundary>
    );
  return (
    <ErrorBoundary name="TsDocsSelect">
      <div className={cn('w-full', className)}>
        <TriggerDiv
          onClick={() => {
            setDialogOpen(true);
          }}
        />
        <Dialog
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o);
            if (!o) setSearch('');
          }}
        >
          <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Select TSDocs Scope</DialogTitle>
              <DialogDescription>Choose a specific file or an entire directory.</DialogDescription>
            </DialogHeader>
            <div className="px-1 pb-2">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-9"
                  aria-hidden="true"
                />
                <Input
                  autoFocus
                  placeholder="Search folders and files..."
                  aria-label="Search folders and files"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                  className="pl-9 focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-1 pb-4">{renderTree()}</div>
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  setDialogOpen(false);
                }}
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  );
}
