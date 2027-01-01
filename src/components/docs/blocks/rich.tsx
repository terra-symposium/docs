/**
 * src/components/docs/blocks/rich.tsx
 * Recursive rich Portable Text rendering for Docs content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { docsValToMd, mdToDocsVal } from '../../../lib/docs/markdown-model.js';
import katex from 'katex';
import { calloutHue, calloutHueStyle, calloutVariant } from './callout.js';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';
import { Alert } from '@terra-symposium/styling/ui';
import { CalloutIcon } from './callout.js';
import { BlockGuidance } from '../guidance.js';
import { CodeBlock } from './code.js';
import { DataTableContent } from '@terra-symposium/styling/ui';
import { DocsBlocks, DocsMd } from '../view.js';
import { NodesBlock } from './nodes.js';
import { QuizBlock } from '../quiz.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../lib/docs/layout-classes.js';
import { DOCS_BLOCK_TYPES } from '../../../lib/docs/block-types.js';

// TYPES
import type { DocsBlockOpts, DocsBlockType, RichBlock } from '../../../lib/types.js';
import type { JSX, ReactNode } from 'react';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Extracts display text recursively from strings, arrays, and rich-content fields.
 *
 * @param v String, array, or nested rich-content value to convert to display text.
 *
 * @returns Plain text with array entries joined by spaces.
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
 * Accepts safe web, mail, telephone, and relative destinations while rejecting other protocols.
 *
 * @param val Candidate URL, including a permitted relative URL.
 *
 * @returns The original non-empty URL string when its resolved protocol is allowed, otherwise `undefined`.
 */
function sUrl(val: unknown): string | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  try {
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(new URL(val, 'https://docs.invalid').protocol) ? val : undefined;
  } catch {
    return undefined;
  }
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Renders a Portable Text block with its style, decorators, links, lists, and inline math.
 *
 * @param b Text block and its optional children, marks, and link definitions.
 *
 * @returns A semantic heading, paragraph, list, blockquote, or inline-content element.
 */
function PortableTextBlockView({ block: b }: { block: RichBlock }): JSX.Element {
  const style = typeof b.style === 'string' ? b.style : 'normal';
  // prettier-ignore
  const Tag = HygieneRegex.REGEX_H_2_6_REGEX().test(style)
    ? (style as 'h2' | 'h3' | 'h4' | 'h5' | 'h6')
    : style === 'blockquote' ? 'blockquote'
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
    const mem = child as Record<string, unknown>;
    if (mem._type === 'math') return <DocsRichBlock key={key} block={mem as RichBlock} />;
    if (mem._type !== 'span') return null;
    let n: ReactNode = (typeof mem.text === 'string' ? mem.text : '').split('\n').flatMap((l, i) => (i ? [<br key={`${key}-br-${i}`} />, l] : [l]));
    for (const mark of Array.isArray(mem.marks) ? mem.marks : []) {
      if (typeof mark !== 'string') continue;
      if (mark === 'strong') n = <strong key={`${key}-strong`}>{n}</strong>;
      else if (mark === 'em') n = <em key={`${key}-em`}>{n}</em>;
      else if (mark === 'underline') n = <u key={`${key}-underline`}>{n}</u>;
      else if (mark === 'strike-through') n = <del key={`${key}-strike`}>{n}</del>;
      else if (mark === 'code') n = <code key={`${key}-code`}>{n}</code>;
      else {
        const href = sUrl((Array.isArray(b.markDefs) ? b.markDefs : []).find((d) => d && typeof d === 'object' && typeof d._key === 'string' && d._key === mark)?.href);
        // prettier-ignore
        if (href) n = <a key={`${key}-link`} href={href}>{n}</a>;
      }
    }
    return <span key={key}>{n}</span>;
  };
  const rendered = (Array.isArray(b.children) ? b.children : []).map((c, i) => renderPortableTextChild(c, `portable-${i}`));
  // prettier-ignore
  if (b.listItem === 'bullet')return <ul><li>{rendered}</li></ul>;
  // prettier-ignore
  if (b.listItem === 'number') return <ol><li>{rendered}</li></ol>;
  return <Tag {...(typeof b.id === 'string' ? { id: b.id } : {})}>{rendered}</Tag>;
}

/**
 * Recursively renders nested rich content, falling back to Markdown or readable text for unknown shapes.
 *
 * @param val Nested Docs value, block, Markdown string, or scalar content.
 * @param opts Optional feature flags passed into nested Markdown and block rendering.
 *
 * @returns Rendered child nodes for the nested value.
 */
function NestedContent({ value: val, options: opts }: { value: unknown; options?: DocsBlockOpts | undefined }): JSX.Element {
  if (Array.isArray(val))
    return val.every((v) => v && typeof v === 'object' && typeof v._type === 'string') ? (
      <DocsBlocks blocks={val as RichBlock[]} options={opts} />
    ) : (
      <>
        {val.map((m, i) => (
          <NestedContent key={i} value={m} options={opts} />
        ))}
      </>
    );
  if (!val || typeof val !== 'object') return typeof val === 'string' ? <DocsMd markdown={val} options={opts} /> : <>{text(val)}</>;
  const mem = val as RichBlock;
  if (mem._type === 'block') return <PortableTextBlockView block={mem} />;
  if (mem._type === 'tabs' || mem._type === 'accordion') {
    // Existing Portable Text records live in consumer-owned stores. Convert those records at the
    // ingestion boundary; all newly authored groups and all visible output use Markdown + DocsMarkdown.
    return <DocsMd markdown={docsValToMd([mem] as unknown as Parameters<typeof docsValToMd>[0])} options={opts} />;
  }
  if (typeof mem._type === 'string' && DOCS_BLOCK_TYPES.includes(mem._type as DocsBlockType)) return <DocsRichBlock block={mem} options={opts} />;
  if (Array.isArray(mem.content) && mem.content.length) return <NestedContent value={mem.content} options={opts} />;
  if (typeof mem.markdown === 'string') return <DocsMd markdown={mem.markdown} options={opts} />;
  return <>{text(mem)}</>;
}

