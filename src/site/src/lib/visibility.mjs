/**
 * src/site/src/lib/visibility.mjs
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

/** Hide agent guidance from navigation while preserving direct routes and search. */
// @terra-test-source docs.site.catalog.exclude-agent-pages
export function isSidebarHidden(relativePath, frontmatter = {}) {
  const path = relativePath.replaceAll('\\', '/');
  return isPageHidden(relativePath, frontmatter) || path === 'agents' || path.startsWith('agents/');
}

/** Find a folder index that would make a tree or branch into a page. */
// @terra-test-source docs.site.visibility.container-index
export function findContainerIndex(paths) {
  const files = paths.map((path) => path.replaceAll('\\', '/').replace(/^\/+/, ''));
  return files.find((file) => {
    const match = /^(.*\/)(index\.mdx?)$/i.exec(file);
    if (!match) return false;
    const directory = match[1];
    return files.some((candidate) => {
      if (!candidate.startsWith(directory)) return false;
      if (!/\.mdx?$/i.test(candidate)) return false;
      return !/^(?:index\.mdx?|SKILL\.md)$/i.test(candidate.slice(directory.length));
    });
  });
}
