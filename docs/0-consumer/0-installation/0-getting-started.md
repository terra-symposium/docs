---
title: Get started
description: Create a Docs site, choose an editing workflow, and publish your pages.
---

The `Docs` repo turns Markdown files into a visualised documentation website. If your team needs to edit and publish in a browser, a developer can instead connect the Docs workspace to an existing React application. Follow the steps below in order, using the instructions for your chosen setup where they differ.

## 1. Prepare

Use Node.js 24.12 or newer and pnpm 10.30.3 or newer. Work in the project that will own your documentation. If you do not have one yet, create an empty project:

```sh
mkdir my-docs
cd my-docs
pnpm init
```

Install Docs in that project:

```sh
pnpm add @terra-symposium/docs
```

This installs the package without creating content or choosing an editing workflow. Browser editing also requires a React 19 application; a new empty project does not provide one.

### Create a standalone React editor

For a small React app that edits one controlled document, create a Vite host and install React:

```sh
pnpm create vite my-docs --template react-ts
cd my-docs
pnpm install
pnpm add react react-dom @terra-symposium/docs
```

Keep the host app as its own project and Git repository. React and React DOM are peer dependencies, so install them in the host. For local development against an unpublished checkout, use `pnpm add /path/to/terra-docs` instead of the registry package.

Import Styling's shared CSS and the Docs styles, then pass the document value and change handler:

```tsx
import { useState } from 'react';
import { Docs } from '@terra-symposium/docs';
import type { DocsValue } from '@terra-symposium/docs';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '@terra-symposium/docs/utilities.css';
import '@terra-symposium/docs/prose.css';

export default function App() {
  const [value, setValue] = useState<DocsValue>([]);
  return <Docs mode="edit" value={value} onChange={setValue} />;
}
```

This example keeps edits in memory. The host app owns loading and saving; see [Storage providers](/0-consumer/0-installation/2-storage/).

## 2. Configure storage

Select one path, complete its steps, then continue with site configuration below.

|||[Local]

Use Markdown files to publish a website. No application code is needed.

1. Create a folder named `docs` at the project root. This is where the website will read its pages.
2. Add Markdown pages under `docs/`. If `docs/index.md` is absent, the repository `README.md` is the home page by default; set `docs.readmeAsIndex` to `false` to opt out. Step 4 shows a page example.
3. Add the `docs` settings and preview/build scripts to `package.json` in step 3.
4. Edit pages in a text editor, or select **Edit** on the site and press **Save** to download an updated Markdown file. Replace the original file with the download, then commit and deploy it. The browser cannot write directly to the source repository.

Use [Tree](/0-consumer/1-authoring/0-tree/) for page order and navigation, and [Blocks](/0-consumer/1-authoring/2-blocks/) for rich content.

|||

|||[Hosted]

Use browser editing in an existing React application. The application must supply:

- Pages and routes so Docs can find a document and build its navigation tree.
- Draft storage and revision checks so edits survive reloads without overwriting another editor's work.
- Accounts and permissions for reading drafts, editing, viewing history, and publishing.
- Published content and authorized attachment URLs for readers.

A developer then connects the workspace:

1. Import `@terra-symposium/styling/global.css`, `@terra-symposium/styling/effects.css`, `@terra-symposium/docs/utilities.css`, and `@terra-symposium/docs/prose.css`, then mount `DocsWorkspace` on the application's Docs route.
2. Implement a `DocsHostAdapter` that loads the tree and documents and sends draft and publish actions to the server.
3. Enforce read and write permissions on the server. The adapter's capability flags only control which buttons appear.
4. Check that editors can save and publish while readers receive only published content.

