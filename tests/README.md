# Docs test suite

## Run

Run commands at the repository root. `pnpm install --frozen-lockfile` installs the pinned workspace.

| Command                         | Runs                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `pnpm run check`                | Prettier, ESLint, and TypeScript checks.                                                  |
| `pnpm run test:source-coverage` | Validate the mapped source-to-assertion contract.                                         |
| `pnpm run test:unit`            | Coverage validation, package build, Docs and Skills Node tests, then report update.       |
| `pnpm run test:browser`         | Build Docs and both sites, run local and published Playwright suites, then report update. |
| `pnpm run test`                 | Unit and browser suites, in sequence.                                                     |
| `pnpm run hygiene:all`          | Repository-wide Quality checks.                                                           |

The source-coverage plan is bounded to files named by `config/test-coverage.json`; it does not establish that every function in Docs has a test. `config/tests.json` assigns the unit and browser commands to CI. A green browser listing proves discovery only; inspect the result report for execution.

## Domains and files

Put a test beside its product area. The domain directory identifies ownership; the `browser/` or `unit/` child identifies how that behavior is exercised.

```text
tests/
├── authoring/       # Markdown, blocks, quizzes, sanitizing, editing
│   └── browser/     # editor and published Markdown flows
├── datatable/       # table helpers, persistence payloads, rendered table UI
│   ├── unit/
│   └── browser/
├── flow/            # graph layout helpers
├── package/         # package exports and public contracts
├── reporting/       # report merge and retention rules
├── site/            # Astro setup, routes, styles, published-site behavior
├── tooling/         # CLI, fixtures, and render-audit helpers
├── workspace/       # local/hosted workspace state and editing
│   └── browser/
├── harnesses/       # reusable test-only pages, data, and adapters
├── scripts/         # suite runners and report consolidation
└── results/         # generated canonical reports and screenshot evidence
```

`tests/browser/` contains cross-domain browser checks such as first-paint behavior. The Skills compiler is a separate package, so its tests remain in `packages/skills/tests/`; the unit runner includes them. Do not create parallel feature folders at the root when an owning domain already exists.

Use `<behavior>.test.mjs` for Node cases and `<flow>.spec.ts` for Playwright cases. Keep filenames short: the parent folder supplies the domain, so avoid repeating it in the filename. A test title should state the behavior and important boundary. Add a stable `@terra-test-id` when the case participates in canonical evidence or a source-coverage mapping.

## Test boundary

- Unit tests assert pure helpers, serializers, parsers, adapters, and public package contracts.
- Browser tests exercise visible controls and state transitions in a controlled local fixture or generated published site.
- Package tests import `@terra-symposium/docs` or a declared package subpath when checking consumer-facing exports. Use built `dist/lib/` modules only for internal implementation contracts that need a direct unit seam.
- Browser fixtures and reusable adapters belong in `tests/harnesses/`. Keep fixtures deterministic; mock network and host behavior unless the test specifically owns that integration boundary.
- Source-coverage rows belong to assertions that prove the mapped behavior. For private callbacks, link a test only when it checks the callback's visible result. Use an explicit exclusion for generated, framework-owned, type-only, or owner-covered behavior and explain why.
- Before mapping a source file, inventory its declarations and nested callbacks. The validator expects complete coverage for each file in the bounded map; do not add a partial file or add marker comments without an assertion.

## Imports and generated files

Keep test helpers, browser fixtures, runner scripts, and test-owned configuration under `tests/`. Imports should follow the current package exports or current build output; do not preserve a stale path after a source move. Run `pnpm run build` before diagnosing a missing `dist/lib/` import.

All generated run artifacts go under `tests/results/`. Do not write screenshots, JSON reporter output, temporary builds, or spreadsheets beside source tests. Keep checked-in visual baselines beside their owning browser spec; baselines are inputs, not evidence of a passing run.

## Canonical evidence

The reporting runner keeps one incrementally updated workbook and one screenshot deck:

```text
tests/results/
├── report.xlsx    # summary, diagnostics, and one sheet per domain
├── report.pptx    # captured visual evidence, grouped by domain
└── images/        # screenshots referenced by the ledger
```

The workbook is the durable source record. A very-hidden `_terra_state` sheet retains the complete keyed merge state, including test paths, projects, viewports, errors, diagnostics, and screenshot references. Visible domain sheets present the same results for review. The deck groups screenshot evidence by domain; logic-only cases remain in the workbook, and a suite with no screenshots still produces a placeholder deck.

Runners upsert stable case identities. A focused run updates matching cases and preserves other domains and unrun cases. Full suite runs reconcile stale identities from the files they execute. Diagnostics describe the latest imported run; they are not a historical log. The reporter removes generated staging and unreferenced reporter screenshots after a successful import. If a run is interrupted, inspect `tests/results/.staging/` before removing it.

## Verify and report

For a source change, run `pnpm run check`, the owning unit tests, and the source-coverage validator when its mapped scope changes. Run the affected browser project for interaction, layout, or hydration changes; run both projects when behavior crosses the local and published sites. Use `pnpm exec playwright test --list --config <config>` to inspect selection, then execute the suite and inspect `tests/results/report.xlsx` and `report.pptx`.

Do not copy historical counts or green status into documentation. Record the command, result, and any remaining limitation from the run that was actually performed.
