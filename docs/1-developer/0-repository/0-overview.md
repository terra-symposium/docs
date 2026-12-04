---
title: Repository flow
description: Trace Docs source, package code, site generation, and the starter project.
---

## Follow a page through the repository

Docs turns authored Markdown in `docs/` into a static site. The package entry points in `bin/` run the build; `site/` resolves content into routes and renders the site; `src/` contains the reusable package UI and runtime. `template/` is the starter copied into consumer projects.

```text
docs/ -> bin/ + src/ -> site/ -> generated site
                       template/ -> consumer-owned project
```

Use the area guides to find the owner of a change. [Repository](/1-developer/0-repository/1-root-files/) covers root files, CLI entry points, configuration, and Docs source. [Implementation](/1-developer/1-implementation/0-packages/) follows packages, scripts, the static site, and package source. [Lifecycle](/1-developer/2-lifecycle/0-template/) covers the consumer starter, [tests](/1-developer/2-lifecycle/1-tests/), releases, and content migration.

Use [Testing](/1-developer/2-lifecycle/1-tests/) for checks, [Release](/1-developer/2-lifecycle/2-release-and-upgrades/) for publishing and consumer upgrades, and [Content migration](/1-developer/2-lifecycle/3-content-migration/) for legacy source conversion.

## Run the Docs site

From this repository, `pnpm dev` builds the package and serves the repository's Docs tree. In a consumer project created from `template/`, `pnpm docs` runs the installed Docs CLI in development mode; `pnpm build` creates that consumer's static site.

`pnpm run docs` in this repository builds the package and this repository's static Docs site. It is not the local development server command.

## Keep ownership clear

Docs library changes belong in `src/`; compiler package changes belong in `packages/skills/`. Build configuration and generated references are owned by `config/` and `scripts/`. Static site parsing, routing, and output belong in `site/`. Consumer setup belongs in `template/`; after initialization, consumers own their copied configuration and content. Tests and fixtures verify those boundaries without becoming production inputs.
