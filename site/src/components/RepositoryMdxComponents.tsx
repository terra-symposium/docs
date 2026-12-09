/**
 * site/src/components/RepositoryMdxComponents.tsx
 * Adapters for the Docs block syntax used inside repository-authored MDX.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { Alert, AlertTitle } from '@terra-symposium/styling/ui';
import { CalloutIcon, calloutVariant, CodeBlock, DocsRichBlock, NodesBlock } from '../../../dist/lib/components/docs/blocks/index.js';

// TYPES
import type { ComponentType, ReactNode } from 'react';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Shared input shape for repository-authored MDX components.
 */
type MdxProps = Record<string, unknown> & { children?: ReactNode };

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Returns authored MDX values only when they are strings.
 *
 * @param val - Untrusted value from an MDX attribute.
 *
 * @return The string value, or an empty string for other inputs.
 */
function asText(val: unknown): string {
  return typeof val === 'string' ? val : '';
}

/**
 * Parses JSON-authored MDX props while preserving non-JSON values.
 *
 * @param val - Untrusted MDX attribute value.
 *
 * @return Parsed JSON for string inputs, or the original value otherwise.
 */
function asJson(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val) as unknown;
  } catch {
    return val;
  }
}

// hygiene-ignore single-use -- Register the callout renderer under the MDX tag name in the exported component map.
/**
 * Renders an accessible callout from repository-authored MDX.
 *
 * @param kind - Callout kind used to select its visual treatment.
 * @param title - Optional heading shown before the callout body.
 * @param children - Callout body content.
 *
 * @return Accessible aside containing the title and body.
 */
export function DocsCallout({ kind, title, children }: MdxProps) {
  const safeKind = asText(kind).replace(/[^a-z0-9-]/gi, '') || 'note';
  return (
    <Alert className="my-0 flow-root" data-docs-aside={safeKind} role="note" variant={calloutVariant(safeKind)}>
      <CalloutIcon kind={safeKind} />
      <AlertTitle>{asText(title) || (safeKind === 'note' ? 'Note' : safeKind)}</AlertTitle>
      <div className="flow copy">{children}</div>
    </Alert>
  );
}

/**
 * Renders expandable MDX content using native disclosure semantics.
 *
 * @param title - Summary text for the disclosure.
 * @param children - Content shown when expanded.
 *
 * @return Native details element containing the expandable content.
 */
export function DocsAccordion({ title, children }: MdxProps) {
  return (
    <details className="docs-accordion-item group border-t border-primary-6 [&>*]:!my-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1.5 font-semibold text-primary-12 hover:underline focus-visible:outline-2 focus-visible:outline-primary-9 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        {asText(title) || 'Details'}
        <span className="flex-none transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
          ⌄
        </span>
      </summary>
      <div className="w-full min-w-0 pb-2">{children}</div>
    </details>
  );
}

// hygiene-ignore single-use -- Register the tab renderer under the MDX tag name in the exported component map.
/**
 * Renders one MDX tab as a disclosure section in the static site.
 *
 * @param title - Tab title displayed as the disclosure summary.
 * @param children - Content of the tab.
 *
 * @return Disclosure section representing the tab.
 */
export function DocsTab({ title, children }: MdxProps) {
  return <DocsAccordion title={title}>{children}</DocsAccordion>;
}

// hygiene-ignore single-use -- Register the node renderer under the MDX tag name in the exported component map.
/**
 * Renders a diagram from JSON-encoded node and edge props.
 *
 * @param nodes - JSON-encoded nodes for the diagram.
 * @param edges - JSON-encoded edges for the diagram.
 * @param props - Additional serialized block properties.
 *
 * @return Docs node block renderer.
 */
export function Nodes({ nodes, edges, ...props }: MdxProps) {
  return (
    <NodesBlock
      block={
        {
          _type: 'nodes',
          nodes: asJson(nodes),
          edges: asJson(edges),
          ...props,
        } as never
      }
    />
  );
}

// hygiene-ignore single-use -- Register the code renderer under the MDX tag name in the exported component map.
/**
 * Renders a fenced MDX code block through the Docs code renderer.
 *
 * @param children - Code text emitted by the MDX compiler.
 * @param lang - Optional source language label.
 * @param props - Additional code block presentation props.
 *
 * @return Docs code block renderer.
 */
export function Code({ children, language: lang, ...props }: MdxProps) {
  // hygiene-ignore single-use -- Normalize MDX children before passing them to the code block renderer.
  const code = typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : '';
  return <CodeBlock code={code} language={asText(lang) || 'text'} tone="view" {...props} />;
}

// hygiene-ignore single-use -- Register the embed renderer under the MDX tag name in the exported component map.
/**
 * Embeds an external MDX URL in a sandboxed lazy-loading frame.
 *
 * @param src - URL to embed.
 * @param title - Accessible frame title.
 *
 * @return Sandboxed iframe or a message when the URL is missing.
 */
export function Embed({ src, title }: MdxProps) {
  const href = asText(src);
  return href ? <iframe title={asText(title) || 'Embedded content'} src={href} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups" /> : <p>Embed URL unavailable</p>;
}

// hygiene-ignore single-use -- Register the serialized-block renderer under the MDX tag name in the exported component map.
/**
 * Renders a serialized Docs block, with a readable fallback for invalid data.
 *
 * @param data - JSON-serialized Docs block.
 *
 * @return Rendered block or an alert when the payload is invalid.
 */
export function DocsBlock({ data }: MdxProps) {
  try {
    return <DocsRichBlock block={JSON.parse(asText(data)) as never} />;
  } catch {
    return <p role="alert">Invalid Docs block data.</p>;
  }
}

// hygiene-ignore single-use -- Register the math renderer under the MDX tag name in the exported component map.
/**
 * Renders a Docs math block from MDX source and its inline flag.
 *
 * @param code - TeX source.
 * @param inline - Whether to render the expression inline.
 *
 * @return Docs math block renderer.
 */
export function DocsMath({ code, inline }: MdxProps) {
  return <DocsRichBlock block={{ _type: 'math', code: asText(code), inline: inline === true } as never} />;
}

/**
 * Displays unsupported repository MDX components as source code.
 *
 * @param name - Component name that could not be rendered.
 *
 * @return Code block showing the original component tag.
 */
function UnsupportedDocsComponent({ name }: { name: string }) {
  return <CodeBlock code={`<${name} />`} language="mdx" tone="view" />;
}

// hygiene-ignore single-use -- Register the unsupported form renderer under the MDX tag name in the exported component map.
/**
 * Provides source-visible output for unsupported form embeds.
 *
 * @return Code block showing the unsupported Form component.
 */
export function Form() {
  return <UnsupportedDocsComponent name="Form" />;
}

// hygiene-ignore single-use -- Register the unsupported email renderer under the MDX tag name in the exported component map.
/**
 * Provides source-visible output for unsupported email embeds.
 *
 * @return Code block showing the unsupported Emails component.
 */
export function Emails() {
  return <UnsupportedDocsComponent name="Emails" />;
}

export const REPOSITORY_MDX_COMPONENTS: Record<string, ComponentType<MdxProps>> = {
  DocsAccordion,
  DocsBlock,
  DocsCallout,
  DocsMath,
  DocsTab,
  Nodes,
  Code,
  Embed,
  Form,
  Emails,
};
