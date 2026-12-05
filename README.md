# Docs

## Overview

Terra Docs is a reusable React document editor and viewer, Markdown site generator, and documentation workspace.

- **Features:**
  - Generate static documentation websites from Markdown.
  - Embed a React editor, viewer, and host-integrated workspace.
  - Render reusable content blocks, search, and navigation.
  - Export browser edits as Markdown for source-controlled publishing.
- **Limitations:** Hosts must supply authorization and persistence for remote workspaces.

The package renders user-authored document content and includes HTML sanitization. Integrators must preserve sanitization and workspace boundaries; rendering does not authorize access to private content.

The package never accepts or stores API keys. Hosts that enable quiz generation should implement the `generate` callback through a server endpoint and keep `OPENAI_API_KEY` in server-side secret storage. The quiz toolbar is off by default.

## Configuration

### Installation

Requires Node.js 24.12+ and pnpm 10.30.3. From the repository root:

```sh
pnpm install --frozen-lockfile
```

### Usage

The local Docs site renders checked-out Markdown and lets editors download an updated Markdown file with Save; replace the source file and commit it to publish the edit. It refreshes its search index when Markdown changes, and rebuilds the package and reloads the page when Docs UI source changes. Live rebuilds keep the current `dist/lib` output in place while compiling, so an in-progress build cannot remove a stylesheet that Astro is serving.

To build the package and a static copy of its Docs site, run this separately:

```sh
pnpm run docs
```

Build the library with `pnpm run build` and run package checks with `pnpm run check`.

## Development

### Local servers

Start the Docs site and open it in your browser. It uses port `2020`; set `DOCS_DEV_PORT` to choose another port.

```sh
pnpm run dev
```

`pnpm run docs:dev` is an alias for the same server.

```sh
pnpm run docs:dev
```

### Checks

Run `pnpm run test:unit`, `pnpm run test:browser`, or `pnpm test` for both. The [Testing guide](docs/1-developer/2-lifecycle/1-tests.md) explains the checks, browser coverage, and CI.

### Usage examples

### Create a repository Docs site

The [getting started guide](docs/0-consumer/0-installation/0-getting-started.md) begins with an empty project and lets you choose local Markdown or hosted browser editing. If you have already chosen a local Markdown site, the initializer copies a starter with `docs/index.md` and installs its dependencies:

```sh
pnpm dlx @terra-symposium/docs init my-docs
```

Start the new site's local server and open it in your browser:

```sh
pnpm --dir my-docs run docs
```

Add Markdown files under `my-docs/docs/`, then build the site:

```sh
pnpm --dir my-docs run build
```

The package creates routes, navigation, the Terra workspace, search index, and 404 page. `docs/index.md` is the home leaf; folders under `docs/` form trees and branches, and Markdown files form leaves. Numeric filename prefixes set their order. MDX files can import interactive examples. Optional leaf frontmatter supports `title`, `description`, `hue`, and `sidebar` fields (`label` and `hidden`). Build output defaults to `dist/docs/`.

The Docs content root is also the default package root for resolving the consumer's dependencies. If a repository keeps its package manifest and `node_modules` in a nested directory, set `DOCS_PACKAGE_ROOT` to that directory relative to the Docs content root (for example, `DOCS_PACKAGE_ROOT=config pnpm --dir config run build`). `DOCS_ROOT` continues to select the directory containing `docs/` and the build output.

Every Docs site must configure `docs.errorReporting` in its package manifest with `site` and `endpoint`. Use `delivery: "http"` (the default) for a receiver that durably stores structured reports, or `delivery: "email"` for a server endpoint that sends the report to its configured mail address and returns success only after acceptance. The browser never holds mail credentials. `DOCS_ERROR_REPORT_ENDPOINT` can override the endpoint locally. A failed receiver leaves the fallback usable and does not claim that the error was recorded.

Move the full agent tree into `docs/agents/`. `SKILL.md` files there route as the index leaf for their folder, so the complete tree uses normal Docs navigation, search, and asset handling. The Agents tree is included by default. Set `docs.includeAgents` to `false` in the repository's `package.json`, or pass `--agents false`, to hide it for one Docs instance.

