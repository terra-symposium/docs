/**
 * src/site/src/lib/routes.ts
 * Pure route helpers shared by the generated Docs site and route tests.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';

// TYPES
import type { DocsNavNode } from '../../../lib/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Describes a site page and whether it may appear in public navigation.
 */
type RoutePage = { slug: string; hidden: boolean };

// @terra-test-source docs.site.routes.page-href
/**
 * Builds a public page URL under the configured deployment base.
 *
 * @param slug Route without leading or trailing slashes.
 * @param base Public base path, with or without surrounding slashes.
 *
 * @returns The normalized site route with a trailing slash.
 */
export function pageHref(slug: string, base = '/'): string {
  const prefix = base === '/' ? '' : `/${base.replace(HygieneRegex.REGEX_GU_REGEX_3(), '')}`;
  return slug ? `${prefix}/${slug}/` : `${prefix}/`;
}

// @terra-test-source docs.site.routes.first-leaf
/**
 * Selects the first visible non-agent leaf for the site's 404 return link.
 *
 * @param navigation Navigation tree in display order.
 * @param pages Visible page records from the site catalog.
 * @param base Public base path used to skip the root route.
 * @returns A route href or `undefined` when no visible page exists.
 */
export function firstAvailableLeafHref(navigation: DocsNavNode[], pages: RoutePage[], base = '/'): string | undefined {
  const pending = [...navigation].reverse();
  let agentLeaf: string | undefined;
  while (pending.length) {
    const node = pending.pop();
    if (!node) continue;
    if (node.children?.length) pending.push(...[...node.children].reverse());
    else if (node.href && node.href !== pageHref('', base)) {
      if (!node.id?.startsWith('agents/')) return node.href;
      agentLeaf ??= node.href;
    }
  }
  if (agentLeaf) return agentLeaf;
  const page = pages.find(
    // @terra-test-source docs.site.routes.first-leaf.catalog-fallback
    (i) => !i.hidden && i.slug && i.slug !== '404',
  );
  return page ? pageHref(page.slug, base) : undefined;
}

// @terra-test-source docs.site.routes.not-found-home
/**
 * Selects the first visible site page for a 404 return link, falling back to the base root.
 *
 * @param navigation Navigation tree in display order.
 * @param pages Visible page records from the site catalog.
 * @param base Public base path used by the site.
 * @returns A valid home href under the configured base.
 */
export function notFoundHomeHref(navigation: DocsNavNode[], pages: RoutePage[], base = '/'): string {
  return firstAvailableLeafHref(navigation, pages, base) ?? pageHref('', base);
}
