/**
 * config/playwright-selection.mjs
 * Selects the published-site smoke tests from the shared browser suite.
 *
 * Keep this expression shared by the main suite's inverse filter and the
 * published suite's positive filter so both commands run the same test set.
 */
export const publishedDocsSmokeTests =
  /consumer 404 returns visitors to the first available Docs leaf|published Markdown tabs respond to input|the Blocks reference preserves a labeled code sample and title spacing|standalone Astro pages mount|published Markdown uses interactive Styling controls|the Blocks reference has readable code and tight toolbar spacing|Docs syntax page has highlighted code|Docs presentation fixture|published code fixture|published MDX nodes fixture|getting started uses one code block style|published MDX fences server-render the Styling code block|published MDX task lists use the shared read-only checkbox|published MDX accordion rows have no gap between triggers|published MDX setup choices render as tabs, not accordions|prose rhythm and callout hues carry through accordions|static Markdown page downloads|Tree reference editor opens|README links to Docs pages render as links to their public routes/;
