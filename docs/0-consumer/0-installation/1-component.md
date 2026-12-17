---
title: Component integration
description: Configure Docs components and connect them to host data.
sidebar:
  hidden: true
---

```tsx
import { Docs } from '@terra-symposium/docs';
import type { DocsProps, DocsValue, DocsMode } from '@terra-symposium/docs';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '@terra-symposium/docs/utilities.css';
import '@terra-symposium/docs/prose.css';
```

Use `Docs` to edit or render one controlled Portable Text document. The host supplies its value, receives edits, and owns saving and access control.

## Imports and props

Import the component and types with Styling's shared styles and the Docs styles:

```tsx
import { Docs } from '@terra-symposium/docs';
import type { DocsProps, DocsValue, DocsMode } from '@terra-symposium/docs';
import '@terra-symposium/styling/global.css';
import '@terra-symposium/styling/effects.css';
import '@terra-symposium/docs/utilities.css';
import '@terra-symposium/docs/prose.css';
```

`value` is a Portable Text block array. Use `onChange` in edit mode to receive the updated value:

```tsx
<Docs mode="edit" value={document} onChange={setDocument} className="article-editor" />
<Docs mode="view" value={document} />
```

| Prop        | Edit mode               | View mode               |
| ----------- | ----------------------- | ----------------------- |
| `mode`      | Required: `edit`        | Required: `view`        |
| `value`     | Current document        | Document to render      |
| `onChange`  | Required; reports edits | Not accepted            |
| `className` | Optional wrapper class  | Optional wrapper class  |
| `blocks`    | Per-block opt-out flags | Per-block opt-out flags |

The component has no theme prop. Scope host-specific colors and spacing under a wrapper class.

## Rich blocks

The editor and viewer support paragraphs, headings 2–6, quotes, bold, italic, underline, strikethrough, links, and reusable rich blocks. The default registry includes accordions, tabs, tables, callouts, code, images, embeds, math, diagrams, raw Markdown, and TypeScript documentation. Code is document content; there is no raw document-code mode.

To disable a member in one instance, set its flag to `false`:

```tsx
<Docs mode="edit" value={value} onChange={setValue} blocks={{ embed: false, nodes: false }} />
```

The same options can be passed to `renderMarkdown(markdown, blocks)`. Unknown or disabled structured source stays visible as escaped source, so it is not silently discarded.

`markdownToDocsValue(source)` and `docsValueToMarkdown(value)` bridge local Markdown and visual editing. The site renderer parses `=== [Title]` accordions, adjacent `||| [Title]` tabs, `:::note[Title]` callouts, fenced code, and `<Nodes>` diagrams. Unrecognized Markdown tokens stay as raw blocks. Keep images beside their Markdown file and use relative paths.

## Data boundary

Docs emits standard Portable Text blocks with `_type: 'block'`. If the host CMS uses another format, translate values at the host boundary before passing them to Docs and translate them back when saving. Do not pass website-generated data types into the package.

## Workspace shell

`DocsWorkspace` with `variant="static"` (React) and `@terra-symposium/docs/site-layout.astro` adapt a static site to the Docs workspace. Pass `sections` as an ordered array of `{ title, groups: [{ title, leaves: [{ title, href, description?, updatedAt?, attachments? }] }] }`. Attachments belong to their leaf and appear in Attachments mode, outside the navigation tree.

Local hosts use `DocsWorkspace` with `variant="local"` and remain read-only in the browser. Remote hosts mount `TerraDocsWorkspace` with a `DocsHostAdapter`; the adapter supplies capabilities and routes reads and mutations to the host. The shared UI does not decide identity or authorization. See [Storage providers](/0-consumer/0-installation/2-storage/) for persistence and permission requirements.
