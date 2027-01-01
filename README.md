# Docs

## Overview

Terra Docs helps teams publish Markdown documentation and embed a React document editor or workspace in their applications.

- **Features:**
  - Generate static documentation websites from Markdown.
  - Embed a React editor, viewer, and host-integrated workspace.
  - Render reusable content blocks, search, and navigation.
  - Export browser edits as Markdown for source-controlled publishing.
  - Move document trees between local files and PostgreSQL.
- **Limitation:** Hosts own remote workspace access and persistence.

The package renders user-authored document content and includes HTML sanitization. Integrators must preserve sanitization and workspace boundaries; rendering does not authorize access to private content.

The package never accepts or stores API keys. Hosts that enable quiz generation should implement the `generate` callback through a server endpoint and keep `OPENAI_API_KEY` in server-side secret storage. The quiz toolbar is off by default.

## Configuration

### Prerequisites

Use Node.js 24.12 or newer and pnpm 10.30.3. React 19 and React DOM are peer dependencies for an embedded React host.

### Installation

From the repository root:

```sh
pnpm install --frozen-lockfile
```

### Usage

Follow the [consumer getting started guide](docs/0-consumer/0-installation/0-getting-started.mdx) to choose a workflow and document source, initialise a site, run it, and publish it. See [Applications](docs/1-developer/0-overview/0-overview.mdx) for code customization and architecture.

### Preserve old page URLs

In the consuming package manifest, set `docs.staticAliases` to a list of old and new paths, for example `[["/guide/start/", "/guide/0-start/"]]`. Use lowercase directory paths relative to the site base, including both slashes. Point directly to a built page. Duplicate or occupied sources and missing targets fail the build.

Static builds write a compatibility page outside search and navigation. JavaScript replaces the old history entry and preserves the query and fragment. Without JavaScript, follow the page link manually. Retain existing heading IDs and asset paths separately. Development routes are unchanged.

### Starter template

`docs init` copies only the paths listed by `bin/init.mjs`. The consumer owns those files after initialization; package upgrades do not overwrite their settings or Markdown.

| Starter file                          | Purpose                               |
| ------------------------------------- | ------------------------------------- |
| `template/package.json`               | Consumer scripts and Docs dependency. |
| `template/pnpm-workspace.yaml`        | Starter pnpm workspace declaration.   |
| `template/docs/index.md`              | Home leaf and sample content tree.    |
| `template/.github/workflows/docs.yml` | Example static site build workflow.   |
| `template/README.md`                  | Consumer setup instructions.          |

The tracked starter lockfile is not copied; dependency resolution happens on install. From a generated project, `pnpm run docs` starts the site server and `pnpm run docs:build` creates static output.

| Change                               | Owner                           |
| ------------------------------------ | ------------------------------- |
| CLI, renderer, or component behavior | Package source and release.     |
| Files copied by future initializers  | `template/` and `bin/init.mjs`. |
| Existing site settings or pages      | Consumer repository.            |

## Development

### Local servers

Start the Docs site at `http://127.0.0.1:2020`. Set `DOCS_DEV_PORT` to change its port. It refreshes search after Markdown edits and rebuilds the package after UI source edits.

```sh
pnpm run docs
```

The workspace `.zed/tasks.json` task tagged `bash-script` runs a selected README code block in Zed.

### Checks

| Command                          | Result                                  |
| -------------------------------- | --------------------------------------- |
| `pnpm run build`                 | Build the library and styles.           |
| `pnpm run docs:build`            | Build the library and static Docs site. |
| `pnpm run check`                 | Check formatting, lint, and types.      |
| `pnpm run test:source-coverage`  | Check mapped source-to-test contracts.  |
| `pnpm run test:unit`             | Run unit tests.                         |
| `pnpm run test:browser`          | Run local and published browser tests.  |
| `pnpm run test:actual-hosted`    | Test real Docs and disposable Postgres. |
| `pnpm run test:cloud-playground` | Run the same actual hosted suite.       |
| `pnpm test`                      | Run unit and browser tests.             |
| `pnpm run hygiene:all`           | Run full repository hygiene checks.     |

The Blocks API generator runs before library compilation and writes `dist/cache/blocks-api.json`. After changing its annotated source, run `pnpm run blocks:api` and inspect the rendered [Blocks guide](docs/0-consumer/1-authoring/2-blocks/index.mdx).

`config/tests.json` declares unit, local/published browser and actual-hosted browser suites. The actual-hosted suite uses an exclusively disposable local PostgreSQL cluster; see `tests/actual-hosted/README.md` for guarded cloud test instructions. The source map in `config/test-coverage.json` covers selected complete files, not all repository functions. Playwright `--list` confirms test selection, not execution.

Tests are grouped in `tests/authoring/`, `tests/datatable/`, `tests/workspace/`, `tests/site/`, `tests/flow/`, `tests/package/`, `tests/reporting/`, and `tests/tooling/`. Browser specs live in each domain's `browser/` folder; test-only routes and fixtures live in `tests/harnesses/`. Skill compiler tests live in `packages/skills/tests/`.

Test runs update `tests/results/report.xlsx` and `tests/results/report.pptx`. The workbook's hidden sheet stores keyed incremental state. Focused runs preserve unrun evidence; full runs reconcile executed files. Inspect the reports after a run instead of reusing old counts.

`pnpm run docs:sanitize` checks authored syntax. `pnpm run docs:tree:check` previews proposed page and attachment renames; review its output before applying fixes.

