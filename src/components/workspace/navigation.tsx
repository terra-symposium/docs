/**
 * src/components/workspace/navigation.tsx
 * Builds and manages the workspace navigation tree and active page state.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { colors } from '@terra-symposium/styling';

// COMPONENTS
import { ButtonLink } from '@terra-symposium/styling/ui';
import * as HygieneRegex from '../../lib/regex.mjs';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';

// TYPES
import type { CSSProperties, JSX } from 'react';
import type { DocsNavNode } from '../../lib/types.js';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Reduces a URL or route string to the pathname used by active-link matching.
 * Query strings and fragments do not affect which navigation entry is selected.
 *
 * @param val - Relative or absolute link being compared.
 *
 * @returns The normalized pathname, or `/` when the input contains no path.
 */
// @terra-test-source docs.workspace.navigation-component.path-key
const pathKey = (val: string): string => {
  try {
    return (
      new URL(val, 'http://docs.local').pathname.replace(
        HygieneRegex.REGEX_PATTERN_REGEX_7(),
        '',
      ) || '/'
    );
  } catch {
    return (val.split('#', 1)[0] ?? '').replace(HygieneRegex.REGEX_PATTERN_REGEX_7(), '') || '/';
  }
};

/**
 * Checks whether a navigation link names the current page or one of its ancestors.
 * A parent remains active for routes nested below its path.
 *
 * @param href - Navigation destination to compare with the current route.
 * @param currPath - Current browser or public-site path.
 *
 * @returns Whether the current route is the link target or a descendant route.
 */
// @terra-test-source docs.workspace.navigation-component.active-path
const isActivePath = (href: string, currPath: string): boolean => {
  const tgt = pathKey(href);
  const curr = pathKey(currPath);
  return curr === tgt || curr.startsWith(`${tgt}/`);
};

/**
 * Renders nested documentation links while marking the current route and its ancestors.
 * Parent links without destinations remain labels and cannot claim the current-page state.
 *
 * @param nodes - Ordered navigation tree supplied by the host.
 * @param currPath - Current URL or route used to compute active links.
 * @param hue - Styling palette hue used for the navigation accent.
 *
 * @returns An accessible navigation landmark with a nested list of links and labels.
 */
// @terra-test-source docs.workspace.navigation-component.render
export function DocsNavigation({
  nodes,
  currentPath: currPath,
  hue = 210,
}: {
  nodes: DocsNavNode[];
  currentPath: string;
  hue?: number | null;
}): JSX.Element {
  const [accent] = colors(hue);
  const rootItems: JSX.Element[] = [];
  const lists: {
    nodes: DocsNavNode[];
    index: number;
    items: JSX.Element[];
    parent?: { node: DocsNavNode; index: number };
  }[] = [{ nodes, index: 0, items: rootItems }];
  while (lists.length) {
    const list = lists.at(-1);
    if (!list) break;
    if (list.index === list.nodes.length) {
      lists.pop();
      if (list.parent) {
        const parentList = lists.at(-1);
        if (parentList)
          parentList.items.push(
            <li
              className="my-0.5"
              key={`${list.parent.node.href ?? list.parent.node.title}-${list.parent.index}`}
            >
              {list.parent.node.href ? (
                <ButtonLink
                  variant="plain"
                  className="block rounded px-2 py-1 text-inherit no-underline hover:bg-[color-mix(in_srgb,var(--docs-accent)_10%,rgb(var(--primary-1)))] hover:text-[var(--docs-accent)] aria-[current=page]:bg-[color-mix(in_srgb,var(--docs-accent)_10%,rgb(var(--primary-1)))] aria-[current=page]:text-[var(--docs-accent)]"
                  href={list.parent.node.href}
                  aria-current={
                    pathKey(list.parent.node.href) === pathKey(currPath) ? 'page' : undefined
                  }
                >
                  {list.parent.node.title}
                </ButtonLink>
              ) : (
                <span className="block px-2 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-gray-11">
                  {list.parent.node.title}
                </span>
              )}
              <ul className="m-0 list-none pl-4">{list.items}</ul>
            </li>,
          );
      }
      continue;
    }
    const index = list.index++;
    const node = list.nodes[index];
    if (!node) continue;
    if (node.children?.length) {
      lists.push({
        nodes: node.children,
        index: 0,
        items: [],
        parent: { node, index },
      });
    } else {
      list.items.push(
        <li className="my-0.5" key={`${node.href ?? node.title}-${index}`}>
          {node.href ? (
            <ButtonLink
              variant="plain"
              className="block rounded px-2 py-1 text-inherit no-underline hover:bg-[color-mix(in_srgb,var(--docs-accent)_10%,rgb(var(--primary-1)))] hover:text-[var(--docs-accent)] aria-[current=page]:bg-[color-mix(in_srgb,var(--docs-accent)_10%,rgb(var(--primary-1)))] aria-[current=page]:text-[var(--docs-accent)]"
              href={node.href}
              aria-current={isActivePath(node.href, currPath) ? 'page' : undefined}
            >
              {node.title}
            </ButtonLink>
          ) : (
            <span className="block px-2 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-gray-11">
              {node.title}
            </span>
          )}
        </li>,
      );
    }
  }
  return (
    <nav
      className="text-sm leading-6"
      aria-label="Documentation"
      style={{ '--docs-accent': `rgb(${accent.light[8]})` } as CSSProperties}
    >
      <ul className={DOCS_LAYOUT_CLASSES.resetList}>{rootItems}</ul>
    </nav>
  );
}
