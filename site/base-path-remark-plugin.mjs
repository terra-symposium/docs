/**
 * site/base-path-remark-plugin.mjs
 * Rewrites root-relative Markdown URLs to include the deployed site base path.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../src/lib/regex.mjs';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Prefixes a root-relative URL with the deployed site base while preserving external and fragment URLs.
 *
 * @param val - URL from a Markdown link, image, or HTML attribute.
 * @param base - Astro base path used by the current deployment.
 *
 * @return The base-prefixed URL, or the original value when no rewrite applies.
 */
// @terra-test-source docs.site.base-path.add-url
function addBasePath(val, base) {
  if (typeof val !== 'string' || !val.startsWith('/') || val.startsWith('//') || base === '/')
    return val;
  const basePath = `/${base.replace(HygieneRegex.REGEX_G_REGEX_35(), '')}`;
  if (val === basePath) return `${basePath}/`;
  if (val.startsWith(`${basePath}/`)) return val;
  return `${basePath}${val}`;
}

/**
 * Rewrites root-relative `href` and `src` attributes embedded in raw HTML.
 *
 * @param src - Raw HTML string from a Markdown node.
 * @param base - Astro base path used by the current deployment.
 *
 * @return HTML with eligible attribute URLs routed through the deployed base path.
 */
// @terra-test-source docs.site.base-path.html-url
function addBaseToHtml(src, base) {
  return src.replace(
    /\b(href|src)=(['"])(\/[^'"#?]*)([^'"]*)\2/gi,
    // @terra-test-source docs.site.base-path.html-replace
    (_match, a, q, p, s) => `${a}=${q}${addBasePath(`${p}${s}`, base)}${q}`,
  );
}

// hygiene-ignore single-use -- This exported remark transformer is installed by the Astro config as a plugin boundary.
/**
 * Creates a remark transformer that applies Astro's deployment base to authored resource links.
 *
 * @param base - Astro base path used to serve the site.
 *
 * @return Transformer that updates root-relative Markdown, HTML, and MDX JSX URLs in place.
 */
// @terra-test-source docs.site.base-path.plugin
export function basePathRemarkPlugin({ base }) {
  return (
    // @terra-test-source docs.site.base-path.transform
    (tree) => {
      /**
       * Walks a Markdown/MDX node tree and rewrites URL-bearing nodes recursively.
       *
       * @param node - Current syntax-tree node and any nested children.
       */
      // @terra-test-source docs.site.base-path.visit
      const visit = (node) => {
        if (['link', 'image', 'definition'].includes(node.type) && typeof node.url === 'string')
          node.url = addBasePath(node.url, base);
        if (node.type === 'html' && typeof node.value === 'string')
          node.value = addBaseToHtml(node.value, base);
        if (
          node.type === 'mdxJsxAttribute' &&
          ['href', 'src'].includes(node.name) &&
          typeof node.value === 'string'
        )
          node.value = addBasePath(node.value, base);
        for (const child of node.children ?? []) visit(child);
      };
      visit(tree);
    }
  );
}
