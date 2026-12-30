/**
 * runtime/navigation.mjs
 * Resolves real hosted Markdown routes and builds warrant-filtered document navigation.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

/**
 * Converts stored Markdown paths to hosted document URLs.
 *
 * @param path Stored relative Markdown path.
 *
 * @return Canonical route for the home, index, or direct leaf.
 */
export function routeFor(path) {
  return ['index.md', 'index.mdx'].includes(path) ? '/' : `/${path.replace(HygieneRegex.REGEX_INDEX_MDX_U_REGEX(), '')}/`;
}

/**
 * Resolves either an explicit stored path or a canonical hosted route against current actual rows.
 *
 * @param req Requested path or route supplied by the browser.
 * @param rows Existing stored page rows.
 *
 * @return Exact matching stored path, index fallback path, or null for malformed URL escapes.
 */
export function pathForRoute(req, rows) {
  try {
    if (HygieneRegex.REGEX_MDX_U_REGEX().test(req)) return decodeURIComponent(req).replace(/^\/+/, '');
    const slug = decodeURIComponent(new URL(req, 'http://docs.local').pathname).replace(HygieneRegex.REGEX_GU_REGEX_3(), '');
    const route = slug ? `/${slug}/` : '/';
    return rows.find((p) => routeFor(p.path) === route)?.path ?? (slug ? `${slug}/index.md` : 'index.md');
  } catch {
    return null;
  }
}

/**
 * Generates a hierarchical tree from allowed stored Docs leaf records, preserving row order.
 * Parent labels are derived from folder names; denied documents are never inspected while assembling branches.
 *
 * @param rows Stored page rows.
 * @param canRead Permission check for a stored path.
 * @param canWrite Permission check for a stored path or branch.
 *
 * @return Actual authorised document tree for the shared workspace.
 */
export function buildHostedTree(rows, canRead, canWrite) {
  const tree = [];
  for (const page of rows) {
    if (!canRead(page.path)) continue;
    const segments = page.path.split('/');
    // An index folder represents the document leaf rather than an extra branch.
    if (/^index\.mdx?$/u.test(segments.pop()) && segments.length > 0) segments.pop();
    if (segments.length === 0) segments.push('pages');
    let children = tree;
    let parent = '';
    for (const segment of segments) {
      const path = [parent, segment].filter(Boolean).join('/');
      let branch = children.find((n) => n.type === 'branch' && n.path === path);
      if (!branch) {
        branch = {
          type: 'branch',
          origName: path,
          path,
          title:
            segment === 'pages'
              ? 'Pages'
              : segment
                  .replace(HygieneRegex.REGEX_D_U_REGEX(), '')
                  .replaceAll('-', ' ')
                  .replace(/^./u, (c) => c.toUpperCase()),
          permission: canWrite(path) ? 'write' : 'read',
          children: [],
        };
        children.push(branch);
      }
      parent = path;
      children = branch.children;
    }
    children.push({
      type: 'leaf',
      origName: page.path,
      path: page.path,
      title: page.title,
      description: page.description,
      url: routeFor(page.path),
      permission: canWrite(page.path) ? 'write' : 'read',
    });
  }
  return tree;
}

/**
 * Walks the authorised navigation tree to find the leaf or branch selected by a public route or internal id.
 *
 * @param nodes Current authorised tree or branch children.
 * @param match Predicate describing the desired node.
 * @param ancestors Ancestors maintained while walking nested branches.
 *
 * @return The matching node and its actual ancestor path, when found.
 */
export function findHostedNode(nodes, match, ancestors = []) {
  for (const node of nodes) {
    if (match(node)) return { node, ancestors };
    if (node.children) {
      const found = findHostedNode(node.children, match, [...ancestors, node]);
      if (found) return found;
    }
  }
}

/**
 * Resolves a browser pathname against the current authorised navigation tree.
 *
 * @param pathname Browser location.
 * @param tree Current authorised navigation tree.
 *
 * @return Workspace route ids and unchanged pathname, query and hash.
 */
export function resolveHostedRoute(pathname, tree) {
  const url = new URL(pathname, 'http://docs.local');
  // hygiene-ignore single-use -- Normalize the requested path once outside the repeated tree predicate.
  const slug = url.pathname.replace(HygieneRegex.REGEX_U_REGEX_2(), '');
  const found = findHostedNode(tree, (node) => node.type === 'leaf' && node.url.replace(HygieneRegex.REGEX_U_REGEX_2(), '') === slug);
  const treeId = found?.ancestors[0]?.origName ?? tree[0]?.origName ?? 'pages';
  const branchId = found?.ancestors.at(-1)?.origName;
  return {
    treeId,
    ...(branchId ? { branchId } : {}),
    ...(found ? { leafId: found.node.origName } : {}),
    targetId: found?.node.origName ?? treeId,
    pathname: `${url.pathname}${url.search}${url.hash}`,
  };
}

/**
 * Resolves a workspace tree selection to the first actual authorised leaf route.
 *
 * @param tree Current authorised navigation tree.
 * @param treeId Top-level branch id.
 * @param branchId Optional branch id.
 * @param leafId Optional stable stored leaf id.
 *
 * @return Canonical route for the selected authorized leaf, otherwise home.
 */
export function buildHostedRoute(tree, treeId, branchId, leafId) {
  if (leafId) return findHostedNode(tree, (node) => node.type === 'leaf' && (node.origName === leafId || node.path === leafId))?.node.url ?? '/';
  const selectedTree = tree.find((n) => n.origName === treeId || n.path === treeId);
  const branch = branchId && selectedTree ? findHostedNode([selectedTree], (node) => node.type === 'branch' && (node.origName === branchId || node.path === branchId))?.node : selectedTree;
  return branch ? (findHostedNode([branch], (node) => node.type === 'leaf')?.node.url ?? '/') : '/';
}

/**
 * Builds the hosted search index from exactly the current authorised page rows.
 *
 * @param rows Stored page rows.
 * @param canRead Permission predicate from the actual hosted runtime.
 *
 * @return Search records for authorised leaves only, with canonical links.
 */
export function hostedSearchIndex(rows, canRead) {
  return rows.filter((p) => canRead(p.path)).map((p) => ({ title: p.title, description: p.description, href: routeFor(p.path), text: p.source }));
}
