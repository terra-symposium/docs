/**
 * src/components/workspace/static.tsx
 * Adapts host navigation and content for static Docs workspace rendering.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { applyHue } from '@terra-symposium/styling';
import { docsHueStyle } from '../../lib/docs/hue-style.js';
import { downloadMdFile, editedMdSrc, mdDownloadName, siteImageUrls, splitMdSrc } from '../../lib/docs/local-markdown.js';
import { docsValToMd, mdToDocsVal } from '../../lib/docs/markdown-model.js';
import { document } from '../../lib/workspace/editor-dom.js';
import { $surfaceReady, useTransitionState } from '../../lib/workspace/state.js';
import { useEffect, useRef, useState, isValidElement } from 'react';

// COMPONENTS
import * as HygieneRegex from '../../lib/regex.mjs';
import { Fragment } from 'react';
import { DocsMd } from '../docs/view.js';
import { ErrBoundary } from '@terra-symposium/boundaries/react';
import { Button, CodeBlock, CodeBlockContent } from '@terra-symposium/styling/ui';
import { DocsWorkspace } from './hosted.js';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';

// TYPES
import type { JSX, ReactNode } from 'react';
import type { DocsHostAdapter, DocsHostAttch, DocsHostTreeNode } from '../../lib/types.js';
import type { DocsAttachment, DocsLeaf, DocsSection, DocsTree } from '../../lib/types.js';
import type { DocsNavNode, QuizDocument, QuizConfig } from '../../lib/types.js';

/*//////////////////////////////////////////////////
STATIC WORKSPACE HELPERS
//////////////////////////////////////////////////*/

/**
 * Matches surrounding slashes when normalizing a storage path.
 *
 * @return A regular expression used to remove leading and trailing slashes.
 */
const G_REGEX = () => HygieneRegex.REGEX_G_REGEX_35();
const SHARED_REGEX = HygieneRegex.REGEX_PATTERN_REGEX_3();

/**
 * Converts a title or identifier into the stable path segment used by the workspace.
 *
 * @param val Title or identifier to normalize.
 *
 * @return A lowercase hyphenated slug, or `index` when no characters remain.
 */
const slug = (val: string): string => val.trim().toLowerCase().replace(HygieneRegex.REGEX_A_Z0_9_G_REGEX(), '-').replace(HygieneRegex.REGEX_G_REGEX_20(), '') || 'index';
/**
 * Normalizes a route for comparison while preserving its fragment identifier.
 *
 * @param val Route or URL returned by the host.
 *
 * @return Path and fragment without a trailing path slash, or the original value if parsing fails.
 */
const routeKey = (val: string): string => {
  try {
    const url = new URL(val, 'http://docs.local');
    return `${url.pathname.replace(SHARED_REGEX, '') || '/'}${url.hash}`;
  } catch {
    return val;
  }
};
/**
 * Checks whether a Docs leaf owns a route or one of its nested subpages.
 *
 * @param leafRoute Canonical route for the leaf that owns the page content.
 * @param requestedRoute Route requested by the browser or workspace navigation.
 *
 * @return Whether the requested route matches the leaf route or a descendant path.
 */
const routeOwnsPath = (leafRoute: string, requestedRoute: string): boolean => {
  const leaf = routeKey(leafRoute).split('#', 1)[0] ?? '';
  const requested = routeKey(requestedRoute).split('#', 1)[0] ?? '';
  return requested === leaf || requested.startsWith(`${leaf.replace(SHARED_REGEX, '')}/`);
};
/**
 * Converts a route or URL into the key used by the local Docs content store.
 *
 * @param val Route or URL for a Docs leaf.
 *
 * @return Storage key without surrounding slashes, defaulting to `index.mdx` on an empty path.
 */
const storageKey = (val: string): string => {
  try {
    const url = new URL(val, 'http://docs.local');
    return (url.pathname.replace(G_REGEX(), '') || 'index.mdx') + url.hash;
  } catch {
    return val.replace(G_REGEX(), '') || 'index.mdx';
  }
};
// hygiene-ignore single-use -- This documented adapter separates host navigation shape conversion from workspace rendering.
/**
 * Converts the host's nested navigation nodes into Docs trees and leaf records.
 *
 * @param nodes Navigation roots supplied by the host site.
 *
 * @return Trees that preserve the source branches and include only linked leaves.
 */