### Release and upgrades

The package version is in `package.json`. Changesets use `development` as their base branch. Record user-visible changes with `pnpm exec changeset`. Pull request CI runs repository hygiene before merge. The release workflow on `main` installs, builds, and publishes unless that version is already on npm.

Before merging a release, choose checks relevant to the change, inspect hygiene findings, and review the version and packed files with `npm pack --dry-run --json`. Only `package.json`'s `files` allowlist ships. Developer docs are included; repository sanitizer scripts are not. Check the allowlist and `bin/init.mjs` when changing starter files.

For each consumer upgrade:

1. Set the intended package version and reinstall to update its lockfile.
2. Review API, CSS, and Markdown changes against the integration.
3. Build the consumer and inspect routes, navigation, blocks, and assets.
4. Verify editing or publication when enabled, then restart its preview.
5. Check the deployed site separately after its release.

With pnpm, run `pnpm up @terra-symposium/docs@VERSION` using the chosen published version. Upgrading a dependency does not update copied starter files or restart a running server.

### Content migration

The sanitizer is source-checkout tooling, not part of the published npm package. Point it at authored consumer Markdown:

```sh
python3 /path/to/docs/scripts/hygiene/docs/cli.py check /path/to/consumer/docs
```

`check` is read-only and exits nonzero when it finds issues; add `--json` for machine-readable output. It checks delimiter spacing, obsolete `<CodeBlock>` and legacy `<DocsBlock>` tags, old `NodesBlock` shims, content dividers, and missing diagram data. Typed `blockGuidance` records pass through unchanged.

Use `fix` only for supported deterministic repairs, inspect every changed file, then run `check` and build the consumer site:

```sh
python3 /path/to/docs/scripts/hygiene/docs/cli.py fix /path/to/consumer/docs
```

The fixer normalizes delimiters and converts literal `<CodeBlock>` and supported `<DocsBlock>` source. It cannot reconstruct graph nodes or edges. Recover missing rich data from source history; never insert invented empty arrays to silence a finding. Remove an obsolete authored `NodesBlock` shim only when the built-in `Nodes` is available; retain unrelated imports and example code. Add a fixture under `scripts/hygiene/docs/` before extending a transformation.

### Contributing

1. Change the smallest owning source and run its check.
2. Open the affected route or component in the local site.
3. Keep examples aligned with package exports.
4. Check the package `files` allowlist before publishing.

Generated `dist/`, caches, `node_modules/`, and test results are not source. Record release intent in `.changeset/` and follow the release steps above.

## Repo

### Directories

| Area        | Responsibility                                                                    |
| ----------- | --------------------------------------------------------------------------------- |
| `bin/`      | CLI dispatch, option parsing, initialization, and source transfer.                |
| `config/`   | Package build, test harness, browser, hygiene, formatting, and lockfile settings. |
| `docs/`     | Authored documentation and skill source.                                          |
| `packages/` | Workspace packages, including the skill compiler.                                 |
| `scripts/`  | Blocks reference, styles, runtime copying, and hygiene tools.                     |
| `src/`      | Reusable components, library contracts, the Astro site, and styles.               |
| `template/` | Consumer project starter copied by `docs init`.                                   |
| `tests/`    | Unit, integration, browser, and harness coverage.                                 |

### Root files

| Root file                                      | Responsibility                                            |
| ---------------------------------------------- | --------------------------------------------------------- |
| `package.json`                                 | Package exports, scripts, and published files.            |
| `pnpm-workspace.yaml`                          | Workspace packages and lockfile location under `config/`. |
| `.changeset/`, `.github/workflows/publish.yml` | Release intent and publication.                           |
| `CHANGELOG.md`                                 | Published release history.                                |
| `.gitignore`, `.npmignore`                     | Local and published file exclusions.                      |

### Site content flow

Authored Markdown passes through the CLI and site catalog to become a route:

- `bin/docs.mjs` loads config and prepares search and assets.
- `bin/arguments.mjs` separates Docs options from Astro options.
- `bin/init.mjs` copies the consumer starter.
- `src/site/src/lib/catalog.ts` maps paths and frontmatter to page records.
- `src/site/docs-content-plugin.mjs` adapts Markdown and MDX.
- `src/site/src/pages/[...slug].astro` renders routes.

`src/site/config/astro.config.mjs` configures generated sites. `config/astro.config.mjs` configures the component test harness. Edit source instead of generated output.

### Package internals

`package.json` declares public entry points, collected in `src/lib/index.ts`.

| Source                      | Owns                                                   |
| --------------------------- | ------------------------------------------------------ |
| `src/components/docs/`      | Editor and document viewer.                            |
| `src/components/workspace/` | Local, static, and host-integrated workspaces.         |
| `src/components/datatable/` | Reusable data tables.                                  |
| `src/lib/`                  | Parsing, routing, host contracts, and diagram support. |

The skills package compiles `docs/**/SKILL.md` into ignored `.agents/skills/` links. Run `pnpm run skills:prepare` to generate them and `pnpm run skills:check` to validate them. Edit guidance in each `SKILL.md` and compiler behavior in `packages/skills/`.

### Documentation

Keep authored guides under `docs/` aligned with current package behavior. Update affected examples and rendered routes when implementation changes. Record consequential architectural decisions with context, rationale, trade-offs, and consequences; link each record from the affected source or guide.

## License

The package declares [Apache-2.0](https://github.com/terra-symposium/docs/blob/main/LICENSE). Review third-party dependency and asset terms separately.
