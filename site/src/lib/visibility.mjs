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
 * @param {string} relativePath - Markdown path relative to the docs/ directory.
 * @param {import('./visibility.d.mts').PageVisibilityMetadata} [frontmatter={}] - Authored page metadata.
 *
 * @return Whether metadata hides the page or its path contains an underscore-prefixed segment.
 */
// @terra-test-source docs.site.visibility.page-hidden
export function isPageHidden(relativePath, frontmatter = {}) {
  return (
    relativePath.split(/[\\/]/u).some(
      // @terra-test-source docs.site.visibility.hidden-segment
      (segment) => segment.startsWith('_'),
    ) ||
    (frontmatter.sidebar?.hidden ?? frontmatter.hidden ?? frontmatter.visibility === 'hidden')
  );
}
