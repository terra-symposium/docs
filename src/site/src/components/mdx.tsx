/**
 * src/site/src/components/mdx.tsx
 * Repository MDX renderers, demos, and static browser enhancements.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { quizDemoLeaf, quizDemoResponse } from './quiz-demo-fixture.js';
import { validateNodesBlockData } from '../../../../dist/lib/lib/runtime/nodes.js';
import { calloutHue, calloutHueStyle, calloutVariant } from '../../../../dist/lib/components/docs/blocks/index.js';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';
import { Alert, Button, Checkbox, CodeBlock as StylingCodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockFooter, CodeBlockHeader, CodeBlockTitle } from '@terra-symposium/styling/ui';
import { CheckmarkFilled, Copy, WarningAltFilled } from '@carbon/icons-react';
import { ErrBoundary as DocsStaticErrorBoundary } from '@terra-symposium/boundaries/react';
import { DocsSiteIsland } from './DocsSiteIsland.js';
import { CalloutIcon, CodeBlock, DocsRichBlock, NodesBlock } from '../../../../dist/lib/components/docs/blocks/index.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../../../dist/lib/lib/docs/layout-classes.js';

// TYPES
import type { ComponentType, ReactNode, JSX } from 'react';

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

// @terra-test-source docs.site.mdx.as-text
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

// @terra-test-source docs.site.mdx.as-json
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

// @terra-test-source docs.site.mdx.callout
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
    <Alert
      className={DOCS_LAYOUT_CLASSES.calloutSurface}
      data-callout-hue={calloutHue(safeKind) ?? 'neutral'}
      data-docs-aside={safeKind}
      role="note"
      style={calloutHueStyle(safeKind)}
      variant={calloutVariant(safeKind)}
    >
      <CalloutIcon kind={safeKind} />
      <strong data-docs-callout-title="">{asText(title) || (safeKind === 'note' ? 'Note' : safeKind)}</strong>
      <div className={DOCS_LAYOUT_CLASSES.flowingCopy}>{children}</div>
    </Alert>
  );
}

// @terra-test-source docs.site.mdx.accordion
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
    <details className="docs-accordion-item group border-t border-primary-6">
      <summary className="my-0 flex cursor-pointer list-none items-center justify-between gap-2 py-1.5 font-semibold text-primary-12 hover:underline focus-visible:outline-2 focus-visible:outline-primary-9 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        {asText(title) || 'Details'}
        <span className="flex-none transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
          ⌄
        </span>
      </summary>
      <div className="w-full min-w-0 pb-2">{children}</div>
    </details>
  );
}

// @terra-test-source docs.site.mdx.nodes
// hygiene-ignore single-use -- Register the node renderer under the MDX tag name in the exported component map.
/**
 * Renders a diagram from JSON-encoded node and edge props.
 *
 * @param nodes - JSON-encoded nodes for the diagram.
 * @param edges - JSON-encoded edges for the diagram.
 * @param height - Diagram canvas height.
 * @param props - Additional serialized block properties.
 *
 * @return Docs node block renderer.
 */
export function Nodes({ nodes, edges, height, ...props }: MdxProps) {
  const block = { _type: 'nodes', nodes: asJson(nodes), edges: asJson(edges), height, ...props };
  const issue = validateNodesBlockData(block.nodes, block.edges);
  if (issue) {
    console.error(`[Docs] ${issue}`);
    return <NodesErrFallback issue={issue} />;
  }
  return <div data-docs-node-block={JSON.stringify(block)} className="my-4 w-full" style={{ height: Number(block.height) || 384 }} />;
}

// @terra-test-source docs.site.mdx.nodes-error-fallback
/**
 * Renders a readable validation error for an authored diagram.
 *
 * @param issue Validation error to display.
 *
 * @return Accessible diagram error message.
 */
function NodesErrFallback({ issue }: { issue: string }) {
  return (
    <div className="my-4 rounded border border-destructive-7 p-3 text-sm text-destructive-11" data-docs-node-error="true" role="alert">
      {issue}
    </div>
  );
}

