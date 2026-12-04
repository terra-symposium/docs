---
title: Scripts
description: Find the commands and scripts that build, check, and maintain Docs.
---

## Use package commands

Run root `package.json` commands for routine work. They select the repository configuration and keep generated paths consistent.

| Command                    | Purpose                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `pnpm run build`           | Generate the Blocks API, compile the package, and build its styles. |
| `pnpm run docs:sanitize`   | Check authored Markdown for migration and syntax issues.            |
| `pnpm run docs:tree:check` | Show proposed page and attachment renames without writing.          |
| `pnpm run hygiene:all`     | Run the configured repository quality gate.                         |
| `pnpm run test`            | Run unit and browser suites.                                        |

## Find the script owner

- `scripts/hygiene.mjs` and `hygiene-runner.mjs` run repository quality checks. `scripts/hygiene/docs/` and `scripts/hygiene/tree/` check or repair Docs source.
- `blocks-api.mjs`, `build-styles.mjs`, and `copy-runtime.mjs` create package references and runtime assets.
- `playwright-port.mjs` supports browser tests; `screenshot-deck.mjs` assembles saved captures; `uni-audit.mjs` compares rendered pages with their source.

## Regenerate the Blocks reference

The consumer Blocks guide is generated from TSDoc on the block components. Keep the ordered block IDs and guidance tags (`@docsId`, `@docsUseWhen`, `@docsSyntax`, `@docsDo`, `@docsDont`, `@docsConstraint`, `@docsTip`, `@docsInsertionStep`, and `@docsRenderedExample`) with their source in `src/components/docs/blocks/` and `src/components/docs/quiz.tsx`.

Run `pnpm run blocks:api` to validate those annotations and write `dist/cache/blocks-api.json`. The JSON is keyed by stable block ID; each entry carries the source symbol, when to use it, constraints, do/don't guidance, insertion steps, fenced example, rendered example, render kind, and editor images. `pnpm run build` runs this generator before compiling; the site passes the JSON only to `/0-consumer/1-authoring/2-blocks/`. After changing the guidance, run `pnpm run docs` and inspect that page. `pnpm run test:unit` checks the block parsing and rendering contracts; it does not replace reviewing the generated guide. Guidance-only edits affect the generated site, while changes to exported package behavior follow the normal [release path](/1-developer/2-lifecycle/2-release-and-upgrades/).

Check before fix: tree and sanitation commands have explicit check and write modes. Review a fix diff and rerun the check. The [Testing guide](/1-developer/2-lifecycle/1-tests/) explains the validation sequence; [Development](/1-developer/0-repository/0-overview/) shows where build outputs go.
