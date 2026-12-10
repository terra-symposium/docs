---
name: docs-content-parity
description: Parity Docs content while preserving source meaning and coverage.
skill: true
sidebar:
  hidden: true
metadata:
  related-files:
    - docs/0-consumer/1-authoring/3-tasks.mdx
---

# Parity Docs content

**Purpose**

Find the first point where source meaning differs from what the reader sees. Start with one affected page and one concrete symptom; establish whether the page uses a local site or hosted workspace.

**Use when**

- Content, metadata, assets, or layout differ from their expected rendered result.
- A migration or shared UI change may have altered the source-to-page path.

**Method**

Record the expected source and observed result. Check the first relevant boundary: source and metadata for wrong labels or missing text; normalized content and renderer for missing or raw blocks; attachment ownership and URL for missing media; loaded package, CSS, theme, and viewport for layout differences. The earliest meaning mismatch owns the defect.

Confirm the repository, branch, route, environment, exact package artifact, and comparison baseline. Inspect the current source and baseline rather than relying on memory or a new export. Include adjacent assets and legacy sidecars when they may contain omitted material. Report inaccessible or unpublished records as unknown.

Trace the actual path in order. On a local site, follow Markdown and assets through catalog and route generation to Astro output and the rendered DOM; use the [Development guide](/#repo) for build stages. In a hosted workspace, follow the remote record and attachments through the host adapter and Docs model to the renderer; use [Host integration](/1-developer/0-components/0-host-integration/) for adapter responsibilities. Keep source positions or stable keys with rendered elements, compare meaning and dependencies rather than counts, and open controls before deciding content is absent.

Use these checkpoints in order to locate the earliest meaning mismatch:

| 🧭 Stage    | 🔎 Compare                                       |
| ----------- | ------------------------------------------------ |
| 📄 Source   | Text, headings, marks, tables, links, and assets |
| 🗂️ Catalog  | Leaf identity, metadata, and route               |
| 🔄 Model    | Normalized content and block attributes          |
| 🧱 Renderer | Visible structure and interaction state          |
| 🌐 Host     | Permissions, persistence, and asset access       |

Equal counts can conceal substituted content. Open controls and compare their contents with the source before deciding that material is absent.

Hold the fixture and package, theme and viewport, and interaction state constant. Use DOM evidence with screenshots. For hosted pages, distinguish host-owned persistence, permissions, identity, routes, and asset URLs from shared Docs navigation, rendering, and controls. Reproduce the smallest useful case and collect evidence at each adjacent stage before changing code.

Fix the earliest incorrect boundary and preserve unsupported source values until their meaning and recovery path are clear. After repair, reopen the same route and state and repeat the comparison. Check both Markdown-to-value and value-to-Markdown paths for conversion changes; check affected host routes and responsive states for shared UI changes. Use the relevant repository verification guidance when a code change requires a suite.

**Return**

Report the symptom, first divergent boundary, evidence, repair or proposed change, and any source or state that remains unchecked.

Keep source manifests, coverage maps, and unresolved boundaries in the work record outside reader-facing pages. Do not describe an unchecked source or rendered state as passing.