function sectsFromNav(nodes: DocsNavNode[]): DocsSection[] {
  /**
   * Converts a linked navigation node to a Docs leaf while ignoring non-link groups.
   *
   * @param n Navigation node to map.
   *
   * @return Leaf metadata when the node has an `href`, otherwise `null`.
   */
  const toLeaf = (n: DocsNavNode): DocsLeaf | null =>
    n.href
      ? {
          ...(n.id ? { id: n.id } : {}),
          ...(n.path ? { path: n.path } : {}),
          title: n.title,
          href: n.href,
          ...(n.description ? { description: n.description } : {}),
          ...(n.hue !== undefined ? { hue: n.hue } : {}),
          ...(n.updatedAt ? { updatedAt: n.updatedAt } : {}),
          ...(n.attachments ? { attachments: n.attachments } : {}),
        }
      : null;
  return nodes.map((s) => {
    const children = s.children ?? [];
    const groups: DocsSection['groups'] = [];
    let pages: DocsLeaf[] = [];
    for (const c of children) {
      if (c.children?.length) {
        if (pages.length) {
          groups.push({ title: 'Pages', leaves: pages });
          pages = [];
        }
        groups.push({
          ...c,
          leaves: c.children.map(toLeaf).filter((leaf): leaf is DocsLeaf => leaf !== null),
        });
      } else {
        const leaf = toLeaf(c);
        if (leaf) pages.push(leaf);
      }
    }
    if (pages.length) groups.push({ title: 'Pages', leaves: pages });
    return {
      ...(s.id ? { id: s.id } : {}),
      ...(s.path ? { path: s.path } : {}),
      ...(s.hue !== undefined ? { hue: s.hue } : {}),
      title: s.title,
      groups: children.length
        ? groups
        : [
            {
              title: s.title,
              leaves: [s].map(toLeaf).filter((leaf): leaf is DocsLeaf => leaf !== null),
            },
          ],
    };
  });
}
// Static content rendering
/**
 * Checks whether React children contain a node that can produce visible output.
 *
 * @param c React children supplied by an Astro slot or host component.
 *
 * @return Whether rendering the children can produce visible content.
 */