// @terra-test-source docs.site.mdx.code
// hygiene-ignore single-use -- Register the code renderer under the MDX tag name in the exported component map.
/**
 * Renders a fenced MDX code block through the Docs code renderer.
 *
 * @param children - Code text emitted by the MDX compiler.
 * @param src - Explicit code source when supplied by the author.
 * @param lang - Optional source language label.
 *
 * @return Docs code block renderer.
 */
export function Code({ children, code: src, language: lang }: MdxProps) {
  const code = asText(src) || (typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : '');
  const codeLang = asText(lang) || 'text';
  return (
    <div data-docs-code-hydrate={JSON.stringify({ code, language: codeLang })}>
      <StaticCodeBlock code={code} language={codeLang} />
    </div>
  );
}

// @terra-test-source docs.site.mdx-embed.render
// hygiene-ignore single-use -- Register the embed renderer under the MDX tag name in the exported component map.
/**
 * Embeds an external MDX URL in a lazy-loading frame.
 *
 * @param src - URL to embed.
 * @param title - Accessible frame title.
 * @param width - Optional frame width.
 * @param height - Optional frame height.
 *
 * @return Iframe or a message when the URL is missing.
 */
export function Embed({ src, title, width, height }: MdxProps) {
  const href = asText(src);
  return href ? (
    <iframe
      className="my-6 w-full border-0"
      title={asText(title) || 'Embedded content'}
      src={href}
      loading="lazy"
      sandbox={href.split(HygieneRegex.REGEX_PATTERN_REGEX_4(), 1)[0]?.toLowerCase().endsWith('.pdf') ? undefined : 'allow-scripts allow-same-origin allow-popups'}
      style={{ width: asText(width) || '100%', height: asText(height) || '500px' }}
    />
  ) : (
    <p>Embed URL unavailable</p>
  );
}

// @terra-test-source docs.site.mdx.docs-block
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

// @terra-test-source docs.site.mdx.math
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

// @terra-test-source docs.site.mdx.unsupported-renderer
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

// @terra-test-source docs.site.mdx.form-fallback
// hygiene-ignore single-use -- Register the unsupported form renderer under the MDX tag name in the exported component map.
/**
 * Provides source-visible output for unsupported form embeds.
 *
 * @return Code block showing the unsupported Form component.
 */
export function Form() {
  return <UnsupportedDocsComponent name="Form" />;
}

// @terra-test-source docs.site.mdx.emails-fallback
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
  Nodes,
  Code,
  Embed,
  Form,
  Emails,
};

// @terra-test-source docs.site.static-code.copy
/**
 * Renders static Markdown fences with the shared Styling code block controls.
 *
 * @param code Source text to display and copy.
 * @param lang Source language label.
 *
 * @return Shared read-only code block with clipboard feedback.
 */
