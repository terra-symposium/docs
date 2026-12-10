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
| `pnpm run hygiene:all`          | Repository-wide hygiene checks.                                                           |

`config/test-coverage.json` is an exhaustive function inventory for its declared source files. The validator parses those files and requires each runtime function and callback to have one source marker and a linked assertion test, or a specific exclusion linked to the owning test. It also verifies every manifest entry and test ID against the live source and test tree. **It does not discover source files omitted from `sources`.** Before claiming repo-wide coverage, compare the scope list with every authored runtime source root and document deliberate boundaries for generated, vendored, and test-only code. Adding a file to `sources` means inventorying all of its functions, including nested callbacks; do not add a partial source scope or weaken the validator to get a green result. A marker is bookkeeping, not proof: the linked test must assert the behavior named by the row. Prefer mapping several callbacks to one owner journey only when its assertion observes their result; otherwise add a focused test. `config/tests.json` assigns the unit and browser commands to CI. A green browser listing proves discovery only; inspect the result report for execution.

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
└── results/         # one generated workbook and one PowerPoint
```

`tests/browser/` contains cross-domain browser checks such as first-paint behavior. The Skills compiler is a separate package, so its tests remain in `packages/skills/tests/`; the unit runner includes them. Do not create parallel feature folders at the root when an owning domain already exists.

`tests/site/visibility.test.mjs` owns `src/site/src/lib/visibility.mjs`: it verifies underscore-prefixed path segments across slash styles and frontmatter precedence (`sidebar.hidden`, then `hidden`, then `visibility`). A non-null sidebar value takes precedence; `null` falls through to the next authored field. The source map links both the exported predicate and its path-segment callback to these cases.

Use `<behavior>.test.mjs` for Node cases and `<flow>.spec.ts` for Playwright cases. Keep filenames short: the parent folder supplies the domain, so avoid repeating it in the filename. A test title should state the behavior and important boundary. Add a stable `@terra-test-id` when the case participates in canonical evidence or a source-coverage mapping.

## Test boundary

- Unit tests assert pure helpers, serializers, parsers, adapters, and public package contracts.
- Browser tests exercise visible controls and state transitions in a controlled local fixture or generated published site.
- The local Playwright server serves `dist/site/` with the deterministic fixture routes; the published server serves the consumer output in `dist/docs/`. Put consumer-only behavior, such as the integration-injected `/404.html`, in the published project instead of adding a duplicate route to the fixture site.
- Query custom radio controls by their accessible role and name when they do not expose a native label association. Measure the element that owns the contract: the toolbar frame is full width, while its mode control is a compact child.
- Refresh a screenshot baseline only after inspecting the actual render against the intended source change. Then rerun the same visual case without snapshot update mode.
- Package tests import `@terra-symposium/docs` or a declared package subpath when checking consumer-facing exports. Use built `dist/lib/` modules only for internal implementation contracts that need a direct unit seam.
- Browser fixtures and reusable adapters belong in `tests/harnesses/`. Keep fixtures deterministic; mock network and host behavior unless the test specifically owns that integration boundary.
- Source-coverage rows belong to assertions that prove the mapped behavior. For private callbacks, link a test only when it checks the callback's visible result. Use an explicit exclusion for generated, framework-owned, type-only, or owner-covered behavior and explain why.
- Before mapping a source file, inventory every runtime declaration and nested callback. Each function gets exactly one `@terra-test-source` marker and one manifest row; each row links one or more `@terra-test-id` cases with assertions. Use owner-covered exclusions only when the linked test observes the callback's effect. Do not mark a callback excluded just because it is private or hard to reach.
- Run `pnpm run test:source-coverage` before the unit suite. When it reports a missing source reference, compare the row with current source, then either place its marker on the live function or repair/remove the stale row with the surviving behavior and evidence accounted for. After the source markers pass, fix every unaccounted function the AST inventory reports; do not stop at the first error.

## Imports and generated files

Keep test helpers, browser fixtures, runner scripts, and test-owned configuration under `tests/`. Imports should follow the current package exports or current build output; do not preserve a stale path after a source move. Run `pnpm run build` before diagnosing a missing `dist/lib/` import.

All generated run artifacts stay under `tests/results/.staging/` until merged. Keep checked-in visual baselines beside their owning browser spec; baselines are inputs, not evidence of a passing run.

## Canonical evidence

The reporting runner keeps exactly one incrementally updated workbook and one screenshot deck:

```text
tests/results/
├── report.xlsx    # summary, diagnostics, and one sheet per domain
└── report.pptx    # captured visual evidence, grouped by domain
```

The workbook is the durable source record. A very-hidden `_terra_state` sheet retains the complete keyed merge state, including test paths, projects, viewports, errors, diagnostics, and screenshot bytes. Visible domain sheets present the same results for review. The deck groups screenshot evidence by domain; logic-only cases remain in the workbook, and a suite with no screenshots still produces a placeholder deck.

Runners upsert stable case identities. A focused run updates matching cases and preserves other domains and unrun cases. Full suite runs reconcile stale identities from the files they execute. Diagnostics describe the latest imported run; they are not a historical log. Raw screenshots, JSON reporter output, traces, and temporary workbook/deck files stay in `.staging/` and are removed after merge. If a run is interrupted, inspect that staging directory before removing it.

## Verify and report

For a source change, run `pnpm run check`, the owning unit tests, and the source-coverage validator when its mapped scope changes. Run the affected browser project for interaction, layout, or hydration changes; run both projects when behavior crosses the local and published sites. Use `pnpm exec playwright test --list --config <config>` to inspect selection, then execute the suite and inspect `tests/results/report.xlsx` and `report.pptx`.

Do not copy historical counts or green status into documentation. Record the command, result, and any remaining limitation from the run that was actually performed.

When validating multiple Terra repositories in one checkout, serialize build-and-browser runs that consume a shared local package output such as Docs `dist/lib/`. A concurrent package build can remove or replace generated modules while another repository's Playwright server is starting; a failure with missing generated modules is not valid evidence until the owning build and browser suite pass in isolation.
