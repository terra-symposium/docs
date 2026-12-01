/**
 * site/src/lib/visibility.mjs
 * Shares page-visibility rules between navigation and the search index.
 */

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Determines whether an authored page should be hidden from navigation and search.
 *
 * @param {string} relativePath Markdown path relative to the docs/ directory.
 * @param {{ hidden?: boolean; visibility?: 'visible' | 'hidden'; sidebar?: { hidden?: boolean } }} frontmatter Authored page metadata.
 *
 * @return Whether metadata hides the page or its path contains an underscore-prefixed segment.
 */
export function isPageHidden(relativePath, frontmatter = {}) {
  return (
    relativePath.split(/[\\/]/u).some((segment) => segment.startsWith('_')) ||
    (frontmatter.sidebar?.hidden ?? frontmatter.hidden ?? frontmatter.visibility === 'hidden')
  );
}
