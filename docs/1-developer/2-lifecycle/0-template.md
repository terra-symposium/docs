---
title: Starter template
description: Understand what Docs initialization copies and what consumer projects own afterward.
---

## Start from the consumer template

`template/` contains the runnable starter files copied by `docs init`. The initializer copies only the paths listed in `bin/init.mjs`; consumers then install dependencies and own the resulting project.

| Entry point                           | Purpose                                                                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `template/package.json`               | Consumer scripts: `docs dev` and `docs build`, plus the Docs dependency.                                                                     |
| `template/pnpm-workspace.yaml`        | Declares the starter's pnpm workspace. The tracked lockfile is not copied by `docs init`; dependency resolution happens during installation. |
| `template/docs/index.md`              | First page and sample content tree.                                                                                                          |
| `template/.github/workflows/docs.yml` | Example static site build workflow.                                                                                                          |
| `template/README.md`                  | Consumer-facing setup guidance.                                                                                                              |

`bin/init.mjs` copies these files. After initialization, the consumer owns the copies; package upgrades do not replace them. This boundary is why a template fix needs a release and usually an upgrade guide. See [Release](/1-developer/2-lifecycle/2-release-and-upgrades/) before changing the copy list or starter workflow.

## Preview and verify

From a generated consumer project, `pnpm docs` starts the site locally and `pnpm build` creates its static output. To inspect this template while developing the package, use the [Development](/1-developer/0-repository/0-overview/) workflow and the [Testing](/1-developer/2-lifecycle/1-tests/) consumer browser suite.
