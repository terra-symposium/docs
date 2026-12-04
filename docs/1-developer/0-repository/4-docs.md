---
title: Documentation source
description: Understand how repository Markdown becomes Docs pages and routes.
---

## Separate package guides from rendered content

`docs/` has two current reader areas. `docs/0-consumer/` teaches teams how to install and author with the package. `docs/1-developer/` explains this repository's implementation and maintenance. Each leaf is a Markdown file or a folder with `index.md`; its path and frontmatter determine its route and sidebar position.

The consumer [page-writing guide](/0-consumer/1-authoring/1-leaf/) and [Blocks guide](/0-consumer/1-authoring/2-blocks/) define current authoring rules. Use them when changing Docs content, not implementation contracts. Repository setup and package behavior belong in this Developer tree.

## Follow content into the site

`bin/docs.mjs` starts or builds the site from the selected content root. The site catalog reads page paths and metadata; rendering and navigation are implemented in [site](/1-developer/1-implementation/2-site/). The component and block behavior is implemented in [src](/1-developer/1-implementation/3-src/), while checked examples live in [fixtures](/1-developer/4-fixture/0-fixtures/).

Historical schema excerpts and recovered notes live in `archive/`, outside the served tree. They preserve provenance and are not current authoring rules. Do not add archival material to a consumer or Developer branch without restoring a clear current reader outcome.

## Check a content change

Run `pnpm run docs:sanitize` for supported syntax checks and `pnpm run docs:tree:check` for route and attachment naming. Build the site, open the changed route, and check links and narrow layout. See [Testing](/1-developer/2-lifecycle/1-tests/) for the complete validation choices.