export function StaticCodeBlock({ code, language: lang }: { code: string; language: string }): JSX.Element {
  const lines = code.split('\n').length;
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied' | 'failed'>('idle');

  const copyLabel = copyState === 'failed' ? 'Copy failed' : copyState === 'copied' ? 'Copied code' : copyState === 'copying' ? 'Copying code' : 'Copy code';

  return (
    <StylingCodeBlock variant="primary-tonal" data-docs-code-enhanced="true">
      <CodeBlockHeader>
        <CodeBlockTitle>{lang}</CodeBlockTitle>
        <CodeBlockActions>
          <Button
            type="button"
            size="icon"
            variant="primary-ghost"
            className="mt-0 text-inherit"
            aria-label={copyLabel}
            title={copyLabel}
            disabled={copyState === 'copying'}
            onClick={
              // @terra-test-source docs.site.static-code.copy-action
              async (): Promise<void> => {
                setCopyState('copying');
                try {
                  await navigator.clipboard.writeText(code);
                  setCopyState('copied');
                } catch {
                  setCopyState('failed');
                }
              }
            }
          >
            {copyState === 'failed' ? (
              <WarningAltFilled className="size-4" aria-hidden="true" />
            ) : copyState === 'copied' ? (
              <CheckmarkFilled className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
          </Button>
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers>{code}</CodeBlockContent>
      <CodeBlockFooter>
        Read only · {lines} {lines === 1 ? 'line' : 'lines'}
      </CodeBlockFooter>
    </StylingCodeBlock>
  );
}

const markdown = quizDemoLeaf.markdown;

// @terra-test-source docs.site.quiz-demo.component
/**
 * A package-safe interactive demo for the host-configurable leaf quiz flow.
 *
 * @param base - Native site deployment base.
 * @return The published Docs workspace showing the deterministic, host-configured interactive quiz demo.
 */
export function QuizDemo({ base = '/' }: { base?: string }) {
  const path = `${base.replace(/\/$/, '')}/quiz-demo/`;
  return (
    <DocsSiteIsland
      title="Docs quiz demo"
      description="The published Docs workspace with sample leaf quiz generation."
      hue={145}
      trees={[
        {
          id: 'course',
          title: 'Course',
          branches: [
            {
              id: 'lessons',
              title: 'Lessons',
              leaves: [
                {
                  id: quizDemoLeaf.id,
                  title: quizDemoLeaf.title,
                  href: path,
                  description: 'The routing leaf shared with the quiz browser tests.',
                },
              ],
            },
          ],
        },
      ]}
      currentPath={path}
      rootPath={path}
      homeHref={base}
      searchBase={base}
      staticContent
      markdown={markdown}
      renderContent={<p className="leading-7">{markdown.split('\n\n', 1)[0] ?? markdown}</p>}
      quiz={{
        toolbar: true,
        // @terra-test-source docs.site.quiz-demo.generate
        generate: (v) =>
          Promise.resolve({
            title: `${quizDemoResponse.title} · sample`,
            questions: Array.from(
              { length: v.count },
              // @terra-test-source docs.site.quiz-demo.questions
              (_, i) => ({
                ...(quizDemoResponse.questions.find(
                  // @terra-test-source docs.site.quiz-demo.question-type
                  (c) => c.type === v.types[i % v.types.length],
                ) ?? quizDemoResponse.questions[0]),
              }),
            ),
          }),
      }}
    />
  );
}

// @terra-test-source docs.site.static-code.enhance
/**
 * Replaces authored Markdown fences with the shared Styling code block component.
 *
 * @param root - Document subtree whose code blocks need enhancement.
 *
 * @return Nothing; matching code blocks are enhanced in place.
 */
export function enhanceStaticCodeBlocks(root: ParentNode = document): void {
  for (const mount of root.querySelectorAll<HTMLElement>('[data-docs-code-hydrate]:not([data-docs-code-hydrated])')) {
    try {
      const props = JSON.parse(mount.dataset.docsCodeHydrate ?? '') as { code: string; language: string };
      mount.dataset.docsCodeHydrated = 'true';
      hydrateRoot(
        mount,
        <DocsStaticErrorBoundary name="Static code">
          <StaticCodeBlock code={props.code} language={props.language} />
        </DocsStaticErrorBoundary>,
      );
    } catch {
      mount.dataset.docsCodeHydrated = 'error';
    }
  }
  for (const pre of root.querySelectorAll<HTMLPreElement>('.prose pre.astro-code:not([data-docs-code-enhanced])')) {
    const raw = {
      language: pre.dataset.language || pre.querySelector('code')?.className.match(/language-([\w-]+)/)?.[1] || 'text',
      code: pre.querySelector('code')?.textContent ?? pre.textContent ?? '',
    };
    const mount = document.createElement('div');
    pre.replaceWith(mount);
    createRoot(mount).render(
      <DocsStaticErrorBoundary name="Static code">
        <StaticCodeBlock code={raw.code} language={raw.language} />
      </DocsStaticErrorBoundary>,
    );
  }
}

// @terra-test-source docs.site.mdx.task-checkboxes
/**
 * Replaces GFM task-list inputs with the shared Styling checkbox.
 *
 * @param root Document subtree whose task inputs need enhancement.
 */
export function enhanceStaticTaskCheckboxes(root: ParentNode = document): void {
  for (const input of root.querySelectorAll<HTMLInputElement>('.contains-task-list input[type="checkbox"], li.task-list-item > input[type="checkbox"]')) {
    const mount = document.createElement('span');
    mount.className = 'mr-2 inline-flex size-4 shrink-0 align-middle';
    mount.dataset.docsTaskCheckbox = 'true';
    input.replaceWith(mount);
    createRoot(mount).render(
      <DocsStaticErrorBoundary name="Static task checkbox">
        <Checkbox
          checked={input.checked}
          aria-disabled="true"
          tabIndex={-1}
          aria-label={input.checked ? 'Completed item' : 'Incomplete item'}
          className="pointer-events-none aria-disabled:opacity-100"
        />
      </DocsStaticErrorBoundary>,
    );
  }
}

// @terra-test-source docs.site.mdx.enhance-nodes
/**
 * Mounts authored diagrams in the browser, where React Flow can measure its canvas.
 *
 * @param root Document subtree containing authored diagrams.
 */
export function enhanceStaticNodes(root: ParentNode = document): void {
  for (const mount of root.querySelectorAll<HTMLElement>('[data-docs-node-block]:not([data-docs-node-mounted])')) {
    try {
      const block = JSON.parse(mount.dataset.docsNodeBlock ?? '') as Record<string, unknown>;
      const issue = validateNodesBlockData(block.nodes, block.edges);
      if (issue) {
        console.error(`[Docs] ${issue}`);
        mount.dataset.docsNodeMounted = 'error';
        mount.removeAttribute('role');
        createRoot(mount).render(
          <DocsStaticErrorBoundary name="Static diagram error">
            <NodesErrFallback issue={issue} />
          </DocsStaticErrorBoundary>,
        );
        continue;
      }
      mount.dataset.docsNodeMounted = 'true';
      mount.removeAttribute('role');
      mount.removeAttribute('aria-label');
      createRoot(mount).render(
        <DocsStaticErrorBoundary name="Static diagram">
          <NodesBlock block={block as never} />
        </DocsStaticErrorBoundary>,
      );
    } catch (err) {
      console.error('[Docs] Diagram data could not be loaded.', err);
      mount.dataset.docsNodeMounted = 'error';
      mount.removeAttribute('role');
      createRoot(mount).render(
        <DocsStaticErrorBoundary name="Static diagram error">
          <NodesErrFallback issue="Diagram data could not be loaded. Check the Nodes JSON arrays." />
        </DocsStaticErrorBoundary>,
      );
    }
  }
}

// @terra-test-source docs.site.static-tabs.activate
/**
 * Activates an authored Markdown tab and its associated panel without a React island.
 *
 * @param trigger - Tab selected by the reader.
 */
function activateStaticTab(trigger: HTMLButtonElement): void {
  const tablist = trigger.closest('[role="tablist"]');
  if (!tablist) return;
  for (const tab of tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
    const selected = tab === trigger;
    tab.setAttribute('aria-selected', String(selected));
    tab.setAttribute('tabindex', selected ? '0' : '-1');
    tab.dataset.state = selected ? 'active' : 'inactive';
    const panelId = tab.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) continue;
    panel.hidden = !selected;
    panel.setAttribute('data-state', selected ? 'active' : 'inactive');
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    // @terra-test-source docs.site.static-tabs.click
    (e) => {
      if (!(e.target instanceof Element)) return;
      const trigger = e.target.closest<HTMLButtonElement>('[role="tab"]');
      if (trigger) activateStaticTab(trigger);
    },
  );

  document.addEventListener(
    'keydown',
    // @terra-test-source docs.site.static-tabs.keydown
    (e) => {
      if (!(e.target instanceof HTMLButtonElement) || e.target.getAttribute('role') !== 'tab') return;
      const tablist = e.target.closest('[role="tablist"]');
      if (!tablist) return;
      const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      const curr = tabs.indexOf(e.target);
      const nextIndex =
        e.key === 'ArrowRight' ? (curr + 1) % tabs.length : e.key === 'ArrowLeft' ? (curr - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (nextIndex < 0 || !tabs[nextIndex]) return;
      e.preventDefault();
      tabs[nextIndex].focus();
      activateStaticTab(tabs[nextIndex]);
    },
  );

  enhanceStaticCodeBlocks();
  enhanceStaticTaskCheckboxes();
  enhanceStaticNodes();
  new MutationObserver(
    // @terra-test-source docs.site.static-code.observe
    () => {
      enhanceStaticCodeBlocks();
      enhanceStaticTaskCheckboxes();
      enhanceStaticNodes();
    },
  ).observe(document.body, {
    childList: true,
    subtree: true,
  });
  document.documentElement.dataset.docsStaticEnhancements = 'ready';
}
