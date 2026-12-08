---
title: Configuration
description: Locate the settings that shape package builds, Docs sites, and repository checks.
---

## Find the configuration owner

`config/` centralizes settings shared by package builds, generated sites, and validation. The root `package.json` selects commands; these files configure the tools those commands invoke.

| Concern              | Entry points                                                               | Used by                                   |
| -------------------- | -------------------------------------------------------------------------- | ----------------------------------------- |
| Build and site       | `astro.config.mjs`, `tsconfig.json`, `tailwind.*.mjs`                      | Package compilation and Astro output.     |
| Browser coverage     | `playwright*.ts`, `playwright-selection.mjs`, `tests.json`                 | Local, static, and published-site suites. |
| Hygiene              | `hygiene.json`, `python-hygiene-requirements.txt`, `tsconfig.hygiene.json` | Repository hygiene and type checks.       |
| Formatting and hooks | `.prettierrc.json`, `.prettierignore`, `husky/pre-commit`                  | Formatting and commit-time validation.    |
| Workspace install    | `pnpm-lock.yaml`, `.nvmrc`                                                 | Dependency resolution and Node selection. |

The Astro test configuration in `config/astro.config.mjs` builds the component harness site. The separate static Docs site configuration is in `site/config/astro.config.mjs`. Keep that distinction in mind when changing build inputs.

## Make a configuration change

Update the smallest owning file, then run its configured command from the repository root. For browser selection, read the matching [Testing](/1-developer/2-lifecycle/1-tests/) section; for generated package or site output, follow [Scripts](/1-developer/1-implementation/1-scripts/) and [Site](/1-developer/1-implementation/2-site/).
