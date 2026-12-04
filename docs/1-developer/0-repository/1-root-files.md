---
title: Repository files
description: Find the root manifests, policies, and automation that govern Docs.
---

## Start with the root contract

Root files define how contributors install, build, check, and publish the repository. Start at `README.md` for setup and package usage, `AGENTS.md` for repository-specific agent instructions, and `package.json` for commands, exports, and release scripts.

| Area              | Entry point                                 | Responsibility                                                                     |
| ----------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| Workspace         | `pnpm-workspace.yaml`                       | Includes the root package and `packages/*`; places the lockfile under `config/`.   |
| Package           | `package.json`                              | Defines `@terra-symposium/docs`, public exports, scripts, and packaged files.      |
| Changesets        | `.changeset/config.json`, `.changeset/*.md` | Records release intent and versioning policy.                                      |
| Automation        | `.github/workflows/`                        | Runs CI, publishing, and skill compilation workflows.                              |
| Agent discovery   | `docs/**/SKILL.md`, `.agents/skills/`       | Skill pages are source; `pnpm run skills:prepare` generates local discovery links. |
| Repository policy | `AGENTS.md`, `.gitignore`, `.npmignore`     | Guides changes and controls ignored or published files.                            |

`CHANGELOG.md` records released changes; `LICENSE` states package terms. Formatting and lint defaults live in `prettier.config.mjs` and `eslint.config.js`, while repository-specific tool settings live in [config](/1-developer/0-repository/3-config/).

## Trace the release boundary

The root package is the distributable library. Its `files` allowlist decides what npm receives; `.changeset/` and `.github/workflows/publish.yml` control versioning and publication. The starter project is copied from [template](/1-developer/2-lifecycle/0-template/), so later template edits do not silently rewrite existing consumer projects. See [Release](/1-developer/2-lifecycle/2-release-and-upgrades/) before changing exports, publish files, or workflows.

## Keep generated and local files out

`dist/`, `node_modules/`, caches, test results, and `site/.astro/` are generated or local state. They are not source areas for repository guides. Check ignore and package allowlists before adding an artifact to version control or publishing it.