Set each site's `title` and `description` explicitly in its `docs` configuration in `package.json` (or pass `--title` and `--description`). The launcher does not infer site metadata from the npm package name or description. Configure `docs.base`, `docs.site`, and `docs.out` alongside those values. Each repository builds its own site; the starter CI checks builds and leaves deployment to the repository owner.

### Create an instance

For a site, start with the [getting started guide](docs/0-consumer/0-installation/0-getting-started.md). Developers embedding the editor in an existing React 19 app can install the component separately:

```sh
pnpm add @terra-symposium/docs
```

```tsx
import { Docs } from '@terra-symposium/docs';
import type { DocsValue } from '@terra-symposium/docs';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '@terra-symposium/docs/utilities.css';
import '@terra-symposium/docs/prose.css';
```

Markdown hosts can use `renderMd`, `mdToDocsVal`, and `docsValToMd`; remote hosts implement the [host integration contract](docs/1-developer/3-component/0-host-integration.md).

### Embed a Docs workspace

The shared workspace accepts trees containing branches and leaves. Each leaf owns its attachment links; files are never navigation entries. The host provides URLs, storage, access decisions, and mutations.

```tsx
import { DocsSiteLayout } from '@terra-symposium/docs';
import type { DocsTree } from '@terra-symposium/docs';

const trees: DocsTree[] = [
  {
    title: 'Guides',
    branches: [
      {
        title: 'Getting started',
        leaves: [
          {
            title: 'Install',
            href: '/install/',
            attachments: [{ title: 'Example PDF', href: '/files/install/example.pdf' }],
          },
        ],
      },
    ],
  },
];

<DocsSiteLayout
  title="My Docs"
  nodes={[]}
  trees={trees}
  currentPath="/install/"
  attachments={trees[0].branches[0].leaves[0].attachments}
>
  <article>Document content</article>
</DocsSiteLayout>;
```

`DocsSiteLayout` delegates to the canonical shared workspace and is intended for static React pages. Repository-backed hosts should use `DocsLocalWorkspace`, which loads each leaf and its adjacent attachments from the host-provided tree. In either local surface, Save downloads an updated Markdown file; the host does not write to the repository. Remote hosts should use `DocsWorkspace` with a `DocsHostAdapter`; the adapter supplies the original tree controls and performs create, rename, duplicate, reorder, attachment, export, and delete operations after applying the host's own permission checks.

The reusable block registry includes accordions, tabs, tables, callouts, code, images, embeds, math, diagrams, raw Markdown, and TypeScript documentation. All are available by default; hosts can disable individual members with the `blocks` prop. Local repository pages can be edited in the browser and exported as Markdown, but publishing still requires replacing and deploying the source file.

Hosts can enable the ephemeral leaf quiz flow with `quiz={{ toolbar: true, generate }}` on `DocsLocalWorkspace`, `DocsStaticWorkspace`, or `DocsWorkspace`. The `generate` callback receives the current leaf title and Markdown plus the requested question count and types, and must return JSON shaped as `{ title, questions }`. Multiple-choice questions use `{ type: 'multipleChoice', prompt, opts, answer, explanation?, section? }`; keyword questions use `{ type: 'keyword', prompt, answers, keywords?, explanation?, section? }`. Individual leaves can expose that generated flow with the `<Quiz />` Markdown component. Source-controlled quiz banks live in a sibling `quiz.json` beside the leaf’s `index.md`; each question contains `title`, `prompt`, and `answer` strings, rendered as Markdown. The static Docs site loads and validates the file automatically. Other workspace hosts pass the parsed bank as `authoredQuiz`.

### Contributing

Document interface changes and keep consumer examples aligned with package exports. To work on the package itself, clone this repository and use `pnpm dev`; the Docs site is the development host for both Markdown and package UI changes.

## Repo

### Structure

- `src/`: reusable editor, workspace, block, and rendering components.
- `site/`: Astro application for the Docs website.
- `docs/`: project documentation.
- `template/`: starter static documentation site.
- `bin/`: published Docs command-line entry point.
- `scripts/`: build, generation, and maintenance tools.
- `tests/`: unit, integration, and browser coverage.

### Documentation

Keep usage examples aligned with current package behavior. Record consequential architectural decisions as concise, source-controlled project memory, with context, rationale, trade-offs, and expected consequences; link the record from affected implementation or guidance.

## License

The package declares [Apache-2.0](LICENSE). Review third-party dependency and asset terms separately.