/**
 * Read-only rendering for every reusable Docs member. Unknown data stays in the value.
 *
 * @param b Rich block value to render, including its type-specific fields.
 * @param opts Optional rich-block feature flags for nested content.
 *
 * @returns The read-only React representation of one structured Docs block.
 *
 * @docsId embeds-and-custom-blocks
 * @docsPageSlug embeds
 * @docsPageSlug custom-blocks
 * @docsPageTitle custom-blocks | Custom blocks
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
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-attachment.png | Docs Insert content menu with Add attachment highlighted
 * @docsInsertionStep Choose Add attachment and select an authorized file.
 * @docsInsertionStep Choose Visual embed or link to the file.
 * @docsInsertionStep Verify Markdown embed access in the target host.
 * @docsSyntax
 * ```mdx
 * The reader needs the related guide in place:
 *
 * <Embed src="/0-consumer/1-authoring/0-tree/" title="Tree" />
 * ```
 * @docsRenderedExample
 * The reader needs the Tree reference in place:
 */
export function DocsRichBlock({ block: b, options: opts }: { block: RichBlock; options?: DocsBlockOpts | undefined }): JSX.Element {
  switch (b._type) {
    case 'blockGuidance': {
      const entry = opts?.blockGuidanceEntries?.[text(b.id)];
      return entry && typeof entry === 'object' ? (
        <BlockGuidance entry={entry as Parameters<typeof BlockGuidance>[0]['entry']} base={opts?.basePath ?? '/'} />
      ) : (
        <p role="alert">No generated block guidance is available for “{text(b.id)}”.</p>
      );
    }
    case 'block':
      return <PortableTextBlockView block={b} />;
    case 'table': {
      const rows = (Array.isArray(b.rows) ? b.rows : []).map((row) =>
        row && typeof row === 'object' && Array.isArray((row as Record<string, unknown>).cells) ? ((row as Record<string, unknown>).cells as unknown[]) : [],
      );
      return (
        <section data-docs-editor-block="DocsTable">
          {text(b.header) && text(b.header) !== 'Table' && <h3 className="sr-only">{text(b.header)}</h3>}
          <DataTableContent
            columns={Array.from({ length: rows.reduce((width, row) => Math.max(width, row.length), 0) }, (_, i) => ({
              key: String(i),
              label: <NestedContent value={rows[0]?.[i]} options={opts} />,
              render: (row: unknown[]) => <NestedContent value={row[i]} options={opts} />,
            }))}
            rows={rows.slice(1)}
            variant="default"
          />
        </section>
      );
    }
    case 'callout': {
      const content = Array.isArray(b.content) ? (b.content as RichBlock[]) : [];
      const kind = text(b.kind).toLowerCase().replace(HygieneRegex.REGEX_A_Z0_9_GI_REGEX(), '') || 'note';
      return (
        <Alert
          className={DOCS_LAYOUT_CLASSES.calloutSurface}
          data-callout-hue={calloutHue(kind) ?? 'neutral'}
          data-docs-aside={kind}
          role="note"
          style={calloutHueStyle(kind)}
          variant={calloutVariant(kind)}
        >
          <CalloutIcon kind={kind} />
          <strong data-docs-callout-title="">{text(b.title) || (kind === 'note' ? 'Note' : kind)}</strong>
          <div className={DOCS_LAYOUT_CLASSES.flowingCopy}>
            <NestedContent value={content.length ? content : typeof b.markdown === 'string' ? b.markdown : ''} options={opts} />
          </div>
        </Alert>
      );
    }
    case 'code':
      return <CodeBlock code={text(b.value)} language={text(b.language) || 'text'} tone="view" />;
    case 'docImage':
      return sUrl(b.url) ? (
        <figure>
          <img src={sUrl(b.url)} alt={text(b.alt)} />
        </figure>
      ) : (
        <p>Image URL unavailable</p>
      );
    case 'embed':
      return sUrl(b.src) ? (
        <iframe title={text(b.title) || 'Embedded content'} src={sUrl(b.src)} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" />
      ) : (
        <p>Embed URL unavailable</p>
      );
    case 'math': {
      const code = text(b.code);
      const html = katex.renderToString(code, {
        displayMode: !b.inline,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
      return b.inline ? (
        <span className="math overflow-x-auto" aria-label={code} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="math overflow-x-auto" aria-label={code} dangerouslySetInnerHTML={{ __html: html }} />
      );
    }
    case 'nodes': {
      return <NodesBlock block={b as Parameters<typeof NodesBlock>[0]['block']} />;
    }
    case 'raw': {
      const markdown = text(b.markdown);
      if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(markdown.trim())) return <hr data-docs-raw-divider />;
      return <CodeBlock code={markdown} language="text" tone="view" />;
    }
    case 'tsDocs':
      return (
        <section className="tsdocs">
          <strong>TypeScript: {text(b.scope)}</strong>
          {b.markdown && <p>{text(b.markdown)}</p>}
        </section>
      );
    case 'quiz':
      return b.data !== undefined ? (
        <QuizBlock data={b.data} renderMd={(markdown) => <DocsBlocks blocks={mdToDocsVal(markdown, opts) as RichBlock[]} {...(opts ? { options: opts } : {})} />} />
      ) : (
        <QuizBlock />
      );
    default:
      return (
        <div data-unsupported-block={b._type}>
          <CodeBlock code={b.markdown ?? JSON.stringify(b)} language="text" tone="view" />
        </div>
      );
  }
}
