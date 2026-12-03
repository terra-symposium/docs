/**
 * site/src/components/RepositoryMdxComponents.tsx
 * Adapters for the Docs block syntax used inside repository-authored MDX.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { DocsRichBlock, CodeBlock, NodesBlock } from '../../../dist/lib/components/docs/blocks.js';
import type { ComponentType, ReactNode } from 'react';

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

type MdxProps = Record<string, unknown> & { children?: ReactNode };

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

export function DocsCallout({ kind, title, children }: MdxProps) {
  const safeKind = asText(kind).replace(/[^a-z0-9-]/gi, '') || 'note';
  return (
    <aside className={`callout ${safeKind}`} data-docs-aside={safeKind}>
      <strong className="title">{asText(title) || safeKind}</strong>
      <div className="flow copy">{children}</div>
    </aside>
  );
}

export function DocsAccordion({ title, children }: MdxProps) {
  return (
    <details className="docs-markdown-accordion">
      <summary className="docs-markdown-accordion-trigger">
        {asText(title) || 'Details'}
        <span className="docs-markdown-accordion-icon" aria-hidden="true">
          ⌄
        </span>
      </summary>
      <div className="docs-markdown-accordion-content docs-block-stack">{children}</div>
    </details>
  );
}

export function DocsTab({ title, children }: MdxProps) {
  return <DocsAccordion title={title}>{children}</DocsAccordion>;
}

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

export function Code({ children, language, ...props }: MdxProps) {
  const code =
    typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : '';
  return <CodeBlock code={code} language={asText(language) || 'text'} tone="view" {...props} />;
}

export function Embed({ src, title }: MdxProps) {
  const href = asText(src);
  return href ? (
    <iframe
      title={asText(title) || 'Embedded content'}
      src={href}
      loading="lazy"
      sandbox="allow-scripts allow-same-origin allow-popups"
    />
  ) : (
    <p>Embed URL unavailable</p>
  );
}

export function DocsBlock({ data }: MdxProps) {
  try {
    const block = JSON.parse(asText(data)) as Record<string, unknown>;
    return <DocsRichBlock block={block as never} />;
  } catch {
    return <p role="alert">Invalid Docs block data.</p>;
  }
}

export function DocsMath({ code, inline }: MdxProps) {
  return (
    <DocsRichBlock
      block={{ _type: 'math', code: asText(code), inline: inline === true } as never}
    />
  );
}

function UnsupportedDocsComponent({ name }: { name: string }) {
  return <CodeBlock code={`<${name} />`} language="mdx" tone="view" />;
}

export function Form() {
  return <UnsupportedDocsComponent name="Form" />;
}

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