function hasRenderableChildren(c: ReactNode): boolean {
  if (c === null || c === undefined || typeof c === 'boolean' || c === '') return false;
  if (Array.isArray(c)) return c.some(hasRenderableChildren);
  if (isValidElement(c)) {
    if (c.type === Fragment || typeof c.type === 'string') return hasRenderableChildren((c.props as { children?: ReactNode }).children);
  }
  return true;
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Signals that static content is visible after the workspace transition completes.
 *
 * @param children Markdown or MDX content to reveal when the workspace is ready.
 *
 * @return The content fragment after marking the view surface as ready.
 */
function StaticContentSlot({ children }: { children: ReactNode }): JSX.Element {
  // hygiene-ignore single-use -- React Hook values must be captured before the effect dependency array; inlining the hook would violate Hook ordering.
  const transition = useTransitionState();
  useEffect(() => {
    $surfaceReady.set('view');
    document.dispatchEvent(new Event('docs:surface-ready'));
  }, [transition]);
  return <>{children}</>;
}
/**
 * Adapts a host's local Markdown pages to the original, read-only Docs workspace.
 *
 * @param title Site title shown in the Docs workspace.
 * @param homeHref URL opened by the workspace's home navigation.
 * @param desc Description shown with the site title.
 * @param pageTitle Title of the page selected for the current route.
 * @param pageDesc Description of the selected page.
 * @param hue Theme hue used to color the workspace.
 * @param nodes Host navigation tree used when `trees` is not supplied.
 * @param trees Structured navigation trees supplied by the host.
 * @param sections Legacy navigation shape accepted for existing hosts.
 * @param currentPath Current browser path used to select the displayed leaf.
 * @param rootPath Base path for routes within the documentation site.
 * @param markdown Markdown source for the selected page.
 * @param srcMarkdown Original Markdown source retained for downloads.
 * @param srcPath Original filename used for downloaded Markdown.
 * @param content Portable Text content supplied for the selected page.
 * @param blockGuidanceEntries Generated block reference content for Docs Markdown.
 * @param attachments Attachment metadata for the selected page.
 * @param updatedAt Fallback update timestamp when the selected leaf has none.
 * @param renderContent Host-rendered page content that replaces Markdown rendering.
 * @param children Host-rendered page content supplied as a React child.
 * @param staticContent Whether the host supplies content that is ready to display.
 * @param quiz Optional quiz workflow configuration supplied by the static host.
 *
 * @return The Docs workspace configured for read-only navigation and page viewing.
 */
// Static workspace entry point
export function DocsStaticWorkspace({
  title,
  homeHref = '/',
  description: desc,
  pageTitle,
  pageDescription: pageDesc,
  hue,
  nodes = [],
  trees,
  sections: sects,
  currentPath: currPath,
  rootPath = '/',
  markdown: md = '',
  sourceMarkdown: srcMd,
  sourcePath: srcPath,
  content,
  blockGuidanceEntries,
  attachments: attchs = [],
  updatedAt,
  renderContent,
  children,
  staticContent = false,
  quiz,
  authoredQuiz,
  readmeAsIndex = false,
}: {
  title: string;
  homeHref?: string;
  description?: string;
  pageTitle?: string;
  pageDescription?: string;
  hue?: number | null;
  nodes?: DocsNavNode[];
  trees?: DocsTree[];
  /**
   * Legacy navigation sections retained for hosts that have not migrated to trees. @deprecated Use trees.
   */
  sections?: DocsSection[];
  currentPath: string;
  rootPath?: string;
  markdown?: string;
  /**
   * Original repository source, including frontmatter and relative asset paths.
   */
  sourceMarkdown?: string;
  /**
   * Original repository filename used for the download.
   */
  sourcePath?: string;
  content?: unknown;
  /** Authored question bank loaded from the current leaf's sibling `quiz.json`. */
  authoredQuiz?: QuizDocument;
  blockGuidanceEntries?: Record<string, unknown>;
  attachments?: DocsAttachment[];
  updatedAt?: string;
  renderContent?: ReactNode;
  children?: ReactNode;
  staticContent?: boolean;
  readmeAsIndex?: boolean;
  /**
   * Optional ephemeral quiz flow backed by the static host's server endpoint.
   */
  quiz?: QuizConfig;
}): JSX.Element {
  const [edited, setEdited] = useState<{
    markdown: string;
    title: string;
    description?: string;
  } | null>(null);
  const themeScope = useRef<HTMLDivElement>(null);
  useEffect(() => setEdited(null), [currPath, srcMd, md]);
  const origSrc = srcMd ?? md;
  const srcBody = splitMdSrc(edited?.markdown ?? origSrc).body;
  const workspaceSects: DocsSection[] = trees ? trees.map(({ branches, ...tree }) => ({ ...tree, groups: branches })) : (sects ?? sectsFromNav(nodes));
  const currKey = routeKey(currPath);
  const allLeaves = workspaceSects.flatMap((s, v) =>
    s.groups.flatMap((group, i) =>
      group.leaves.map((leaf, j) => ({
        section: s,
        group,
        leaf,
        sectionIndex: v,
        groupIndex: i,
        leafIndex: j,
      })),
    ),
  );
  const a =
    allLeaves.find((i) => routeKey(i.leaf.href) === currKey) ??
    allLeaves.filter((i) => routeOwnsPath(i.leaf.href, currPath)).sort((l, r) => routeKey(r.leaf.href).length - routeKey(l.leaf.href).length)[0] ??
    allLeaves.find((i) => routeKey(i.leaf.href) === routeKey(rootPath)) ??
    allLeaves[0];
  const docPath = a?.leaf.href ?? currPath;
  let pageHue = hue;
  for (const node of [a?.section, a?.group, a?.leaf]) if (typeof node?.hue === 'number' || node?.hue === null) pageHue = node.hue;
  const siteRoot = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('[data-docs-site-root]');
  useEffect(() => {
    const scope = themeScope.current;
    if (pageHue === undefined || !scope) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = () => {
      applyHue(pageHue);
      if (siteRoot) applyHue(pageHue, siteRoot);
      applyHue(pageHue, scope);
    };
    media.addEventListener('change', updateTheme);
    updateTheme();
    return () => {
      media.removeEventListener('change', updateTheme);
    };
  }, [pageHue, siteRoot]);
  const initialTitle = pageTitle ?? a?.leaf.title ?? title;
  const effectivePageDesc = edited?.description ?? pageDesc ?? a?.leaf.description;
  const docContent = edited ? mdToDocsVal(srcBody) : Array.isArray(content) ? content : mdToDocsVal(srcBody);
  const mdSrc = edited?.markdown.trim() ? srcBody : md.trim() ? md : Array.isArray(content) ? docsValToMd(content as Parameters<typeof docsValToMd>[0]) : '';
  const viewMarkdown = readmeAsIndex ? withoutLeadingDuplicateTitle(mdSrc, initialTitle) : mdSrc;
  // hygiene-ignore single-use -- Resolve asset URLs before choosing the render fallback; moving this call into the edited branch would defer source validation.
  const editedPreview = srcPath ? siteImageUrls(srcBody, srcPath, rootPath) : srcBody;
  const markdownOpts = {
    ...(blockGuidanceEntries ? { blockGuidanceEntries } : {}),
  };
  const contentSlot =
    (edited ? <DocsMd markdown={readmeAsIndex ? withoutLeadingDuplicateTitle(editedPreview, initialTitle) : editedPreview} options={markdownOpts} /> : undefined) ??
    renderContent ??
    (hasRenderableChildren(children) ? children : undefined) ??
    (mdSrc ? <DocsMd markdown={viewMarkdown} options={markdownOpts} /> : undefined);
  const readyContent = contentSlot !== undefined || staticContent ? <StaticContentSlot key={currPath}>{contentSlot ?? null}</StaticContentSlot> : undefined;
  const tree: DocsHostTreeNode[] = workspaceSects.map((s) => {
    const sectionId = s.id ?? slug(s.title);
    return {
      type: 'branch',
      origName: sectionId,
      title: s.title,
      path: s.path ?? sectionId,
      ...(s.hue !== undefined ? { hue: s.hue } : {}),
      url: s.groups[0]?.leaves[0]?.href ?? rootPath,
      permission: 'read',
      children: s.groups.map((g) => {
        const groupKey = `${sectionId}/${g.id ?? slug(g.title)}`;
        return {
          type: 'branch',
          origName: g.id ?? groupKey,
          title: g.title,
          path: g.path ?? groupKey,
          ...(g.hue !== undefined ? { hue: g.hue } : {}),
          permission: 'read',
          children: g.leaves.map((l) => ({
            type: 'leaf',
            origName: l.id ?? `${groupKey}/${slug(l.title)}`,
            path: l.path ?? storageKey(l.href),
            url: l.href,
            permission: 'read',
            ...l,
          })),
        };
      }),
    };
  });
  /**
   * Resolves a host route or storage path to the matching leaf, falling back to the current page.
   *
   * @param reqPath Route or content-store path requested by the host.
   *
   * @return Matching leaf metadata, the current page for an empty path, or `undefined`.
   */
  const leafForPath = (reqPath?: string): DocsLeaf | undefined => {
    if (!reqPath) return a?.leaf;
    const reqRoute = routeKey(reqPath);
    const reqStoragePath = storageKey(reqPath);
    return (
      allLeaves.find((i) => routeKey(i.leaf.href) === reqRoute || storageKey(i.leaf.path ?? i.leaf.href) === reqStoragePath)?.leaf ??
      allLeaves.filter((i) => routeOwnsPath(i.leaf.href, reqPath)).sort((l, r) => routeKey(r.leaf.href).length - routeKey(l.leaf.href).length)[0]?.leaf
    );
  };
  // hygiene-ignore single-use -- Materialize attachment records before the host adapter and render branch consume them.
  const hostAttchs: DocsHostAttch[] = (a?.leaf.attachments ?? attchs).map((i, v) => ({
    id: String(v),
    name: i.title,
    path: i.href,
    ...(i.type ? { type: i.type } : {}),
    ...(i.size !== undefined ? { size: i.size } : {}),
  }));
  // hygiene-ignore single-use -- Assemble the typed host adapter before handing it to the workspace render boundary.
  const host: DocsHostAdapter = {
    navigationMode: 'document',
    capabilities: {
      read: true,
      write: true,
      navigationWrite: false,
      reorder: false,
      attachments: false,
      export: false,
      history: false,
      publish: false,
    },
    rootPath,
    homePath: homeHref,
    siteTitle: title,
    hue: pageHue ?? null,
    ...(desc ? { siteDescription: desc } : {}),
    /**
     * Builds a leaf URL from the tree, branch, and leaf identifiers supplied by the workspace.
     *
     * @param treeId Tree identifier from the route state.
     * @param branchId Optional branch identifier within the tree.
     * @param leafId Optional leaf identifier within the group.
     *
     * @return The matching page URL, or `rootPath` when no page matches.
     */
    buildRoute(treeId, branchId, leafId) {
      return (
        allLeaves.find(
          (i) =>
            (i.section.id ?? slug(i.section.title)) === treeId &&
            (branchId === undefined || (i.group.id ?? slug(i.group.title)) === branchId) &&
            (leafId === undefined || (i.leaf.id ?? slug(i.leaf.title)) === leafId),
        )?.leaf.href ?? rootPath
      );
    },
    /**
     * Resolves a page URL into the route identifiers used by the workspace.
     *
     * @param val Page URL selected by the host or Docs navigation.
     *
     * @return Matching tree, branch, and leaf identifiers with the canonical pathname.
     */
    resolveRoute(val) {
      const match =
        allLeaves.find((i) => routeKey(i.leaf.href) === routeKey(val)) ??
        allLeaves.filter((i) => routeOwnsPath(i.leaf.href, val)).sort((l, r) => routeKey(r.leaf.href).length - routeKey(l.leaf.href).length)[0];
      if (!match)
        return {
          treeId: '',
          targetId: '',
          pathname: routeKey(val),
        };
      return {
        treeId: match.section.id ?? slug(match.section.title),
        branchId: match.group.id ?? slug(match.group.title),
        leafId: match.leaf.id ?? slug(match.leaf.title),
        targetId: match.leaf.id ?? slug(match.leaf.title),
        pathname: match.leaf.href,
      };
    },
    /**
     * Makes a relative path root-relative while preserving absolute URLs and paths.
     *
     * @param path Route or asset path requested by a Docs action.
     *
     * @return The original absolute path or a path prefixed by the host root.
     */
    routePath(path) {
      if (/^(?:https?:)?\/\//i.test(path) || path.startsWith('/')) return path;
      return `${rootPath.replace(SHARED_REGEX, '')}/${path}`;
    },
    /**
     * Handles local reads and downloads the edited Markdown when a leaf is saved.
     *
     * @param op Read operation requested by a Docs workspace feature.
     * @param input Optional operation-specific path or list request.
     *
     * @return Read data for supported operations or an error for unsupported operations.
     */
    async invoke<T = unknown>(
      op: import('../../lib/types.js').DocsActionOperation,
      input?: unknown,
    ): Promise<{
      data?: T;
      error?: unknown;
    }> {
      let data: unknown;
      if (op === 'read.doc.list') {
        const req = input as { type?: string; path?: string } | undefined;
        if (req?.type === 'nav') data = tree;
        else if (req?.type === 'folderEntries') {
          const folder = (req.path ?? '').replace(G_REGEX(), '');
          data = allLeaves.filter((i) => !folder || (i.leaf.path ?? i.leaf.href).replace(/^\/+/, '').startsWith(`${folder}/`)).map((i) => i.leaf.path ?? i.leaf.href);
        } else data = [];
      } else if (op === 'read.doc.get') {
        const sel = leafForPath((input as { path?: string } | undefined)?.path) ?? a?.leaf;
        if (sel && typeof window !== 'undefined' && !routeOwnsPath(sel.href, currPath)) {
          window.location.assign(sel.href);
        }
        data = sel
          ? {
              path: sel.path ?? sel.href,
              pathname: routeOwnsPath(sel.href, currPath) ? currPath : sel.href,
              title: edited?.title ?? pageTitle ?? sel.title,
              description: effectivePageDesc ?? sel.description,
              updatedAt: sel.updatedAt ?? updatedAt,
              source: srcBody,
              content: docContent,
            }
          : null;
      } else if (op === 'read.doc.attachments') {
        const req = input as { path?: string; paths?: string[] } | undefined;
        /**
         * Returns attachments only when the requested path resolves to the current static page.
         *
         * @param reqPath Page or content path; omitted selects the current page.
         *
         * @return Current-page attachments, or an empty list for another page.
         */
        const attchsForPath = (reqPath?: string): DocsHostAttch[] => {
          return (reqPath ? (reqPath === a?.leaf.id ? a?.leaf : leafForPath(reqPath)) : a?.leaf) === a?.leaf ? hostAttchs : [];
        };
        data = Array.isArray(req?.paths) ? Object.fromEntries(req.paths.map((path) => [path, attchsForPath(path)])) : attchsForPath(req?.path);
      } else if (op === 'read.util.pathname') {
        data = currPath;
      } else if (op === 'read.util.node') {
        data = {
          title: edited?.title ?? initialTitle,
          origName: slug(edited?.title ?? initialTitle),
        };
      } else if (op === 'read.tsdocs') data = { scopes: [] };
      else if (op === 'read.asset.get') data = new ArrayBuffer(0);
      else if (op === 'write.doc.save') {
        const req = (input ?? {}) as Record<string, unknown>;
        const body = typeof req.source === 'string' ? req.source : docsValToMd((Array.isArray(req.content) ? req.content : []) as Parameters<typeof docsValToMd>[0]);
        const savedTitle = typeof req.title === 'string' ? req.title : (edited?.title ?? initialTitle);
        const savedDesc = typeof req.description === 'string' ? req.description : effectivePageDesc;
        const savedMd = editedMdSrc({
          original: edited?.markdown ?? origSrc,
          body,
          title: savedTitle,
          initialTitle: edited?.title ?? initialTitle,
          ...(savedDesc !== undefined ? { description: savedDesc } : {}),
          ...(effectivePageDesc !== undefined ? { initialDescription: effectivePageDesc } : {}),
        });
        downloadMdFile(mdDownloadName(srcPath ?? a?.leaf.path ?? docPath), savedMd);
        setEdited({
          markdown: savedMd,
          title: savedTitle,
          ...(savedDesc !== undefined ? { description: savedDesc } : {}),
        });
        data = {
          title: savedTitle,
          description: savedDesc,
          source: body,
          content: mdToDocsVal(body),
        };
      } else return { error: new Error(`The local Docs provider does not implement ${op}.`) };
      return { data: data as T };
    },
  };
  return (
    <div ref={themeScope} className={DOCS_LAYOUT_CLASSES.pageTheme} style={docsHueStyle(pageHue ?? null)} suppressHydrationWarning>
      <ErrBoundary
        name="Docs workspace"
        resetKey={currPath}
        onError={(e, c) => console.error(`[${c.name}]`, e, c.componentStack)}
        fallback={(e) => (
          <section aria-labelledby="docs-workspace-error-title" className="mx-auto my-12 max-w-2xl rounded-xl border border-primary-7 bg-primary-2 p-6 text-primary-12" role="alert">
            <h1 className="mb-2 mt-0 text-xl font-semibold" id="docs-workspace-error-title">
              Documentation unavailable
            </h1>
            <p className="mb-4">The Docs workspace could not render this page.</p>
            <CodeBlock>
              <CodeBlockContent wrap>{e.message}</CodeBlockContent>
            </CodeBlock>
            <Button onClick={() => window.location.reload()} variant="primary-tonal">
              Reload page
            </Button>
          </section>
        )}
      >
        <DocsWorkspace
          host={host}
          tree={tree}
          pathname={currPath}
          permission="write"
          path={a?.leaf.path ?? docPath}
          title={edited?.title ?? initialTitle}
          {...(effectivePageDesc ? { description: effectivePageDesc } : {})}
          {...((a?.leaf.updatedAt ?? updatedAt) ? { updatedAt: a?.leaf.updatedAt ?? updatedAt } : {})}
          source={srcBody}
          content={docContent}
          staticContent={staticContent}
          {...(quiz ? { quiz } : {})}
          {...(authoredQuiz ? { authoredQuiz } : {})}
          {...(readyContent !== undefined ? { renderContent: readyContent } : {})}
        />
      </ErrBoundary>
    </div>
  );
}

/**
 * Removes an opening Markdown H1 when the README-backed home page renders its title separately.
 * The source remains unchanged for editing and export; only the rendered view is adjusted.
 *
 * @param markdown Markdown body to render.
 * @param title Title already presented by the workspace.
 *
 * @returns Markdown with a matching first H1 omitted.
 */
function withoutLeadingDuplicateTitle(markdown: string, title: string): string {
  const lines = markdown.split('\n');
  const firstContent = lines.findIndex((line) => line.trim().length > 0);
  if (firstContent < 0) return markdown;
  const heading = /^#\s+(.+?)\s*#*\s*$/.exec(lines[firstContent]!.trim());
  if (!heading || heading[1]!.trim() !== title.trim()) return markdown;
  lines.splice(firstContent, 1);
  while (firstContent < lines.length && lines[firstContent]!.trim().length === 0) lines.splice(firstContent, 1);
  return lines.join('\n');
}
