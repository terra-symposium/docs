/**
 * src/site/src/lib/catalog.ts
 * Builds the page catalog and navigation used by the generated Docs site.
 */

/// <reference types="vite/client" />

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { getHue } from '@terra-symposium/styling';
import blockApi from '../../../../dist/cache/blocks-api.json';
import { parse as parseYaml } from 'yaml';
import { parseQuiz } from '../../../../dist/lib/components/docs/quiz.js';
import { siteImageUrls } from '../../../lib/docs/local-markdown.js';
import { findContainerIndex, isSidebarHidden } from './visibility.mjs';
import { pageHref } from './routes.js';

// COMPONENTS
import * as HygieneRegex from '../../../lib/regex.mjs';

// TYPES
import type { MDXContent } from 'astro';
import type { DocsNavNode } from '../../../../dist/lib/lib/index.js';
import type { QuizDocument } from '../../../../dist/lib/lib/index.js';

export { pageHref } from './routes.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Renderable Docs page metadata derived from its Markdown source and frontmatter.
 */
export type SitePage = {
  file: string;
  slug: string;
  title: string;
  sidebarLabel?: string;
  description: string;
  hue?: number | null;
  hidden: boolean;
  markdown: string;
  sourceMarkdown: string;
  mdxContent?: MDXContent;
  authoredQuiz?: QuizDocument;
};

/**
 * In-progress navigation node whose children are indexed by route segment.
 */
type MutableNode = Omit<DocsNavNode, 'children'> & { children: Map<string, MutableNode> };

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

// @terra-test-source docs.site.catalog.general-separator-regex
/**
 * Matches hyphens and underscores that separate words in route labels.
 *
 * @return A global regular expression for replacing route word separators.
 */
const G_REGEX = () => HygieneRegex.REGEX_G_REGEX_8();
// @terra-test-source docs.site.catalog.order-prefix-regex
/**
 * Matches a numeric ordering prefix at the start of a route segment.
 *
 * @return A regular expression for extracting the leading numeric order.
 */
const ORDER_PREFIX_REGEX = () => /^(\d+)[-_]+/;
// @terra-test-source docs.site.catalog.word-initial-regex
/**
 * Matches the first Unicode letter after a word boundary for title capitalization.
 *
 * @return A global Unicode-aware regular expression for capitalizing word initials.
 */
const B_P_L_GU_REGEX = () => HygieneRegex.REGEX_B_P_L_GU_REGEX();
// @terra-test-source docs.site.catalog.route-slash-regex
/**
 * Matches leading or trailing slashes that should be removed from a path.
 *
 * @return A regular expression that matches leading or trailing slashes.
 */
const G_CLASS_2 = () => HygieneRegex.REGEX_G_REGEX_35();
/**
 * Matches a leading YAML frontmatter block in a Markdown or MDX page.
 */
const S_N_S_S_N_S_N_REGEX = /^---\s*\n([\s\S]*?)\n---\s*\n/;

