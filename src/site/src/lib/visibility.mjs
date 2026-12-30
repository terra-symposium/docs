/**
 * src/site/src/lib/visibility.mjs
 * Shares page-visibility rules between navigation and the search index.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// @terra-test-source docs.site.visibility.page-hidden
// hygiene-ignore single-use -- Retain the exported page-visibility API for independent consumers and its direct visibility tests.
/**
 * Determines whether an authored page should be hidden from navigation and search.
 *
 * @param {string} relativePath - Markdown path relative to the docs/ directory.
 * @param {import('./visibility.d.mts').PageVisibilityMetadata} [frontmatter={}] - Authored page metadata.
 *
 * @return Whether metadata hides the page or its path contains an underscore-prefixed segment.
 */
export function isPageHidden(relativePath, frontmatter = {}) {
  return (
    relativePath.split(/[\\/]/u).some(
      // @terra-test-source docs.site.visibility.hidden-segment
      (s) => s.startsWith('_'),
    ) ||
    (frontmatter.sidebar?.hidden ?? frontmatter.hidden ?? frontmatter.visibility === 'hidden')
  );
}

// @terra-test-source docs.site.catalog.exclude-agent-pages
/**
 * Hides agent guidance from navigation while preserving direct routes and search.
 *
 * @param relativePath Markdown path relative to the Docs tree.
 * @param frontmatter Metadata declaring page visibility.
 *
 * @returns Whether navigation should exclude the page.
 */
export function isSidebarHidden(relativePath, frontmatter = {}) {
  const path = relativePath.replaceAll('\\', '/');
  return isPageHidden(relativePath, frontmatter) || path === 'agents' || path.startsWith('agents/');
}

// @terra-test-source docs.site.visibility.container-index
/**
 * Finds an authored index that occupies a tree or branch rather than a leaf.
 *
 * @param paths Markdown file paths from the Docs tree.
 *
 * @returns The first tree or branch index, or undefined when none exists.
 */
export function findContainerIndex(paths) {
  return paths
    .map(
      // @terra-test-source docs.site.visibility.normalize-path
      (p) => p.replaceAll('\\', '/').replace(HygieneRegex.REGEX_PATTERN_REGEX_6(), ''),
    )
    .find(
      // @terra-test-source docs.site.visibility.find-container-index
      (f) => {
        const match = /^(.*\/)(index\.mdx?)$/i.exec(f);
        if (!match) return false;
        const segments = match[1].split('/').filter(Boolean);
        if (
          segments.some(
            // @terra-test-source docs.site.visibility.skip-private-segment
            (s) => s.startsWith('_'),
          )
        )
          return false;
        const depth = segments.length;
        return depth === 1 || depth === 2;
      },
    );
}
