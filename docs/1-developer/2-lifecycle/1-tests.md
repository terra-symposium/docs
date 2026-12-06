---
title: Tests
description: Run Docs unit and browser suites and inspect their domain reports.
---

## Run a check

Run from the repository root after `pnpm install --frozen-lockfile`.

| Command                         | Use                                                   |
| ------------------------------- | ----------------------------------------------------- |
| `pnpm run check`                | Format, lint, and type-check source and tests.        |
| `pnpm run test:source-coverage` | Check the mapped source-to-test contracts.            |
| `pnpm run test:unit`            | Build and run Docs and Skills Node tests.             |
| `pnpm run test:browser`         | Build fixtures and sites, then run Playwright suites. |
| `pnpm run test`                 | Run unit and browser suites.                          |
| `pnpm run hygiene:all`          | Run full repository Quality checks.                   |

`config/tests.json` assigns unit and browser commands to CI. The source map in `config/test-coverage.json` covers selected complete source files; it is not a whole-repository function-coverage claim. A Playwright `--list` result confirms test selection only, not execution.

## Find the owner

Tests are grouped by product domain under `tests/`. Authoring covers Markdown and blocks; DataTable owns its helpers and UI; Workspace owns editing and navigation; Site owns Astro and published routes; Flow, Package, Reporting, and Tooling each have focused domains. Put browser cases under their domain's `browser/` folder and Node cases beside them or under `unit/` when the domain has multiple modalities.

Reusable test-only routes and fixtures live in `tests/harnesses/`; suite and report scripts live in `tests/scripts/`. Skills compiler tests remain with the separate `packages/skills` package and are run by the unit command. The checked-in `tests/README.md` gives the full tree, naming, import, and report contracts.

## Interpret evidence

The runners update exactly two durable reports: `tests/results/report.xlsx` and `tests/results/report.pptx`. A very-hidden workbook sheet stores the keyed state needed for incremental updates. Visible workbook sheets group cases by domain; the deck groups captured screenshots by domain. A focused run preserves unrun evidence, while full runs reconcile cases from executed files. Inspect the actual reports after a run and do not copy prior run counts into docs.

For Markdown or site changes, run the sanitizer, build, and affected published-site browser tests. For package or component changes, run `check`, build, the owning unit tests, and relevant browser flows. Run both browser projects when a change affects local fixtures and the published site. Keep generated output under `tests/results/`; visual baselines remain beside their owning specs and are test inputs, not run evidence.
