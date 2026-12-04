---
title: CLI entry points
description: Trace the Docs command from argument parsing to initialization and site generation.
---

## Start at the command line

`bin/` contains the executable package entry points. `bin/docs.mjs` dispatches the `dev`, `build`, and `init` commands. `bin/arguments.mjs` separates Docs options from flags forwarded to Astro. `bin/init.mjs` copies the starter project into a consumer repository.

The CLI is the boundary between package consumers and the internal site implementation. It loads the current project configuration, prepares content and assets, then calls the site build or development server. The rendering and route logic lives in [site](/1-developer/1-implementation/2-site/); public UI and runtime contracts live in [src](/1-developer/1-implementation/3-src/).

## Change the right layer

- Change option parsing in `arguments.mjs` when a CLI flag or forwarded Astro option changes.
- Change dispatch or consumer-facing command behavior in `docs.mjs`.
- Change copied starter files or initialization rules in `init.mjs` and [template](/1-developer/2-lifecycle/0-template/).
- Change Markdown parsing, routes, or page rendering in [site](/1-developer/1-implementation/2-site/), not in the command wrapper.

Use the [Scripts guide](/1-developer/1-implementation/1-scripts/) for build and maintenance scripts, then follow [Testing](/1-developer/2-lifecycle/1-tests/) for CLI and integration coverage.