const pageInputs = import.meta.glob<string>('/docs/**/*.{md,mdx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
// Repository-authored MDX is compiled by Astro so imports resolve through Vite's build graph.
// The parallel raw glob above remains the source of truth for downloads and metadata.
// The generated Blocks guidance leaf intentionally uses the Docs renderer so its shared block registry and live controls remain available.
const mdxContentInputs = import.meta.glob<MDXContent>(['/docs/**/*.mdx', '!/docs/0-consumer/1-authoring/2-blocks/index.mdx'], {
  eager: true,
  import: 'Content',
});
declare const __DOCS_README_SOURCE__: string | null;
const hasReadmeIndex =
  !Object.keys(pageInputs).some(
    // @terra-test-source docs.site.catalog.readme-index-detection
    (f) => /\/docs\/index\.mdx?$/i.test(f),
  ) && __DOCS_README_SOURCE__ !== null;
export const readmeAsIndex = hasReadmeIndex;
if (hasReadmeIndex) {
  // README links resolve from the repository root on GitHub, but from `/` on
  // the generated site. Map local docs links to their public routes here.
  pageInputs['/docs/index.md'] = __DOCS_README_SOURCE__!.replace(
    /\]\(docs\/(.*?)\.(?:md|mdx)(#[^)]*)?\)/g,
    // @terra-test-source docs.site.catalog.rewrite-readme-links
    (_link, path: string, fragment = '') => `](/${path.replace(/\/index$/i, '')}/${fragment})`,
  );
}
const containerIndex = findContainerIndex(
  Object.keys(pageInputs).map(
    // @terra-test-source docs.site.catalog.container-paths
    (f) => f.replace(HygieneRegex.REGEX_DOCS_REGEX_3(), ''),
  ),
);
if (containerIndex) throw new Error(`Tree and branch folders cannot have index pages: docs/${containerIndex}. Move this content to a named leaf.`);
const quizInputs = import.meta.glob<string>('/docs/**/quiz.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});
// @terra-test-source docs.site.catalog.quiz-leaf-directory
/**
 * Returns the leaf directory key shared by its page and authored quiz file.
 *
 * @param file - Imported page or quiz filename.
 *
 * @return Path with the leaf filename removed.
 */
const leafDir = (file: string): string => file.replace(/(?:index\.mdx|quiz\.json)$/, '');
const authoredQuizzes = new Map<string, QuizDocument>();
for (const [file, src] of Object.entries(quizInputs)) {
  try {
    authoredQuizzes.set(leafDir(file), parseQuiz(JSON.parse(src)));
  } catch (err) {
    throw new Error(`Invalid authored quiz in ${file}: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
}
const base = import.meta.env.BASE_URL;
const routes = new Map<string, string>();
/**
 * Builds the page catalogue from repository Markdown and its frontmatter.
 *
 * @docsId frontmatter
 * @docsUseWhen Every repository-backed leaf needs a title and description before its body.
 * @docsConstraint Put title and description in frontmatter.
 * @docsConstraint Keep titles within 48 characters.
 * @docsConstraint Keep descriptions within 85 characters.
 * @docsConstraint Keep each metadata value on one line.
 * @docsConstraint Local navigation order comes from filenames.
 * @docsDo Describe the page purpose, not its source filename or format.
 * @docsDo Check host-specific metadata against that host’s schema before adding it.
 * @docsDo Use numbered filenames when setting local navigation order.
 * @docsDont Do not add metadata the catalogue does not read.
 * @docsDont Do not split a title or description across lines.
 * @docsTip Make metadata specific to the page.
 * @docsInsertionStep Put the YAML fence at the start of the Markdown leaf.
 * @docsInsertionStep Enter one-line title and description values.
 * @docsSyntax
 * ```mdx
 * ---
 * title: Save Docs edits
 * description: Receive editor changes and save them in the host.
 * ---
 *
 * ## Save edits
 * ```
 * @docsRenderedExample
 * # Save Docs edits
 *
 * *Receive editor changes and save them in the host.*
 *
 * ## Save edits
 */
export const sitePages: SitePage[] = Object.entries(pageInputs)
  .filter(
    // @terra-test-source docs.site.catalog.filter-skill-index
    ([f]) => {
      // Explicit folder indexes are reader-facing pages; a colocated SKILL.md
      // remains source material for its skill and must not claim the same route.
      if (!/\/SKILL\.md$/i.test(f)) return true;
      const dir = f.replace(/SKILL\.md$/i, '');
      return !Object.keys(pageInputs).some(
        // @terra-test-source docs.site.catalog.has-folder-index
        (c) => c === `${dir}index.md` || c === `${dir}index.mdx`,
      );
    },
  )
  .map(
    // @terra-test-source docs.site.catalog.build-page
    ([f, src]) => {
      const relativeFile = f.replace(HygieneRegex.REGEX_DOCS_REGEX_3(), '');
      const blockSlug = /^1-developer\/1-components\/2-blocks\/(?:\d+-)?([^/]+)\.mdx$/.exec(relativeFile)?.[1];
      const blockReference = blockSlug ? blockApi[blockSlug as keyof typeof blockApi] : undefined;
      const authoredQuiz = authoredQuizzes.get(leafDir(f));
      if (!['index.md', 'index.mdx'].includes(relativeFile.toLowerCase()) && !relativeFile.includes('/')) throw new Error(`Markdown pages must be grouped in folders directly under docs/: ${f}`);
      const slug = f
        .replace(HygieneRegex.REGEX_DOCS_REGEX_2(), '')
        .replace(HygieneRegex.REGEX_MD_MDX_I_REGEX_2(), '')
        .replace(HygieneRegex.REGEX_SKILL_I_REGEX(), '')
        .replace(HygieneRegex.REGEX_INDEX_I_REGEX_2(), '')
        .replace(G_CLASS_2(), '');
      if (routes.has(slug)) throw new Error(`Duplicate Docs route "${slug || '/'}": ${routes.get(slug)} and ${f}`);
      routes.set(slug, f);
      const markdown = src ?? '';
      // hygiene-ignore single-use -- Keep YAML source extraction separate so parse failures retain page context.
      const frontmatterSrc = S_N_S_S_N_S_N_REGEX.exec(markdown)?.[1] ?? '';
      let frontmatter: {
        title?: string;
        description?: string;
        hue?: number | null;
        label?: string;
        hidden?: boolean;
        visibility?: 'visible' | 'hidden';
        sidebar?: { label?: string; hidden?: boolean; order?: number };
        order?: number;
      };
      try {
        frontmatter = (parseYaml(frontmatterSrc) ?? {}) as typeof frontmatter;
      } catch (err) {
        throw new Error(`Invalid Docs frontmatter in ${f}: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
      }
      for (const [field, limit] of [
        ['title', 48],
        ['description', 85],
      ] as const) {
        const val = frontmatter[field];
        if (val === undefined) continue;
        if (typeof val !== 'string' || Array.from(val).length > limit) throw new Error(`Docs ${field} must be a string of at most ${limit} characters: ${f}`);
      }
      if ('order' in frontmatter || (frontmatter.sidebar && 'order' in frontmatter.sidebar)) throw new Error(`Docs page order comes from its filename, not frontmatter: ${f}`);
      const title =
        (blockReference && 'title' in blockReference && typeof blockReference.title === 'string' ? blockReference.title : undefined) ??
        frontmatter.title ??
        (HygieneRegex.REGEX_S_S_S_M_REGEX().exec(markdown.replace(S_N_S_S_N_S_N_REGEX, ''))?.[1]?.trim() ||
          (slug.split('/').at(-1) || 'Overview').replace(G_REGEX(), ' ').replace(
            B_P_L_GU_REGEX(),
            // @terra-test-source docs.site.catalog.capitalize-title
            (initial) => initial.toUpperCase(),
          ));
      if (Array.from(title).length > 48) throw new Error(`Docs title must be at most 48 characters: ${f}`);
      return {
        file: f,
        slug,
        title,
        ...((frontmatter.sidebar?.label ?? frontmatter.label) ? { sidebarLabel: frontmatter.sidebar?.label ?? frontmatter.label } : {}),
        description: blockReference?.useWhen ?? frontmatter.description ?? '',
        ...(frontmatter.hue !== undefined ? { hue: frontmatter.hue } : {}),
        hidden: isSidebarHidden(relativeFile, frontmatter),
        markdown: siteImageUrls(markdown.replace(S_N_S_S_N_S_N_REGEX, ''), relativeFile, base),
        sourceMarkdown: markdown,
        ...(mdxContentInputs[f] ? { mdxContent: mdxContentInputs[f] } : {}),
        ...(authoredQuiz ? { authoredQuiz } : {}),
      };
    },
  )
  .sort(
    // @terra-test-source docs.site.catalog.sort-pages
    (l, r) => l.file.localeCompare(r.file, undefined, { numeric: true }),
  );
const rootNodes = new Map<string, MutableNode>();
/**
 * Navigation tree built from the visible pages after their routes are registered.
 */
export const siteNavigation: DocsNavNode[] = [];
const pending: { source: Map<string, MutableNode>; target: DocsNavNode[] }[] = [{ source: rootNodes, target: siteNavigation }];

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

// @terra-test-source docs.site.catalog.navigation-label
/**
 * Creates a display label from a route segment by replacing separators and capitalizing words.
 *
 * @param val Route segment to display in navigation.
 *
 * @return Human-readable navigation text.
 */
function label(val: string): string {
  return val
    .replace(ORDER_PREFIX_REGEX(), '')
    .replace(G_REGEX(), ' ')
    .replace(
      B_P_L_GU_REGEX(),
      // @terra-test-source docs.site.catalog.capitalize-navigation-label
      (l) => l.toUpperCase(),
    );
}

// @terra-test-source docs.site.catalog.navigation-title
/**
 * Removes a route's numeric ordering prefix from its displayed page title.
 *
 * @param title Authored or generated page title.
 * @param routeSegment Final route segment associated with the page.
 *
 * @return The title without the route's ordering prefix when present.
 */
function pageNavigationTitle(title: string, routeSegment: string): string {
  const prefix = ORDER_PREFIX_REGEX().exec(routeSegment)?.[1];
  if (!prefix) return title;
  return title.replace(new RegExp(`^\\s*${prefix}[-_\\s]+`), '').trim();
}

// @terra-test-source docs.site.catalog.page-for-slug
/**
 * Looks up a page by its normalized route slug.
 *
 * @param slug Route slug to find.
 *
 * @return The matching page, or `undefined` when the catalog has no such route.
 */
export function pageForSlug(slug: string): SitePage | undefined {
  return sitePages.find(
    // @terra-test-source docs.site.catalog.find-page
    (p) => p.slug === slug,
  );
}

// @terra-test-source docs.site.catalog.hue-for-page
/**
 * Resolves a page's initial hue from its explicit metadata or owning tree.
 *
 * @param page - Current page, if the route is backed by a Markdown document.
 *
 * @return The page or tree hue, or the established default when no tree exists.
 */
export function hueForPage(page: SitePage | undefined): number | null {
  if (page?.hue !== undefined) return page.hue;
  const segments = page?.slug.split('/').filter(Boolean) ?? [];
  let nodes = siteNavigation;
  let hue: number | null | undefined;
  for (const segment of segments) {
    const node = nodes.find(
      // @terra-test-source docs.site.catalog.find-navigation-node
      (i) => i.id?.split('/').at(-1) === segment,
    );
    if (!node) break;
    if (node.hue !== undefined) hue = node.hue;
    nodes = node.children ?? [];
  }
  if (hue !== undefined) return hue;
  return (
    siteNavigation.find(
      // @terra-test-source docs.site.catalog.find-default-hue
      (n) => n.hue !== undefined,
    )?.hue ?? 145
  );
}

if (sitePages.length === 0 && !hasReadmeIndex) throw new Error('No Markdown files found in docs/. Add docs/index.md to start a Docs site.');
for (const page of sitePages.filter(
  // @terra-test-source docs.site.catalog.visible-navigation-pages
  (i) => !i.hidden && i.slug !== '' && i.slug !== '404',
)) {
  let currNodes = rootNodes;
  let curr: MutableNode | undefined;
  let prefix = '';
  for (const segment of page.slug.split('/').filter(Boolean)) {
    prefix = prefix ? `${prefix}/${segment}` : segment;
    let node = currNodes.get(segment);
    if (!node) {
      node = {
        id: prefix,
        title: label(segment),
        ...(prefix === segment ? { hue: getHue(label(segment)) } : {}),
        children: new Map(),
      };
      currNodes.set(segment, node);
    }
    curr = node;
    currNodes = node.children;
  }
  if (curr)
    Object.assign(curr, {
      id: page.slug || 'index',
      title: pageNavigationTitle(page.sidebarLabel ?? page.title, page.slug.split('/').at(-1) ?? ''),
      href: pageHref(page.slug, base),
      ...(page.description ? { description: page.description } : {}),
      ...(page.hue !== undefined ? { hue: page.hue } : {}),
    });
}
while (pending.length) {
  const branch = pending.pop();
  if (!branch) continue;
  for (const { children, ...node } of branch.source.values()) {
    const child: DocsNavNode = { ...node };
    if (children.size) {
      child.children = [];
      pending.push({ source: children, target: child.children });
    }
    branch.target.push(child);
  }
}
