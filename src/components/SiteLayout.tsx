/**
 * src/components/SiteLayout.tsx
 * Adapts static host page properties to the shared Docs workspace.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// COMPONENTS
import { DocsStaticWorkspace } from './workspace/index.js';

// TYPES
import type { DocsAttachment, DocsNavNode, DocsSection, DocsTree, QuizConfig } from '../lib/types.js';
import type { JSX, ReactNode } from 'react';

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Compatibility adapter for static React sites.
 *
 * All navigation, page chrome, modes, and document rendering are delegated to
 * the same DocsWorkspace used by the local and remote host adapters.
 *
 * @param title - Product name used by the shared Docs chrome.
 * @param homeHref - Host home route used by the navigation and not-found page.
 * @param desc - Optional product description for the shared page chrome.
 * @param pageTitle - Optional title for the selected document page.
 * @param nodes - Host-provided navigation tree.
 * @param currPath - Current route used to select the active navigation entry.
 * @param hue - Palette hue applied to the workspace.
 * @param children - Optional already-rendered page body.
 * @param trees - Ordered tree, branch, and leaf navigation.
 * @param sections - Legacy navigation shape accepted for existing hosts.
 * @param attchs - Attachments available to the rendered page.
 * @param rootPath - Base route used to build local document links.
 * @param markdown - Markdown source rendered when supplied.
 * @param srcMarkdown - Original Markdown source retained for downloads.
 * @param srcPath - Original filename used for downloaded Markdown.
 * @param content - Structured document value used when no Markdown body is supplied.
 * @param quiz - Optional quiz configuration for the current page.
 *
 * @returns The shared static workspace configured for the supplied host page.
 */
// @terra-test-source docs.workspace.site-layout
export function DocsSiteLayout({
  title,
  homeHref = '/',
  description: desc,
  pageTitle,
  nodes,
  currentPath: currPath,
  hue = 145,
  children,
  trees,
  sections,
  attachments: attchs = [],
  rootPath,
  markdown,
  sourceMarkdown: srcMd,
  sourcePath: srcPath,
  content,
  quiz,
}: {
  title: string;
  homeHref?: string;
  description?: string;
  pageTitle?: string;
  nodes: DocsNavNode[];
  currentPath: string;
  hue?: number | null;
  children?: ReactNode;
  trees?: DocsTree[];
  /**
   * Legacy navigation sections retained for hosts that have not migrated to trees. @deprecated Use trees.
   */
  sections?: DocsSection[];
  attachments?: DocsAttachment[];
  rootPath?: string;
  markdown?: string;
  sourceMarkdown?: string;
  sourcePath?: string;
  content?: unknown;
  quiz?: QuizConfig;
}): JSX.Element {
  return (
    <DocsStaticWorkspace
      title={title}
      homeHref={homeHref}
      {...(desc ? { description: desc } : {})}
      {...(pageTitle ? { pageTitle } : {})}
      hue={hue}
      nodes={nodes}
      {...(trees ? { trees } : {})}
      {...(sections ? { sections } : {})}
      currentPath={currPath}
      {...(rootPath ? { rootPath } : {})}
      {...(markdown !== undefined ? { markdown } : {})}
      {...(srcMd !== undefined ? { sourceMarkdown: srcMd } : {})}
      {...(srcPath !== undefined ? { sourcePath: srcPath } : {})}
      {...(content !== undefined ? { content } : {})}
      {...(quiz ? { quiz } : {})}
      attachments={attchs}
      {...(children !== undefined ? { renderContent: children } : {})}
    />
  );
}
