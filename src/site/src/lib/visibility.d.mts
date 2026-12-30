/**
 * src/site/src/lib/visibility.d.mts
 * Declares visibility metadata shared by site navigation and search.
 */

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Metadata fields that can hide a page from navigation and search.
 */
export type PageVisibilityMetadata = { hidden?: boolean; visibility?: 'visible' | 'hidden'; sidebar?: { hidden?: boolean } };

/**
 * Determines whether a page should be excluded from navigation and search.
 *
 * @param relativePath - Markdown path relative to the docs directory.
 * @param frontmatter - Authored visibility metadata, when available.
 *
 * @return Whether the path or metadata hides the page.
 */
export function isPageHidden(relativePath: string, frontmatter?: PageVisibilityMetadata): boolean;

/**
 * Determines whether navigation excludes the page, including agent guidance.
 *
 * @param relativePath Markdown path relative to the docs directory.
 * @param frontmatter Authored visibility metadata.
 *
 * @return Whether navigation excludes the page.
 */
export function isSidebarHidden(relativePath: string, frontmatter?: PageVisibilityMetadata): boolean;

/**
 * Returns an authored index that occupies a tree or branch.
 *
 * @param paths Markdown file paths from the Docs tree.
 *
 * @return The first tree or branch index, or undefined.
 */
export function findContainerIndex(paths: string[]): string | undefined;
