/**
 * src/components/workspace/local.tsx
 * Maps local Markdown documents and browser routes into the shared Docs workspace.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import {
  downloadMdFile,
  editedMdSrc,
  mdDownloadName,
  splitMdSrc,
} from '../../lib/docs/local-markdown.js';
import { docsValToMd, mdToDocsVal } from '../../lib/docs/markdown-model.js';
import { document } from '../../lib/workspace/editor-dom.js';
import { useEffect, useState, useMemo } from 'react';

// COMPONENTS
import * as HygieneRegex from '../../lib/regex.mjs';
import { DocsMd } from '../docs/view.js';
import { DocsWorkspace } from './hosted.js';

// TYPES
import type { JSX } from 'react';
import type {
  DocsActionOperation,
  DocsActionResult,
  DocsHostAdapter,
  DocsHostAttch,
  DocsHostTreeNode,
  DocsLocalPage,
  DocsLocalWorkspaceProps,
} from '../../lib/types.js';

/**
 * Normalizes a page identifier or URL to the pathname and fragment used by local routing.
 *
 * @param val Page route or browser URL to normalize.
 * @param base Fallback origin used to resolve relative URLs.
 *
 * @return Pathname and fragment without host-specific query parameters, or the original value if it is not a URL.
 */
function norm(val: string, base = 'http://docs.local'): string {
  try {
    const url = new URL(val, base);
    // Mode and other host query parameters describe the surface, not the page.
    return `${url.pathname}${url.hash}`;
  } catch {
    return val;
  }
}
// hygiene-ignore single-use -- Route fragment decoding is a named URL boundary shared by navigation and fallback handling.
/**
 * Decodes a fragment identifier from a page route or browser URL.
 *
 * @param val URL, pathname, or fragment string whose hash should be decoded.
 *
 * @returns The decoded fragment, or an empty string when the input has no valid fragment.
 */
function routeId(val: string): string {
  try {
    const hash = new URL(val, 'http://docs.local').hash.slice(1);
    return hash ? decodeURIComponent(hash) : '';
  } catch {
    return '';
  }
}
/**
 * Resolves a local page by fragment ID, pathname, source path, or page ID.
 *
 * @param pages Available local pages in their navigation order.
 * @param val Page ID, path, pathname, or browser URL to resolve.
 *
 * @return The best matching page, with fragment IDs taking precedence over shared pathnames.
 */
export function findDocsLocalPage(pages: DocsLocalPage[], val: unknown): DocsLocalPage | undefined {
  if (typeof val !== 'string' || !val) return undefined;
  const parseDocsRoute = norm(val);
  const pathOnly = parseDocsRoute.split('#', 1)[0];
  const id = routeId(val);
  // Hash-addressed pages must win before a shared pathname such as `/`.
  if (id) {
    const byId = pages.find((p) => p.id === id);
    if (byId) return byId;
  }
  const exactRoute = pages.find((p) => norm(p.pathname) === parseDocsRoute);
  if (exactRoute) return exactRoute;
  const direct = pages.find((p) => p.id === val || p.path === val);
  if (direct) return direct;
  // A root page is the fallback for `/` only. It must not shadow `/` + #leaf.
  if (pathOnly === '/' && !id) return pages.find((p) => norm(p.pathname) === '/');
  return pages.find((p) => norm(p.pathname).split('#', 1)[0] === pathOnly);
}
/**
 * Finds a node in the local navigation tree and carries its parent chain with it.
 *
 * @param nodes Sibling nodes to search in their existing order.
 * @param id `origName` identifier to match.
 * @param ancestors Parents accumulated by the recursive caller.
 *
 * @return Matching node and its parents, or `undefined` if the ID is absent.
 */
function findTreeNode(
  nodes: DocsHostTreeNode[],
  id: string,
  ancestors: DocsHostTreeNode[] = [],
): { node: DocsHostTreeNode; ancestors: DocsHostTreeNode[] } | undefined {
  for (const node of nodes) {
    if (node.origName === id) return { node, ancestors };
    const found = node.children ? findTreeNode(node.children, id, [...ancestors, node]) : undefined;
    if (found) return found;
  }
  return undefined;
}
/**
 * Finds a leaf by ID and retains its parent chain for tree/branch routing.
 *
 * @param nodes Sibling nodes to search in navigation order.
 * @param id Page ID stored in a leaf's `origName` field.
 * @param ancestors Parents already visited on the current path.
 *
 * @returns The matching leaf and its parent chain, or `undefined` when absent.
 */
