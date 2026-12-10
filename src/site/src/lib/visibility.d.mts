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

/** Whether a page is hidden from navigation, including agent guidance. */
export function isSidebarHidden(relativePath: string, frontmatter?: PageVisibilityMetadata): boolean;

/** Return a tree or branch index path when it has descendant Markdown pages. */
export function findContainerIndex(paths: string[]): string | undefined;