The [host integration guide](/1-developer/3-component/0-host-integration/#connect-a-hosted-workspace) lists the required props and adapter operations. A JSON setting alone cannot enable browser editing.

|||

## 3. Configure project

For a Local site, open `package.json` and add the `scripts` and `docs` objects below. Keep the other package fields. Replace the example domain and report endpoint with your own:

```json
{
  "scripts": { "docs": "docs dev", "build": "docs build" },
  "docs": {
    "title": "Acme Docs",
    "description": "Guides for Acme users",
    "site": "https://docs.example.com",
    "base": "/",
    "out": "dist/docs",
    "host": "127.0.0.1",
    "port": 3000,
    "includeAgents": false,
    "readmeAsIndex": true,
    "errorReporting": {
      "site": "acme-docs",
      "endpoint": "https://reports.example.com/docs",
      "delivery": "http"
    }
  }
}
```

| Setting                | What to change                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`, `description` | Name the site and explain who it helps.                                                                                                                           |
| `site`, `base`         | Set the public origin. Use `base: "/handbook/"` if the site is published at `https://docs.example.com/handbook/`.                                                 |
| `out`                  | Choose the folder to publish; this example uses `dist/docs`.                                                                                                      |
| `host`, `port`         | Set the address for local preview. Change or remove these entries if you want another address, then restart the preview.                                          |
| `includeAgents`        | Set to `true` to include `docs/agents/` in navigation and search.                                                                                                 |
| `readmeAsIndex`        | Use the repository `README.md` as the Docs home page when `docs/index.md` is absent. Defaults to `true`; set to `false` to disable this fallback.                 |
| `errorReporting`       | Give this site an identifier and your own server endpoint. `delivery: "http"` sends reports to that receiver; `"email"` requires an endpoint that sends the mail. |

:::caution[Provide a real report receiver]

Docs requires an error report endpoint to build a Local site, but it does not create a receiver. The URL above is an example. Keep mail credentials on your server.

:::

For a Hosted workspace, set the site title on `DocsWorkspace` and connect routes, storage, and permissions through its host adapter. The application's own configuration controls its deployment. For a custom sidebar in an embedded site, see the [API reference](/1-developer/3-component/1-api-reference/).

## 4. Add pages

A page needs a clear title, a short description, and a body that starts with an H2 heading. For a Markdown website, put metadata at the top of each file:

:::example[A first guide]

Save this as `docs/0-guides/0-install.md`:

```md
---
title: Install Acme
description: Set up your first Acme project.
sidebar:
  label: Install
---

## Prepare your project

Install the tools your project needs before continuing.
```

:::

Folders create navigation trees and branches. Number prefixes set their order and remain in the URL; [Tree](/0-consumer/1-authoring/0-tree/) explains labels, ordering, and hidden leaves. Keep assets in their owning tree, branch, or leaf folder and use relative paths. In a hosted workspace, the application supplies equivalent leaf metadata and navigation through its adapter.

Use the [Authoring guide](/0-consumer/1-authoring/1-leaf/) to plan each page and the [Blocks reference](/0-consumer/1-authoring/2-blocks/) to choose supported content forms.

===[Optional blocks and navigation]

| Feature                                                   | How to use it                                                                                                                                                   |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Built-in tables, images, asides, tabs, math, and diagrams | Write the form shown in the [Blocks reference](/0-consumer/1-authoring/2-blocks/). They need no separate installation.                                          |
| Custom blocks                                             | A developer registers a renderer through the hosted workspace's `customBlocks` prop. A `package.json` setting cannot register a React component.                |
| Quiz and TypeScript reference                             | Authored `<Quiz data={...} />` JSON banks work without a host generator. The self-closing `<Quiz />` needs a host generator; `<TsDocs />` needs reference data. |
| Manual sidebar in an embedded site                        | A developer passes ordered `trees` to `DocsSiteLayout`. A local site uses the folders and filenames described in [Tree](/0-consumer/1-authoring/0-tree/).       |

In a hosted workspace, a developer can also disable a built-in renderer when mounting `DocsWorkspace`:

```tsx
<DocsWorkspace {...workspaceProps} blocks={{ embed: false }} customBlocks={myBlocks} />
```

Here `workspaceProps` supplies the required host, tree, route, permission, and title; `myBlocks` contains renderers registered by the application. Omit either optional prop when unused. See the [API reference](/1-developer/3-component/1-api-reference/) for the full contract.

===

## 5. Preview

For a Markdown website, start the local preview and open the address it prints:

```sh
pnpm run docs
```

For a hosted workspace, start your application's development server and open its Docs route. In either case, check the rendered headings, code, images, links, navigation, and narrow-screen layout. Follow [Validation](/0-consumer/1-authoring/3-tasks/#validation) before publishing.

|||[Preview]

Start with a project configured by [Get started](/0-consumer/0-installation/0-getting-started/). Run the preview from the directory containing `package.json`:

```sh
pnpm run docs
```

Open the address printed by the command. Edit a file under `docs/`, then check its page, navigation, search result, links, images, and narrow-screen layout. The preview is for local review; it does not publish changes.

|||

|||[Build]

When the pages are ready, stop the preview and run:

```sh
pnpm run build
```

The `docs.out` setting in `package.json` names the output folder. With `"out": "dist/docs"`, publish **the contents of `dist/docs/`** to your static host. Set `docs.site` to the public origin and `docs.base` to the path beneath it. For a site at `https://docs.example.com/handbook/`, use:

```json
{ "docs": { "site": "https://docs.example.com", "base": "/handbook/", "out": "dist/docs" } }
```

Keep the other `docs` settings from [Get started](/0-consumer/0-installation/0-getting-started/), including the required error report receiver. A successful build creates files locally; deploy them using your host's normal release process.

|||

|||[Check]

Use the public URL after deployment, since a local preview cannot prove that the host serves the correct base path or assets.

1. Open the home page and one nested page directly from their URLs.
2. Follow a sidebar link and a link inside a page; check that images and attachments load.
3. Search for a visible page. Check that a page marked `sidebar.hidden: true` stays out of navigation and search.
4. Open a missing route and confirm the site's 404 page appears.

:::caution[Private pages need host access control]

`sidebar.hidden` removes a page from navigation and search but leaves its URL available. Restrict private content at the web host.

:::

For page order and visibility, see [Tree](/0-consumer/1-authoring/0-tree/). For a fuller review of a page's content, use [Validation](/0-consumer/1-authoring/3-tasks/#validation).

|||

## 6. Publish

For a Markdown website, stop the preview and build the site:

```sh
pnpm run build
```

Publish `dist/docs/`, or the folder set by `docs.out`, with a static web host. A successful build creates the files; it does not deploy them.

For subsequent checks at the public URL, see [Preview](#5-preview), [Publish](#6-publish), and [Validation](/0-consumer/1-authoring/3-tasks/#validation).

For a hosted workspace, deploy the React application and its document API. Verify that editors can save and publish and that readers see only published content.

:::warning[Protect private content at the host]

Hiding a page from navigation does not protect its URL. Restrict a private static site at the web host. For browser editing, authenticate reads and enforce write, draft, history, and publish permissions on the server.

:::