function findTreeLeaf(
  nodes: DocsHostTreeNode[],
  id: string,
  ancestors: DocsHostTreeNode[] = [],
): { node: DocsHostTreeNode; ancestors: DocsHostTreeNode[] } | undefined {
  for (const n of nodes) {
    if (n.type === 'leaf' && n.origName === id) return { node: n, ancestors };
    const found = n.children ? findTreeLeaf(n.children, id, [...ancestors, n]) : undefined;
    if (found) return found;
  }
  return undefined;
}
/**
 * Selects the first leaf nested beneath the supplied navigation nodes.
 *
 * @param nodes Navigation nodes in their displayed order.
 *
 * @returns The first descendant leaf or `undefined` when the branch is empty.
 */
function firstLeaf(nodes: DocsHostTreeNode[]): DocsHostTreeNode | undefined {
  for (const n of nodes) {
    if (n.type === 'leaf') return n;
    const found = firstLeaf(n.children ?? []);
    if (found) return found;
  }
  return undefined;
}

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Maps local Markdown pages and browser routes into the shared read-only Docs workspace.
 *
 * @param workspaceOpts Host-owned route tree, Markdown page index, and optional presentation capabilities.
 * @param workspaceOpts.tree Navigation tree displayed by the workspace.
 * @param workspaceOpts.pages Local Markdown documents indexed by route and ID.
 * @param workspaceOpts.pathname Current browser route used to select the document.
 * @param workspaceOpts.title Host title shown in the sidebar and document title.
 * @param workspaceOpts.description Optional site description shown below the title.
 * @param workspaceOpts.beforeContent Optional host-owned content rendered before the page body.
 * @param workspaceOpts.hue Optional Styling hue applied to the workspace palette.
 * @param workspaceOpts.rootPath Host Docs root used to build local routes.
 * @param workspaceOpts.homePath Optional destination for the site brand link.
 * @param workspaceOpts.afterContent Optional host-owned content appended after the page body.
 * @param workspaceOpts.customBlocks Optional host-specific rich block renderers.
 * @param workspaceOpts.blocks Optional switches controlling supported rich blocks.
 * @param workspaceOpts.quiz Optional quiz controls and host generation callback.
 *
 * @return The shared workspace displaying the selected Markdown page and any configured host content or quiz controls.
 */
