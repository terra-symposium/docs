/**
 * src/lib/workspace/tree.ts
 * Canonical path and identity helpers for the Docs navigation tree.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { docsRootPath, parseRoute } from '../runtime/shared.js';

// COMPONENTS
import * as HygieneRegex from '../regex.mjs';

// TYPES
import type { Branch, Tree as TreeType } from '../types.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

// @terra-test-source docs.workspace.tree.parse-route
/**
 * Parses a Docs route, treating an empty pathname as the configured Docs root.
 *
 * @param pathname Browser pathname to parse, or an empty string for the configured root.
 *
 * @return The normalized Docs route segments.
 */
export const parseDocsRoute = (pathname: string): ReturnType<typeof parseRoute> => parseRoute(pathname || docsRootPath());
// @terra-test-source docs.workspace.tree.sanitize-name
/**
 * Converts a display name to a lowercase route segment, replacing non-alphanumeric runs with hyphens.
 *
 * @param name Display name used to construct the route segment.
 *
 * @return Lowercase route text with each non-alphanumeric run replaced by a hyphen.
 */
export const sanitizeName = (name: string): string => name.replace(HygieneRegex.REGEX_A_Z0_9_GI_REGEX(), '-').toLowerCase();
// @terra-test-source docs.workspace.tree.index-file
/**
 * Checks whether a path points to an `index.md` or `index.mdx` page.
 *
 * @param path - Docs-relative or absolute path to inspect.
 *
 * @return `true` when the path ends with a supported index-file name.
 */
export const isIndexFile = (path: string): boolean => HygieneRegex.REGEX_INDEX_MD_MDX_I_REGEX().test(path || '');
// @terra-test-source docs.workspace.tree.stable-key
/**
 * Returns a node's stored source identity, using a generated fallback for unnamed nodes.
 *
 * @param node Navigation node whose original source name identifies it.
 *
 * @return The original name for a branch or leaf, or a generated key for other node types.
 */
export const getStableKey = (node: TreeType): string => {
  if (node.type === 'branch') return node.origName;
  if (node.type === 'leaf') return node.origName;
  return Math.random().toString();
};
// @terra-test-source docs.workspace.tree.keep-deep-path
/**
 * Keeps a deeper existing route when the next route is only a suffix of it.
 *
 * @param curr - Current route whose deeper branch should be preserved when it matches.
 * @param n - Newly requested route to compare with the current route.
 *
 * @return The current route when it extends the new route by complete segments; otherwise the new route.
 */
export const keepDeepPath = (curr: string, n: string): string => {
  // prettier-ignore
  const cur = curr.replace(HygieneRegex.REGEX_DOCS_REGEX(), '').replace(HygieneRegex.REGEX_PATTERN_REGEX_3(), '').split('/').filter(Boolean);
  // prettier-ignore
  const nxt = n.replace(HygieneRegex.REGEX_DOCS_REGEX(), '').replace(HygieneRegex.REGEX_PATTERN_REGEX_3(), '').split('/').filter(Boolean);
  if (!nxt.length) return n;
  if (cur.length > nxt.length && cur.slice(cur.length - nxt.length).join('/') === nxt.join('/')) return curr;
  return n;
};

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// @terra-test-source docs.workspace.tree.extract-node-ids
/**
 * Collects every source node identifier and leaf path once, in navigation-tree order.
 *
 * @param nodes - Root nodes from which the identifiers should be collected.
 *
 * @return Unique original names and leaf paths in depth-first order.
 */
export function extractAllNodeIds(nodes: TreeType[]): string[] {
  const ids: string[] = [];
  const pending = [...nodes].reverse();
  while (pending.length > 0) {
    const node = pending.pop()!;
    if (node.origName) ids.push(node.origName);
    if (node.type === 'leaf' && node.path) ids.push(node.path);
    if (node.type === 'branch' && node.children) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        const child = node.children[i];
        if (child) pending.push(child);
      }
    }
  }
  return [...new Set(ids)];
}

// @terra-test-source docs.workspace.tree.siblings
/**
 * Returns the children at the branch addressed by a slash-separated path.
 *
 * @param nodes - Root nodes of the Docs navigation tree.
 * @param tgtPath - Original-name path of the branch whose children are requested.
 *
 * @return Matching siblings, or an empty list when any path segment is absent.
 */
export function getSiblings(nodes: TreeType[], tgtPath: string): TreeType[] {
  if (!tgtPath || tgtPath === '.') return nodes;
  let curr = nodes;
  let parent = '';
  for (const segment of tgtPath.split('/')) {
    const expected = [parent, segment].filter(Boolean).join('/');
    const branch = curr.find(
      // @terra-test-source docs.workspace.tree.siblings.branch-predicate
      (n): n is Branch => n.type === 'branch' && (n.origName === segment || (n.origName === expected && n.path === expected)),
    );
    // @terra-test-source docs.workspace.tree.siblings-empty-branch
    if (!branch?.children) return [];
    curr = branch.children;
    parent = expected;
  }
  return curr;
}
