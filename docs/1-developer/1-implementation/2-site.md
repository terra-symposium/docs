---
title: Static site
description: Trace content discovery, route rendering, and the generated Docs website.
---

## Follow a static site request

`site/` implements the generated Markdown website. It is distinct from the reusable React components in `src/` and the Astro test harness configured under `config/`.

| Entry point                      | Responsibility                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `site/config/astro.config.mjs`   | Site integrations, plugins, routes, output, and redirects.                                 |
| `site/project-config.mjs`        | Reads consumer configuration and resolves site options.                                    |
| `site/docs-content-plugin.mjs`   | Adapts Docs Markdown and MDX content for Astro.                                            |
| `site/src/lib/catalog.ts`        | Maps content files and frontmatter to page records.                                        |
| `site/src/pages/[...slug].astro` | Renders dynamic Docs routes.                                                               |
| `site/src/components/`           | Site shell, navigation/search island, and page components.                                 |
| `site/src/routes/404.astro`      | Not-found page.                                                                            |
| `site/browser/`, `site/ssr/`     | React runtime shims selected by aliases in the Astro config for browser and server builds. |

`bin/docs.mjs` selects the site command and `config/` supplies shared build settings. The generated static output belongs to the consumer build and must not be edited as source.

## Change the owning layer

Change catalog or Markdown adaptation here when content discovery changes; change reusable editor or block behavior in [src](/1-developer/1-implementation/3-src/). Keep source content in [docs](/1-developer/0-repository/4-docs/) and copied consumer defaults in [template](/1-developer/2-lifecycle/0-template/). Use [Testing](/1-developer/2-lifecycle/1-tests/) to choose the relevant local or published browser suite.