export function DocsLocalWorkspace(workspaceOpts: DocsLocalWorkspaceProps): JSX.Element {
  const {
    tree,
    pages,
    pathname,
    title,
    description: desc,
    beforeContent,
    hue = 145,
    rootPath = '/',
    homePath,
    afterContent,
    customBlocks,
    blocks,
    quiz,
  } = workspaceOpts;
  const [aPath, setActivePath] = useState(pathname);
  const [editedPages, setEditedPages] = useState<Record<string, DocsLocalPage>>({});
  const availablePages = useMemo(
    () => pages.map((p) => editedPages[p.id] ?? p),
    [editedPages, pages],
  );
  useEffect(() => setActivePath(pathname), [pathname]);
  useEffect(() => {
    /**
     * Keeps the selected page aligned with Docs navigation and browser history changes.
     *
     * @param event Optional navigation event carrying an explicit pathname or URL.
     */
    const updatePath = (event?: Event): void => {
      const detail = (event as CustomEvent<{ pathname?: unknown; url?: unknown }> | undefined)
        ?.detail;
      setActivePath(
        [detail?.pathname, detail?.url].find(
          (val): val is string => typeof val === 'string' && val.length > 0,
        ) ?? `${window.location.pathname}${window.location.search}${window.location.hash}`,
      );
    };
    document.addEventListener('docs:navigate', updatePath);
    window.addEventListener('popstate', updatePath);
    window.addEventListener('hashchange', updatePath);
    return () => {
      document.removeEventListener('docs:navigate', updatePath);
      window.removeEventListener('popstate', updatePath);
      window.removeEventListener('hashchange', updatePath);
    };
  }, []);
  const page = findDocsLocalPage(availablePages, aPath) ?? availablePages[0];
  const srcBody = page ? splitMdSrc(page.markdown).body : '';
  const content = useMemo(
    () => (page ? mdToDocsVal(srcBody, blocks) : []),
    [blocks, page, srcBody],
  );
  return (
    <DocsWorkspace
      host={useMemo<DocsHostAdapter>(() => {
        /**
         * Resolves the page represented by the current browser location.
         *
         * @returns The matching local page, or the parent-selected page during server rendering.
         */
        const aPage = (): DocsLocalPage | undefined =>
          typeof window === 'undefined'
            ? page
            : (findDocsLocalPage(
                availablePages,
                `${window.location.pathname}${window.location.search}${window.location.hash}`,
              ) ?? page);
        /**
         * Resolves action arguments to a local Markdown page without guessing ambiguous basenames.
         *
         * @param input Read action fields that may contain a page ID, source path, or pathname.
         *
         * @returns The exact page or unique basename match, otherwise `undefined`.
         */
        const resPage = (input: unknown): DocsLocalPage | undefined => {
          if (!input || typeof input !== 'object') return undefined;
          const val = input as Record<string, unknown>;
          const direct =
            findDocsLocalPage(availablePages, val.id) ??
            findDocsLocalPage(availablePages, val.path) ??
            findDocsLocalPage(availablePages, val.pathname) ??
            findDocsLocalPage(availablePages, val.origName);
          if (direct) return direct;
          const req = [val.path, val.pathname, val.id].find(
            (c) => typeof c === 'string' && c.length > 0,
          );
          if (typeof req !== 'string') return aPage();
          const basename = req
            .split(HygieneRegex.REGEX_PATTERN_REGEX_4(), 1)[0]
            ?.split('/')
            .filter(Boolean)
            .at(-1);
          const a = aPage();
          if (basename && a?.path.split('/').at(-1) === basename) return a;
          const matches = availablePages.filter(
            (c) => c.path.split('/').at(-1) === basename || c.id === basename,
          );
          return matches.length === 1 ? matches[0] : undefined;
        };
        return {
          capabilities: {
            read: true,
            write: true,
            navigationWrite: false,
            reorder: false,
            attachments: false,
            export: true,
            history: false,
            publish: false,
          },
          rootPath,
          ...(homePath ? { homePath } : {}),
          hue,
          siteTitle: title,
          ...(desc ? { siteDescription: desc } : {}),
          assetUrl: () => undefined,
          /**
           * Resolves the active local leaf and its tree/branch IDs for workspace navigation.
           *
           * @param val URL, route, or page ID reported by the local host.
           *
           * @returns Route identifiers and canonical pathname for the best matching page.
           */
          resolveRoute(val) {
            const res = findDocsLocalPage(availablePages, val) ?? availablePages[0];
            // Leaf IDs may intentionally match their section IDs (for example a
            // Standards `skills` section containing the `skills` landing leaf).
            // Resolve the leaf explicitly so a branch collision cannot redirect
            // the selected section to the first section in the TOC.
            const branches =
              (res ? findTreeLeaf(tree, res.id) : undefined)?.ancestors.filter(
                (n) => n.type === 'branch',
              ) ?? [];
            return {
              treeId: branches[0]?.origName ?? tree[0]?.origName ?? 'index',
              ...(branches[1] ? { branchId: branches[1].origName } : {}),
              ...(res ? { leafId: res.id } : {}),
              targetId: res?.id ?? tree[0]?.origName ?? 'index',
              pathname: res?.pathname ?? norm(val),
            };
          },
          /**
           * Builds a local URL for a selected leaf, falling back to the first page in its branch.
           *
           * @param treeId Selected tree ID.
           * @param branchId Optional selected branch ID.
           * @param leafId Optional selected page ID.
           *
           * @returns The selected page URL or the configured workspace root.
           */
          buildRoute(treeId, branchId, leafId) {
            const leaf = leafId ? findTreeNode(tree, leafId)?.node : undefined;
            if (leaf?.url) return leaf.url;
            return ((gChildren, sectChildren) =>
              firstLeaf(gChildren ?? sectChildren ?? tree)?.url ?? rootPath)(
              branchId ? findTreeNode(tree, branchId)?.node.children : undefined,
              findTreeNode(tree, treeId)?.node.children,
            );
          },
          /**
           * Resolves a source path to the canonical route used by the local page index.
           *
           * @param path Host path or route supplied for a local document.
           *
           * @returns The indexed page pathname, or the workspace root when no page matches.
           */
          routePath(path) {
            return findDocsLocalPage(availablePages, path)?.pathname ?? rootPath;
          },
          /**
           * Serves local reads and downloads a Markdown file when a leaf is saved.
           *
           * @param op Requested Docs host operation.
           * @param input Optional operation fields identifying a page or attachment.
           *
           * @returns The local action result or a capability error for unsupported operations.
           */
          async invoke<T = unknown>(
            op: DocsActionOperation,
            input?: unknown,
          ): Promise<DocsActionResult<T>> {
            const args = (input ?? {}) as Record<string, unknown>;
            if (op === 'read.doc.list') return { data: tree as T };
            if (op === 'read.doc.get') {
              /**
               * Resolves the indexed page once for the source and editor content in this response.
               */
              const doc = resPage(args);
              return {
                data: (doc
                  ? {
                      ...doc,
                      source: splitMdSrc(doc.markdown).body,
                      content: mdToDocsVal(splitMdSrc(doc.markdown).body),
                    }
                  : null) as T,
              };
            }
            if (op === 'read.doc.attachments') {
              /**
               * Resolves attachment metadata for a local page in the legacy Docs UI shape.
               *
               * @param contentPath Content path to resolve; omitted uses the current request.
               *
               * @return Attachments for the resolved page, with legacy display fields added.
               */
              const attchsForPath = (contentPath?: string): DocsHostAttch[] => {
                return (
                  (contentPath ? resPage({ path: contentPath }) : (resPage(args) ?? aPage()))
                    ?.attachments ?? []
                ).map((attch) => ({ ...attch, title: attch.name, isMd: false }));
              };
              if (Array.isArray(args.paths)) {
                return {
                  data: Object.fromEntries(
                    args.paths
                      .filter((p): p is string => typeof p === 'string')
                      .map((p) => [p, attchsForPath(p)]),
                  ) as T,
                };
              }
              return {
                data: attchsForPath(typeof args.path === 'string' ? args.path : undefined) as T,
              };
            }
            if (op === 'read.source.body')
              return { data: mdToDocsVal(String(args.source ?? '')) as T };
            if (op === 'read.util.pathname') return { data: String(args.path ?? aPath) as T };
            if (op === 'read.util.node') {
              const doc = resPage(args);
              return {
                data: (doc ? { origName: doc.id, title: doc.title, path: doc.path } : null) as T,
              };
            }
            if (op === 'read.tsdocs') return { data: { scopes: [] } as T };
            if (op === 'read.asset.get') {
              const res = await fetch(String(args.path ?? args.id ?? ''));
              if (!res.ok)
                return { error: new Error(`Unable to read local attachment (${res.status}).`) };
              return { data: (await res.arrayBuffer()) as T };
            }
            if (op === 'write.doc.save') {
              const doc = resPage(args);
              if (!doc) return { error: new Error('The edited leaf could not be found.') };
              const body =
                typeof args.source === 'string'
                  ? args.source
                  : docsValToMd(
                      (Array.isArray(args.content) ? args.content : []) as Parameters<
                        typeof docsValToMd
                      >[0],
                    );
              const next = {
                ...doc,
                title: typeof args.title === 'string' ? args.title : doc.title,
                ...(typeof args.description === 'string' ? { description: args.description } : {}),
              };
              const md = editedMdSrc({
                original: doc.markdown,
                body,
                title: next.title,
                initialTitle: doc.title,
                ...(next.description !== undefined ? { description: next.description } : {}),
                ...(doc.description !== undefined ? { initialDescription: doc.description } : {}),
              });
              downloadMdFile(mdDownloadName(doc.path), md);
              setEditedPages((curr) => ({ ...curr, [doc.id]: { ...next, markdown: md } }));
              return { data: { ...next, source: body, content: mdToDocsVal(body) } as T };
            }
            return { data: null as T };
          },
        };
      }, [aPath, availablePages, desc, homePath, hue, page, rootPath, title, tree])}
      tree={tree}
      pathname={aPath}
      permission="write"
      staticContent
      {...page}
      title={page?.title ?? title}
      {...(page ? { source: srcBody, content } : { content })}
      {...(page && !customBlocks
        ? { renderContent: <DocsMd markdown={srcBody} options={blocks} /> }
        : {})}
      {...(beforeContent !== undefined ? { beforeContent } : {})}
      {...(afterContent !== undefined ? { afterContent } : {})}
      {...(customBlocks ? { customBlocks } : {})}
      {...(blocks ? { blocks } : {})}
      {...(quiz ? { quiz } : {})}
    />
  );
}
