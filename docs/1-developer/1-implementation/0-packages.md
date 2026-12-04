---
title: Workspace packages
description: Find the separate skills compiler and understand its relationship to Docs.
---

## Know what the workspace includes

The root pnpm workspace includes this Docs package and `packages/*`. Today the separate package is `packages/skills/`, published as `@terra-symposium/skills`. It compiles repository `SKILL.md` sources into the agent discovery format.

| Entry point                               | Responsibility                                               |
| ----------------------------------------- | ------------------------------------------------------------ |
| `packages/skills/package.json`            | Package exports, dependencies, scripts, and published files. |
| `packages/skills/bin/terra-skills.mjs`    | `prepare` and `check` command interface.                     |
| `packages/skills/src/index.mjs`           | Skill discovery, compilation, and validation.                |
| `packages/skills/tests/compiler.test.mjs` | Compiler behavior tests.                                     |
| `packages/skills/scripts/copy-docs.mjs`   | Copies the compiler's supported Docs authoring references.   |

The root repository uses the compiler through `pnpm run skills:prepare` and `pnpm run skills:check`. Skills themselves are authored under `docs/**/SKILL.md`; the package stays separate because it is a reusable, independently testable compiler with its own package boundary.

## Follow a skill change

Read [Skill authoring](/1-developer/5-agent-tooling/1-skill-authoring/) before editing a source skill. Change compiler behavior in this package and test it here; change repository-specific skill text in its `SKILL.md`. The root [automation files](/1-developer/0-repository/1-root-files/) describe when skills are prepared in CI.
